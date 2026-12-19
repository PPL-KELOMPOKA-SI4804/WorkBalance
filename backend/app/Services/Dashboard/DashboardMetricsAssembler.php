<?php

namespace App\Services\Dashboard;

use App\Models\Department;
use App\Models\Employee;
use App\Models\WorkplaceIssue;
use App\Services\DecentWork\DecentWorkConfigProvider;
use App\Services\Workload\EmployeeWorkloadSnapshot;
use App\Services\Workload\WorkloadPeriodContext;
use App\Services\Workload\WorkloadRiskCalculator;
use App\Services\Workload\WorkloadRiskPresenter;
use Illuminate\Support\Collection;

class DashboardMetricsAssembler
{
    public function __construct(
        private readonly WorkloadRiskCalculator $workloadCalculator,
        private readonly WorkloadRiskPresenter $workloadPresenter,
        private readonly DecentWorkConfigProvider $configProvider,
        private readonly ManagerDashboardDataLoader $dataLoader,
    ) {}

    /**
     * Compute live Workload Risk priority rows across scoped active employees.
     *
     * @param  Collection<int, Employee>  $employees
     * @param  array<string, Collection<int, Collection<int, mixed>>>  $datasets
     * @return Collection<int, array<string, mixed>>
     */
    public function buildEmployeePriorities(
        Collection $employees,
        array $datasets,
        WorkloadPeriodContext $context
    ): Collection {
        return $employees->map(function (Employee $employee) use ($datasets, $context): array {
            $snapshot = new EmployeeWorkloadSnapshot(
                $employee,
                $datasets['logs']->get($employee->id, collect()),
                $datasets['overtimes']->get($employee->id, collect()),
                $datasets['leaves']->get($employee->id, collect()),
                $datasets['assignments']->get($employee->id, collect())
            );
            $diagnostics = $this->workloadCalculator->calculate($snapshot, $context);

            return $this->workloadPresenter->formatDashboardPriorityRow($employee, $diagnostics);
        })->values();
    }

    /**
     * Filter employee priority rows by search keyword and sort by highest operational risk.
     *
     * @param  Collection<int, array<string, mixed>>  $items
     * @return array<int, array<string, mixed>>
     */
    public function filterAndSortPriorities(Collection $items, string $search): array
    {
        $needle = mb_strtolower($search);

        return $items
            ->when($needle !== '', fn (Collection $rows) => $rows->filter(fn (array $item) => $this->matchesPrioritySearch($item, $needle)))
            ->sort($this->priorityComparator())
            ->values()
            ->all();
    }

    /**
     * Summarize workplace issues counts, breakdown by category, and top active items.
     *
     * @param  Collection<int, WorkplaceIssue>  $issues
     * @return array<string, mixed>
     */
    public function buildIssuesSummary(Collection $issues, string $search): array
    {
        $total = $issues->count();
        $open = $issues->where('status', 'open')->count();
        $inProgress = $issues->where('status', 'in_progress')->count();
        $resolved = $issues->where('status', 'resolved')->count();

        return [
            'counts' => [
                'total' => $total,
                'open' => $open,
                'in_progress' => $inProgress,
                'resolved' => $resolved,
                'resolution_rate' => $total > 0 ? round(($resolved / $total) * 100, 1) : 100.0,
            ],
            'by_category' => $issues->groupBy('category')
                ->map(fn (Collection $group, string $cat) => [
                    'category' => $cat,
                    'total' => $group->count(),
                    'open' => $group->where('status', 'open')->count(),
                    'in_progress' => $group->where('status', 'in_progress')->count(),
                    'resolved' => $group->where('status', 'resolved')->count(),
                ])
                ->sortByDesc('total')->values()->all(),
            'active_issues' => $issues->whereIn('status', ['open', 'in_progress'])
                ->when($search !== '', fn (Collection $rows) => $rows->filter(fn (WorkplaceIssue $issue) => $this->matchesIssueSearch($issue, $search)))
                ->take(10)
                ->map(fn (WorkplaceIssue $issue) => $this->formatIssueRow($issue))
                ->values()->all(),
        ];
    }

    /**
     * Build the 6 Decent Work Score dimensions and composite score for a scope.
     *
     * @param  array{employee_ids: array<int, int>, priorities: Collection<int, array<string, mixed>>, period_month: string, department_id: ?int, survey: array<string, mixed>, total_issues: int, resolved_issues: int}  $params
     * @return array<string, mixed>
     */
    public function buildDecentWorkDimensions(array $params): array
    {
        $empIds = $params['employee_ids'];
        $empCount = count($empIds);
        $inputs = $this->dataLoader->loadDecentWorkInputs($empIds, $params['period_month'], $params['department_id']);

        $avgRisk = $params['priorities']->isNotEmpty() ? (float) $params['priorities']->avg('final_score') : 0.0;
        $dimWorkload = round(min(100.0, max(0.0, 100.0 - $avgRisk)), 2);
        $dimWlb = round(min(100.0, max(0.0, (float) ($params['survey']['converted_wlb_dimension_score'] ?? 0.0))), 2);
        $dimComp = $empCount > 0 ? round(($inputs['comp_complete_count'] / $empCount) * 100.0, 2) : 0.0;

        $incidents = $inputs['incidents'];
        $totalIncidents = $incidents->count();
        $resolvedIncidents = $incidents->where('status', 'resolved')->count();
        $safetySeverity = max(0.0, 100.0 - (50.0 * $incidents->where('severity', 'severe')->count()));
        $safetyResolution = $totalIncidents > 0 ? (($resolvedIncidents / $totalIncidents) * 100.0) : 100.0;
        $dimSafety = round(($safetySeverity + $safetyResolution) / 2.0, 2);

        $issuePct = $params['total_issues'] > 0 ? (($params['resolved_issues'] / $params['total_issues']) * 100.0) : 100.0;
        $surveyPct = (float) ($params['survey']['participation_rate'] ?? 0.0);
        $dimVoice = round(($issuePct + $surveyPct) / 2.0, 2);

        $trainingPct = $empCount > 0 ? (($inputs['trained_count'] / $empCount) * 100.0) : 0.0;
        $competencies = $inputs['competencies'];
        $totalComp = $competencies->count();
        $metComp = $competencies->filter(fn ($c) => $c->current_level >= $c->target_level)->count();
        $compTargetPct = $totalComp > 0 ? (($metComp / $totalComp) * 100.0) : 0.0;
        $dimCompetency = round(($trainingPct + $compTargetPct) / 2.0, 2);

        $dimensions = [
            $this->makeDimension('workload', '1. Waktu Kerja & Beban', $dimWorkload, '100 dikurangi rata-rata skor Workload Risk pegawai.'),
            $this->makeDimension('wlb', '2. Keseimbangan Kerja-Hidup', $dimWlb, $params['survey']['avg_wlb_score'] !== null
                ? "Skor WLB survei agregat {$params['survey']['avg_wlb_score']} / 5."
                : 'Menunggu pengisian survei periode berjalan.'),
            $this->makeDimension('compensation', '3. Kelengkapan Kompensasi', $dimComp, "{$inputs['comp_complete_count']} dari {$empCount} pegawai memiliki catatan kompensasi lengkap."),
            $this->makeDimension('safety', '4. Keselamatan Kerja (K3)', $dimSafety, $totalIncidents === 0
                ? '0 insiden keselamatan tercatat pada periode ini.'
                : "{$resolvedIncidents} dari {$totalIncidents} insiden selesai ditangani."),
            $this->makeDimension('voice', '5. Suara Pekerja', $dimVoice, 'Rasio penyelesaian isu ('.round($issuePct, 1).'%) & partisipasi survei ('.round($surveyPct, 1).'%).'),
            $this->makeDimension('competency', '6. Pengembangan Kompetensi', $dimCompetency, "{$inputs['trained_count']} dari {$empCount} pegawai mengikuti pelatihan; {$metComp}/{$totalComp} target kompetensi."),
        ];

        $finalScore = round(collect($dimensions)->avg('score') ?? 0.0, 2);

        return [
            'final_score' => $finalScore,
            'status_category' => $this->configProvider->resolveStatusCategory($finalScore),
            'dimensions' => $dimensions,
        ];
    }

    /**
     * Build per-department metric comparison table reusing loaded employee datasets when scoped.
     *
     * @param  Collection<int, Department>  $departments
     * @param  array<string, mixed>  $datasets
     * @return array<int, array<string, mixed>>
     */
    public function buildDepartmentComparison(
        Collection $departments,
        array $datasets,
        WorkloadPeriodContext $context
    ): array {
        $allActiveEmployees = Employee::query()
            ->where('status', 'active')
            ->whereIn('department_id', $departments->pluck('id')->all() ?: [0])
            ->with(['department', 'position', 'employmentType'])
            ->get();

        $empByDept = $allActiveEmployees->groupBy('department_id');
        $workloadSets = $this->dataLoader->loadWeeklyWorkloadDatasets($allActiveEmployees->pluck('id')->all(), $context);
        $issuesByDept = WorkplaceIssue::query()
            ->whereIn('department_id', $departments->pluck('id')->all() ?: [0])
            ->get(['department_id', 'status'])
            ->groupBy('department_id');

        return $departments->map(function (Department $dept) use ($empByDept, $workloadSets, $issuesByDept, $datasets, $context): array {
            $deptEmployees = $empByDept->get($dept->id, collect());
            $deptEmpIds = $deptEmployees->pluck('id')->all();
            $risks = $this->buildEmployeePriorities($deptEmployees, $workloadSets, $context);
            $deptIssues = $issuesByDept->get($dept->id, collect());
            $resolvedIssues = $deptIssues->where('status', 'resolved')->count();
            $deptSurvey = $this->dataLoader->computeSurveyAggregate($datasets['target_survey'], $context->periodMonth, $deptEmpIds);
            $deptDecent = $this->buildDecentWorkDimensions([
                'employee_ids' => $deptEmpIds,
                'priorities' => $risks,
                'period_month' => $context->periodMonth,
                'department_id' => $dept->id,
                'survey' => $deptSurvey,
                'total_issues' => $deptIssues->count(),
                'resolved_issues' => $resolvedIssues,
            ]);

            return [
                'department_id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
                'active_employees_count' => $deptEmployees->count(),
                'avg_workload_risk_score' => $risks->isNotEmpty() ? round((float) $risks->avg('final_score'), 2) : 0.0,
                'high_risk_count' => $risks->where('risk_category', 'high')->count(),
                'medium_risk_count' => $risks->where('risk_category', 'medium')->count(),
                'low_risk_count' => $risks->where('risk_category', 'low')->count(),
                'weekly_hours_total' => round((float) $risks->sum('weekly_hours_total'), 2),
                'estimated_hours_total' => round((float) $risks->sum('active_estimated_hours'), 2),
                'open_issues_count' => $deptIssues->where('status', 'open')->count(),
                'in_progress_issues_count' => $deptIssues->where('status', 'in_progress')->count(),
                'resolved_issues_count' => $resolvedIssues,
                'survey_avg_wlb' => $deptSurvey['avg_wlb_score'],
                'survey_participation_rate' => $deptSurvey['participation_rate'],
                'decent_work_score' => $deptDecent['final_score'],
                'status_category' => $deptDecent['status_category'],
            ];
        })->values()->all();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @param  array<string, mixed>  $decentWorkResult
     * @param  array<string, int|float>  $issueCounts
     * @return array<string, mixed>
     */
    public function buildKpiSummary(Collection $priorities, array $decentWorkResult, array $issueCounts): array
    {
        $empCount = $priorities->count();
        $avgRisk = $empCount > 0 ? round((float) $priorities->avg('final_score'), 2) : 0.0;
        $overriddenCount = $priorities->where('is_overridden', true)->count();

        return [
            'active_employees_count' => $empCount,
            'avg_workload_risk_score' => $avgRisk,
            'workload_risk_category' => $this->configProvider->resolveRiskCategory($avgRisk, $overriddenCount),
            'high_risk_employees_count' => $priorities->where('risk_category', 'high')->count(),
            'medium_risk_employees_count' => $priorities->where('risk_category', 'medium')->count(),
            'low_risk_employees_count' => $priorities->where('risk_category', 'low')->count(),
            'overridden_employees_count' => $overriddenCount,
            'decent_work_score' => $decentWorkResult['final_score'],
            'decent_work_category' => $decentWorkResult['status_category'],
            'open_issues_count' => $issueCounts['open'],
            'in_progress_issues_count' => $issueCounts['in_progress'],
            'resolved_issues_count' => $issueCounts['resolved'],
            'total_issues_count' => $issueCounts['total'],
            'issue_resolution_rate' => $issueCounts['resolution_rate'],
            'active_assignments_count' => (int) $priorities->sum('active_assignments_count'),
            'urgent_assignments_count' => (int) $priorities->sum('urgent_assignments_count'),
            'overdue_assignments_count' => (int) $priorities->sum('overdue_assignments_count'),
            'weekly_logged_hours_total' => round((float) $priorities->sum('weekly_hours_total'), 2),
            'active_estimated_hours_total' => round((float) $priorities->sum('active_estimated_hours'), 2),
        ];
    }

    /**
     * @param  array{kpi: array<string, mixed>, priorities: Collection<int, array<string, mixed>>, dimensions: array<int, array<string, mixed>>, issues: Collection<int, WorkplaceIssue>}  $context
     * @return array<int, array<string, mixed>>
     */
    public function buildPriorityHighlights(array $context): array
    {
        $kpi = $context['kpi'];
        $highlights = [];

        if (($kpi['high_risk_employees_count'] ?? 0) > 0) {
            $names = $context['priorities']->where('risk_category', 'high')->take(3)->pluck('full_name')->implode(', ');
            $highlights[] = $this->makeHighlight('workload-high', 'high', "{$kpi['high_risk_employees_count']} Pegawai pada Kategori Beban Risiko Tinggi", "Perlu peninjauan beban & redistribusi tugas untuk: {$names}.", 'Kelola Penugasan', '/manager/task-assignments');
        }
        if (($kpi['overdue_assignments_count'] ?? 0) > 0) {
            $highlights[] = $this->makeHighlight('deadline-overdue', 'medium', "{$kpi['overdue_assignments_count']} Penugasan Melewati Tenggat Waktu", 'Sinkronisasikan tenggat atau evaluasi estimasi jam bersama tim terkait.', 'Tinjau Penugasan', '/manager/task-assignments');
        }

        $waitingIssues = $context['issues']->whereIn('status', ['open', 'in_progress'])->count();
        if ($waitingIssues > 0) {
            $openCount = $context['issues']->where('status', 'open')->count();
            $highlights[] = $this->makeHighlight('workplace-issues', $openCount > 0 ? 'medium' : 'info', "{$waitingIssues} Laporan Permasalahan Kerja Aktif ({$openCount} Menunggu)", 'Tindak lanjut masalah kerja meningkatkan dimensi Suara Pekerja secara langsung.', 'Tindak Lanjuti Isu', '/manager/workplace-issues');
        }

        $lowestDim = collect($context['dimensions'])->sortBy('score')->first();
        if ($lowestDim && $lowestDim['score'] < 75.0) {
            $highlights[] = $this->makeHighlight('lowest-dimension', $lowestDim['score'] < 50.0 ? 'high' : 'info', "Dimensi Terendah: {$lowestDim['label']} ({$lowestDim['score']}/100)", $lowestDim['description'], 'Lihat Survei & Tim', '/manager/surveys');
        }

        if ($highlights === []) {
            $highlights[] = $this->makeHighlight('all-balanced', 'low', 'Kondisi Beban Kerja & Suara Pekerja Terpantau Seimbang', 'Tidak ada pelanggaran ambang batas PP No. 35/2021 maupun permasalahan menunggu.', 'Pantau Work Log', '/manager/work-logs');
        }

        return $highlights;
    }

    /**
     * @return array<string, mixed>
     */
    private function makeDimension(string $key, string $label, float $score, string $description): array
    {
        return [
            'key' => $key,
            'label' => $label,
            'score' => $score,
            'status_category' => $this->configProvider->resolveStatusCategory($score),
            'description' => $description,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function makeHighlight(string $id, string $severity, string $title, string $description, string $label, string $route): array
    {
        return [
            'id' => $id,
            'severity' => $severity,
            'title' => $title,
            'description' => $description,
            'action_label' => $label,
            'action_route' => $route,
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function matchesPrioritySearch(array $item, string $needle): bool
    {
        $haystack = mb_strtolower(
            ($item['full_name'] ?? '').' '.($item['employee_code'] ?? '').' '.
            ($item['position_title'] ?? '').' '.($item['department']['name'] ?? '').' '.
            ($item['department']['code'] ?? '').' '.($item['priority_reason'] ?? '')
        );

        return str_contains($haystack, $needle);
    }

    private function matchesIssueSearch(WorkplaceIssue $issue, string $search): bool
    {
        $needle = mb_strtolower($search);
        $haystack = mb_strtolower(
            $issue->category.' '.$issue->description.' '.
            ($issue->department?->name ?? '').' '.($issue->reporter?->full_name ?? '')
        );

        return str_contains($haystack, $needle);
    }

    private function priorityComparator(): \Closure
    {
        return function (array $a, array $b): int {
            if ($a['is_overridden'] !== $b['is_overridden']) {
                return $a['is_overridden'] ? -1 : 1;
            }
            if ($a['final_score'] !== $b['final_score']) {
                return $b['final_score'] <=> $a['final_score'];
            }
            if ($a['overdue_assignments_count'] !== $b['overdue_assignments_count']) {
                return $b['overdue_assignments_count'] <=> $a['overdue_assignments_count'];
            }

            return strcmp($a['full_name'], $b['full_name']);
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function formatIssueRow(WorkplaceIssue $issue): array
    {
        $dept = $issue->department;
        $reporter = $issue->reporter;

        return [
            'id' => $issue->id,
            'category' => $issue->category,
            'description' => $issue->description,
            'status' => $issue->status,
            'resolution_notes' => $issue->resolution_notes,
            'created_at' => $issue->created_at?->toIso8601String(),
            'department' => $dept ? ['id' => $dept->id, 'code' => $dept->code, 'name' => $dept->name] : null,
            'reporter' => $reporter ? [
                'id' => $reporter->id,
                'employee_code' => $reporter->employee_code,
                'full_name' => $reporter->full_name,
                'position_title' => $reporter->position?->title,
            ] : null,
        ];
    }
}
