<?php

namespace App\Services;

use App\Models\Compensation;
use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\SafetyIncident;
use App\Models\SurveyResponse;
use App\Models\TrainingParticipation;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use App\Models\WorkplaceIssue;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DecentWorkScoreService
{
    /**
     * Metadata definitions for all 6 Decent Work dimensions (PRD Sub-Bab 4.2).
     *
     * @var array<string, array{field: string, label: string, source: string, recommendation: string}>
     */
    private const DIMENSION_META = [
        'workload' => [
            'field' => 'dim_workload_score',
            'label' => 'Waktu Kerja & Beban',
            'source' => 'Hasil Workload Risk pegawai departemen',
            'recommendation' => 'Tinjau distribusi tugas mingguan, evaluasi target tenggat, dan lakukan redistribusi beban kerja pada pegawai berisiko tinggi.',
        ],
        'wlb' => [
            'field' => 'dim_wlb_score',
            'label' => 'Keseimbangan Hidup & Kerja',
            'source' => 'Respons survei kondisi kerja (agregat NFR-02)',
            'recommendation' => 'Kurangi lembur di luar jam kerja normal dan pastikan penjadwalan cuti serta waktu pemulihan tim berjalan seimbang.',
        ],
        'compensation' => [
            'field' => 'dim_compensation_score',
            'label' => 'Kelengkapan Kompensasi',
            'source' => 'Kelengkapan pencatatan data kompensasi periode berjalan',
            'recommendation' => 'Lengkapi dan verifikasi pencatatan komponen kompensasi pegawai aktif untuk periode berjalan bersama tim admin/SDM.',
        ],
        'safety' => [
            'field' => 'dim_safety_score',
            'label' => 'Keselamatan Kerja (K3)',
            'source' => 'Jumlah insiden berat & rasio penyelesaian insiden K3',
            'recommendation' => 'Percepat investigasi dan penyelesaian insiden K3 yang masih terbuka serta adakan inspeksi preventif area kerja.',
        ],
        'voice' => [
            'field' => 'dim_voice_score',
            'label' => 'Suara Pekerja',
            'source' => 'Penyelesaian permasalahan kerja & partisipasi survei',
            'recommendation' => 'Tingkatkan tindak lanjut laporan permasalahan kerja tim dan dorong partisipasi anonim pegawai dalam survei kondisi kerja.',
        ],
        'competency' => [
            'field' => 'dim_competency_score',
            'label' => 'Pengembangan Kompetensi',
            'source' => 'Partisipasi pelatihan & pencapaian target kompetensi',
            'recommendation' => 'Daftarkan pegawai dengan gap kompetensi ke program pelatihan relevan dan lakukan asesmen ulang secara berkala.',
        ],
    ];

    /**
     * Retrieve centralized NFR-07 weights, thresholds, and penalties for Decent Work Score.
     *
     * @return array<string, mixed>
     */
    public function getModelConfig(): array
    {
        $defaultWeights = [
            'workload' => 1.0,
            'wlb' => 1.0,
            'compensation' => 1.0,
            'safety' => 1.0,
            'voice' => 1.0,
            'competency' => 1.0,
        ];

        $config = config('workbalance.decent_work', []);
        $weightOverrides = is_array($config['weights'] ?? null) ? $config['weights'] : [];

        $rawWeights = [];
        foreach ($defaultWeights as $key => $defaultVal) {
            $rawWeights[$key] = round(max(0.0, (float) ($weightOverrides[$key] ?? $defaultVal)), 4);
        }

        $weightSum = array_sum($rawWeights);
        if ($weightSum <= 0.0) {
            $rawWeights = $defaultWeights;
            $weightSum = array_sum($defaultWeights);
        }

        $normalizedWeights = [];
        foreach ($rawWeights as $key => $value) {
            $normalizedWeights[$key] = round($value / $weightSum, 6);
        }

        $thresholdOverrides = is_array($config['thresholds'] ?? null) ? $config['thresholds'] : [];
        $goodThreshold = max(0.0, min(100.0, (float) ($thresholdOverrides['good'] ?? 75.0)));
        $needsAttentionThreshold = max(0.0, min($goodThreshold, (float) ($thresholdOverrides['needs_attention'] ?? 50.0)));

        $safetySeverePenalty = max(0.0, (float) ($config['safety_severe_penalty'] ?? 50.0));

        return [
            'raw_weights' => $rawWeights,
            'normalized_weights' => $normalizedWeights,
            'thresholds' => [
                'good' => $goodThreshold,
                'needs_attention' => $needsAttentionThreshold,
            ],
            'safety_severe_penalty' => $safetySeverePenalty,
        ];
    }

    /**
     * Recalculate and persist 6-dimension Decent Work Scores per department in `decent_work_scores`.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function calculate(array $data, UserAccount $actor): array
    {
        $periodMonth = ! empty($data['period_month']) ? (string) $data['period_month'] : now()->format('Y-m');
        $departmentId = ! empty($data['department_id']) ? (int) $data['department_id'] : null;

        $scopedDepartments = Department::query()
            ->when($departmentId !== null, fn ($q) => $q->where('id', $departmentId))
            ->orderBy('name')
            ->get();

        $computed = $this->computeForDepartments($scopedDepartments, $periodMonth);

        $persisted = DB::transaction(function () use ($computed, $periodMonth): Collection {
            $saved = collect();

            foreach ($computed as $row) {
                $record = DecentWorkScore::updateOrCreate(
                    [
                        'department_id' => $row['department_id'],
                        'period_month' => $periodMonth,
                    ],
                    [
                        'dim_workload_score' => $row['scores']['workload'],
                        'dim_wlb_score' => $row['scores']['wlb'],
                        'dim_compensation_score' => $row['scores']['compensation'],
                        'dim_safety_score' => $row['scores']['safety'],
                        'dim_voice_score' => $row['scores']['voice'],
                        'dim_competency_score' => $row['scores']['competency'],
                        'final_score' => $row['final_score'],
                        'status_category' => $row['status_category'],
                    ]
                );

                $saved->push($record);
            }

            return $saved;
        });

        $result = $this->list([
            'period_month' => $periodMonth,
            'department_id' => $departmentId,
        ], $actor);

        $result['recalculated_count'] = $persisted->count();

        return $result;
    }

    /**
     * Retrieve Decent Work Scores and aggregated dimension diagnostics across scoped departments.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $periodMonth = ! empty($filters['period_month']) ? (string) $filters['period_month'] : now()->format('Y-m');
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $statusFilter = ! empty($filters['status_category'])
            && in_array($filters['status_category'], ['good', 'needs_attention', 'action_priority'], true)
            ? (string) $filters['status_category']
            : '';
        $search = trim((string) ($filters['search'] ?? ''));

        $modelConfig = $this->getModelConfig();

        $allDepartments = Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();

        $scopedDepartments = $departmentId !== null
            ? $allDepartments->where('id', $departmentId)->values()
            : $allDepartments->values();

        $scopedDeptIds = $scopedDepartments->pluck('id')->all();

        $persistedByDept = DecentWorkScore::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->where('period_month', $periodMonth)
            ->get()
            ->keyBy('department_id');

        $computedByDept = $this->computeForDepartments($scopedDepartments, $periodMonth)->keyBy('department_id');

        $items = $scopedDepartments->map(function (Department $dept) use (
            $persistedByDept,
            $computedByDept,
            $periodMonth,
            $modelConfig
        ): array {
            $persisted = $persistedByDept->get($dept->id);
            $live = $computedByDept->get($dept->id);

            return $this->formatItem($dept, $periodMonth, $persisted, $live, $modelConfig);
        });

        $totalDepartments = $items->count();
        $goodCount = $items->where('status_category', 'good')->count();
        $needsAttentionCount = $items->where('status_category', 'needs_attention')->count();
        $actionPriorityCount = $items->where('status_category', 'action_priority')->count();
        $persistedCount = $items->where('is_persisted', true)->count();

        $organizationScore = $totalDepartments > 0
            ? round((float) $items->avg('final_score'), 2)
            : 0.0;

        $avgDimensions = [
            'workload' => $totalDepartments > 0 ? round((float) $items->avg('dim_workload_score'), 2) : 0.0,
            'wlb' => $totalDepartments > 0 ? round((float) $items->avg('dim_wlb_score'), 2) : 0.0,
            'compensation' => $totalDepartments > 0 ? round((float) $items->avg('dim_compensation_score'), 2) : 0.0,
            'safety' => $totalDepartments > 0 ? round((float) $items->avg('dim_safety_score'), 2) : 0.0,
            'voice' => $totalDepartments > 0 ? round((float) $items->avg('dim_voice_score'), 2) : 0.0,
            'competency' => $totalDepartments > 0 ? round((float) $items->avg('dim_competency_score'), 2) : 0.0,
        ];

        $weakestOrgDim = $this->resolveExtremeDimension($avgDimensions, true);

        $summary = [
            'total_departments' => $totalDepartments,
            'good_count' => $goodCount,
            'needs_attention_count' => $needsAttentionCount,
            'action_priority_count' => $actionPriorityCount,
            'persisted_count' => $persistedCount,
            'organization_score' => $organizationScore,
            'organization_status' => $totalDepartments > 0
                ? $this->resolveStatusCategory($organizationScore, $modelConfig['thresholds'])
                : 'action_priority',
            'avg_dimensions' => $avgDimensions,
            'weakest_dimension' => $weakestOrgDim,
            'total_active_employees' => (int) $items->sum(fn (array $row) => $row['metrics']['active_employees_count'] ?? 0),
            'total_survey_responses' => (int) $items->sum(fn (array $row) => $row['metrics']['survey_responses_count'] ?? 0),
        ];

        $filteredItems = $items
            ->when($statusFilter !== '', fn (Collection $rows) => $rows->where('status_category', $statusFilter))
            ->when($search !== '', function (Collection $rows) use ($search) {
                $needle = mb_strtolower($search);

                return $rows->filter(function (array $item) use ($needle): bool {
                    $dept = $item['department'] ?? [];
                    $haystack = mb_strtolower(
                        ($dept['name'] ?? '').' '.
                        ($dept['code'] ?? '').' '.
                        ($item['weakest_dimension']['label'] ?? '').' '.
                        ($item['recommendation_note'] ?? '')
                    );

                    return str_contains($haystack, $needle);
                });
            })
            ->sort(function (array $a, array $b): int {
                if ($a['final_score'] !== $b['final_score']) {
                    return $a['final_score'] <=> $b['final_score'];
                }

                return strcmp($a['department']['name'] ?? '', $b['department']['name'] ?? '');
            })
            ->values()
            ->all();

        return [
            'filters' => [
                'period_month' => $periodMonth,
                'department_id' => $departmentId,
                'status_category' => $statusFilter,
                'search' => $search,
            ],
            'model_config' => $modelConfig,
            'summary' => $summary,
            'decent_work_scores' => $filteredItems,
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
                'active_employees_count' => (int) ($d->active_employees_count ?? 0),
            ])->values()->all(),
        ];
    }

    /**
     * Load detailed diagnostics and historical trajectory for a stored Decent Work Score record.
     *
     * @return array<string, mixed>
     */
    public function find(DecentWorkScore $decentWorkScore, UserAccount $actor): array
    {
        $decentWorkScore->load('department');
        $modelConfig = $this->getModelConfig();

        $department = $decentWorkScore->department;
        $computed = $this->computeForDepartments(
            $department ? collect([$department]) : collect(),
            $decentWorkScore->period_month
        )->keyBy('department_id');

        $live = $department ? $computed->get($department->id) : null;
        $formatted = $this->formatItem(
            $department ?? new Department(['id' => $decentWorkScore->department_id, 'code' => '-', 'name' => 'Departemen']),
            $decentWorkScore->period_month,
            $decentWorkScore,
            $live,
            $modelConfig
        );

        $history = DecentWorkScore::query()
            ->where('department_id', $decentWorkScore->department_id)
            ->orderByDesc('period_month')
            ->limit(6)
            ->get()
            ->sortBy('period_month')
            ->values()
            ->map(fn (DecentWorkScore $row) => [
                'id' => $row->id,
                'period_month' => $row->period_month,
                'dim_workload_score' => round((float) $row->dim_workload_score, 2),
                'dim_wlb_score' => round((float) $row->dim_wlb_score, 2),
                'dim_compensation_score' => round((float) $row->dim_compensation_score, 2),
                'dim_safety_score' => round((float) $row->dim_safety_score, 2),
                'dim_voice_score' => round((float) $row->dim_voice_score, 2),
                'dim_competency_score' => round((float) $row->dim_competency_score, 2),
                'final_score' => round((float) $row->final_score, 2),
                'status_category' => $row->status_category,
            ])
            ->all();

        return [
            'decent_work_score' => $formatted,
            'model_config' => $modelConfig,
            'history' => $history,
        ];
    }

    /**
     * Compute 6-dimension scores and aggregated operational metrics for target departments.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function computeForDepartments(Collection $departments, string $periodMonth): Collection
    {
        if ($departments->isEmpty()) {
            return collect();
        }

        $deptIds = $departments->pluck('id')->all();
        $modelConfig = $this->getModelConfig();
        $weights = $modelConfig['normalized_weights'];
        $thresholds = $modelConfig['thresholds'];
        $safetyPenalty = (float) $modelConfig['safety_severe_penalty'];

        $monthStart = Carbon::createFromFormat('Y-m', $periodMonth)->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m', $periodMonth)->endOfMonth()->toDateString();

        $activeEmployees = Employee::query()
            ->where('status', 'active')
            ->whereIn('department_id', $deptIds)
            ->get(['id', 'department_id']);

        $activeEmpIds = $activeEmployees->pluck('id')->all();
        $employeesByDept = $activeEmployees->groupBy('department_id');

        $risksInMonth = WorkloadRisk::query()
            ->whereIn('employee_id', $activeEmpIds ?: [0])
            ->where('period_month', $periodMonth)
            ->get(['employee_id', 'period_week', 'final_score', 'risk_category']);

        $latestRiskByEmp = $risksInMonth
            ->groupBy('employee_id')
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();

        // NFR-02 strict survey aggregation: AVG & COUNT per department only, zero individual rows or comments.
        $surveyStatsByDept = SurveyResponse::query()
            ->join('work_surveys', 'survey_responses.work_survey_id', '=', 'work_surveys.id')
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->where('employees.status', 'active')
            ->whereIn('employees.department_id', $deptIds)
            ->where('work_surveys.period_month', $periodMonth)
            ->groupBy('employees.department_id')
            ->selectRaw(
                'employees.department_id as department_id, '.
                'AVG(survey_responses.work_life_balance_score) as avg_wlb, '.
                'COUNT(survey_responses.id) as responses_count, '.
                'COUNT(DISTINCT survey_responses.employee_id) as distinct_respondents'
            )
            ->get()
            ->keyBy('department_id');

        $completeCompEmpIds = Compensation::query()
            ->whereIn('employee_id', $activeEmpIds ?: [0])
            ->where('period_month', $periodMonth)
            ->where('is_complete', true)
            ->distinct('employee_id')
            ->pluck('employee_id')
            ->all();

        $incidentsInMonth = SafetyIncident::query()
            ->whereIn('department_id', $deptIds)
            ->whereDate('incident_date', '>=', $monthStart)
            ->whereDate('incident_date', '<=', $monthEnd)
            ->get(['department_id', 'severity', 'status'])
            ->groupBy('department_id');

        $issuesInMonth = WorkplaceIssue::query()
            ->whereIn('department_id', $deptIds)
            ->whereDate('created_at', '>=', $monthStart)
            ->whereDate('created_at', '<=', $monthEnd)
            ->get(['department_id', 'status'])
            ->groupBy('department_id');

        $trainedEmpIds = TrainingParticipation::query()
            ->whereIn('employee_id', $activeEmpIds ?: [0])
            ->whereIn('status', ['enrolled', 'completed'])
            ->distinct('employee_id')
            ->pluck('employee_id')
            ->all();

        $competencyRowsByEmp = EmployeeCompetency::query()
            ->whereIn('employee_id', $activeEmpIds ?: [0])
            ->get(['employee_id', 'current_level', 'target_level'])
            ->groupBy('employee_id');

        return $departments->map(function (Department $dept) use (
            $employeesByDept,
            $latestRiskByEmp,
            $surveyStatsByDept,
            $completeCompEmpIds,
            $incidentsInMonth,
            $issuesInMonth,
            $trainedEmpIds,
            $competencyRowsByEmp,
            $weights,
            $thresholds,
            $safetyPenalty
        ): array {
            $deptEmpIds = $employeesByDept->get($dept->id, collect())->pluck('id')->all();
            $deptEmpCount = count($deptEmpIds);

            if ($deptEmpCount === 0) {
                $zeroScores = [
                    'workload' => 0.0,
                    'wlb' => 0.0,
                    'compensation' => 0.0,
                    'safety' => 0.0,
                    'voice' => 0.0,
                    'competency' => 0.0,
                ];

                return [
                    'department_id' => $dept->id,
                    'scores' => $zeroScores,
                    'final_score' => 0.0,
                    'status_category' => 'action_priority',
                    'metrics' => [
                        'active_employees_count' => 0,
                        'workload_risk_records_count' => 0,
                        'avg_workload_risk_score' => 0.0,
                        'high_risk_employees_count' => 0,
                        'survey_responses_count' => 0,
                        'survey_participation_rate' => 0.0,
                        'avg_wlb_survey_score' => 0.0,
                        'compensation_complete_count' => 0,
                        'compensation_completeness_rate' => 0.0,
                        'safety_incidents_count' => 0,
                        'safety_severe_incidents_count' => 0,
                        'safety_resolved_incidents_count' => 0,
                        'safety_resolution_rate' => 0.0,
                        'workplace_issues_count' => 0,
                        'workplace_issues_resolved_count' => 0,
                        'workplace_issues_resolution_rate' => 0.0,
                        'trained_employees_count' => 0,
                        'training_participation_rate' => 0.0,
                        'competencies_total_count' => 0,
                        'competencies_met_count' => 0,
                        'competency_met_rate' => 0.0,
                    ],
                ];
            }

            // Dimension 1: Waktu Kerja & Beban = 100 - AVG(WorkloadRisk final_score)
            $deptRisks = $latestRiskByEmp->only($deptEmpIds)->values();
            $riskRecordsCount = $deptRisks->count();
            $avgRiskScore = $riskRecordsCount > 0 ? round((float) $deptRisks->avg('final_score'), 2) : 0.0;
            $highRiskEmployeesCount = $deptRisks->where('risk_category', 'high')->count();
            $dimWorkload = round($this->clamp(100.0 - $avgRiskScore), 2);

            // Dimension 2: Keseimbangan Hidup & Kerja = ((AVG(survey 1..5) - 1) / 4) * 100
            $surveyAgg = $surveyStatsByDept->get($dept->id);
            $surveyResponsesCount = (int) ($surveyAgg->responses_count ?? 0);
            $distinctRespondents = (int) ($surveyAgg->distinct_respondents ?? 0);
            $avgWlbSurvey = $surveyResponsesCount > 0 ? round((float) $surveyAgg->avg_wlb, 2) : 0.0;
            $dimWlb = $surveyResponsesCount > 0
                ? round($this->clamp((((float) $surveyAgg->avg_wlb - 1.0) / 4.0) * 100.0), 2)
                : 0.0;

            // Dimension 3: Kelengkapan Kompensasi = % pegawai aktif punya catatan is_complete = true
            $compCompleteCount = count(array_intersect($deptEmpIds, $completeCompEmpIds));
            $compRate = round(($compCompleteCount / $deptEmpCount) * 100.0, 2);
            $dimCompensation = round($this->clamp($compRate), 2);

            // Dimension 4: Keselamatan Kerja = AVG(max(0, 100 - penalty * severe_count), resolved_rate)
            $deptIncidents = $incidentsInMonth->get($dept->id, collect());
            $incidentsCount = $deptIncidents->count();
            $severeIncidentsCount = $deptIncidents->where('severity', 'severe')->count();
            $resolvedIncidentsCount = $deptIncidents->where('status', 'resolved')->count();
            $safetySeverityScore = max(0.0, 100.0 - ($safetyPenalty * $severeIncidentsCount));
            $safetyResolutionRate = $incidentsCount > 0
                ? round(($resolvedIncidentsCount / $incidentsCount) * 100.0, 2)
                : 100.0;
            $dimSafety = round($this->clamp(($safetySeverityScore + $safetyResolutionRate) / 2.0), 2);

            // Dimension 5: Suara Pekerja = AVG(issues_resolved_rate, survey_participation_rate)
            $deptIssues = $issuesInMonth->get($dept->id, collect());
            $issuesCount = $deptIssues->count();
            $resolvedIssuesCount = $deptIssues->where('status', 'resolved')->count();
            $issuesResolutionRate = $issuesCount > 0
                ? round(($resolvedIssuesCount / $issuesCount) * 100.0, 2)
                : 100.0;
            $surveyParticipationRate = round(min(100.0, ($distinctRespondents / $deptEmpCount) * 100.0), 2);
            $dimVoice = round($this->clamp(($issuesResolutionRate + $surveyParticipationRate) / 2.0), 2);

            // Dimension 6: Pengembangan Kompetensi = AVG(training_rate, competency_met_rate)
            $trainedCount = count(array_intersect($deptEmpIds, $trainedEmpIds));
            $trainingRate = round(($trainedCount / $deptEmpCount) * 100.0, 2);

            $deptCompetencies = collect($deptEmpIds)
                ->flatMap(fn (int $empId) => $competencyRowsByEmp->get($empId, collect()));
            $competenciesTotal = $deptCompetencies->count();
            $competenciesMet = $deptCompetencies
                ->filter(fn (EmployeeCompetency $row) => (int) $row->current_level >= (int) $row->target_level)
                ->count();
            $competencyMetRate = $competenciesTotal > 0
                ? round(($competenciesMet / $competenciesTotal) * 100.0, 2)
                : 0.0;
            $dimCompetency = round($this->clamp(($trainingRate + $competencyMetRate) / 2.0), 2);

            $scores = [
                'workload' => $dimWorkload,
                'wlb' => $dimWlb,
                'compensation' => $dimCompensation,
                'safety' => $dimSafety,
                'voice' => $dimVoice,
                'competency' => $dimCompetency,
            ];

            $weightedTotal = 0.0;
            foreach ($scores as $dimKey => $dimScore) {
                $weightedTotal += $dimScore * ($weights[$dimKey] ?? 0.0);
            }

            $finalScore = round($this->clamp($weightedTotal), 2);
            $statusCategory = $this->resolveStatusCategory($finalScore, $thresholds);

            return [
                'department_id' => $dept->id,
                'scores' => $scores,
                'final_score' => $finalScore,
                'status_category' => $statusCategory,
                'metrics' => [
                    'active_employees_count' => $deptEmpCount,
                    'workload_risk_records_count' => $riskRecordsCount,
                    'avg_workload_risk_score' => $avgRiskScore,
                    'high_risk_employees_count' => $highRiskEmployeesCount,
                    'survey_responses_count' => $surveyResponsesCount,
                    'survey_participation_rate' => $surveyParticipationRate,
                    'avg_wlb_survey_score' => $avgWlbSurvey,
                    'compensation_complete_count' => $compCompleteCount,
                    'compensation_completeness_rate' => $compRate,
                    'safety_incidents_count' => $incidentsCount,
                    'safety_severe_incidents_count' => $severeIncidentsCount,
                    'safety_resolved_incidents_count' => $resolvedIncidentsCount,
                    'safety_resolution_rate' => $safetyResolutionRate,
                    'workplace_issues_count' => $issuesCount,
                    'workplace_issues_resolved_count' => $resolvedIssuesCount,
                    'workplace_issues_resolution_rate' => $issuesResolutionRate,
                    'trained_employees_count' => $trainedCount,
                    'training_participation_rate' => $trainingRate,
                    'competencies_total_count' => $competenciesTotal,
                    'competencies_met_count' => $competenciesMet,
                    'competency_met_rate' => $competencyMetRate,
                ],
            ];
        });
    }

    /**
     * Format a unified response item combining persisted or live scores with aggregated metrics.
     *
     * @param  array<string, mixed>|null  $live
     * @param  array<string, mixed>  $modelConfig
     * @return array<string, mixed>
     */
    private function formatItem(
        Department $dept,
        string $periodMonth,
        ?DecentWorkScore $persisted,
        ?array $live,
        array $modelConfig
    ): array {
        if ($persisted) {
            $scores = [
                'workload' => round((float) $persisted->dim_workload_score, 2),
                'wlb' => round((float) $persisted->dim_wlb_score, 2),
                'compensation' => round((float) $persisted->dim_compensation_score, 2),
                'safety' => round((float) $persisted->dim_safety_score, 2),
                'voice' => round((float) $persisted->dim_voice_score, 2),
                'competency' => round((float) $persisted->dim_competency_score, 2),
            ];
            $finalScore = round((float) $persisted->final_score, 2);
            $statusCategory = (string) $persisted->status_category;
        } else {
            $scores = $live['scores'] ?? [
                'workload' => 0.0,
                'wlb' => 0.0,
                'compensation' => 0.0,
                'safety' => 0.0,
                'voice' => 0.0,
                'competency' => 0.0,
            ];
            $finalScore = round((float) ($live['final_score'] ?? 0.0), 2);
            $statusCategory = (string) ($live['status_category'] ?? 'action_priority');
        }

        $dimensions = [];
        $normalizedWeights = $modelConfig['normalized_weights'] ?? [];

        foreach (self::DIMENSION_META as $key => $meta) {
            $dimensions[] = [
                'key' => $key,
                'field' => $meta['field'],
                'label' => $meta['label'],
                'score' => $scores[$key] ?? 0.0,
                'weight_pct' => round(((float) ($normalizedWeights[$key] ?? 0.0)) * 100.0, 2),
                'source' => $meta['source'],
            ];
        }

        $weakest = $this->resolveExtremeDimension($scores, true);
        $strongest = $this->resolveExtremeDimension($scores, false);

        return [
            'id' => $persisted?->id,
            'department_id' => $dept->id,
            'period_month' => $periodMonth,
            'is_persisted' => $persisted !== null,
            'department' => [
                'id' => $dept->id,
                'code' => $dept->code,
                'name' => $dept->name,
            ],
            'dim_workload_score' => $scores['workload'],
            'dim_wlb_score' => $scores['wlb'],
            'dim_compensation_score' => $scores['compensation'],
            'dim_safety_score' => $scores['safety'],
            'dim_voice_score' => $scores['voice'],
            'dim_competency_score' => $scores['competency'],
            'final_score' => $finalScore,
            'status_category' => $statusCategory,
            'dimensions' => $dimensions,
            'weakest_dimension' => $weakest,
            'strongest_dimension' => $strongest,
            'recommendation_note' => self::DIMENSION_META[$weakest['key']]['recommendation'] ?? '',
            'metrics' => $live['metrics'] ?? [
                'active_employees_count' => 0,
                'survey_responses_count' => 0,
            ],
            'calculated_at' => $persisted?->updated_at?->toISOString(),
        ];
    }

    /**
     * Resolve status category from final composite score against NFR-07 thresholds.
     *
     * @param  array{good: float, needs_attention: float}  $thresholds
     */
    private function resolveStatusCategory(float $finalScore, array $thresholds): string
    {
        if ($finalScore >= $thresholds['good']) {
            return 'good';
        }

        if ($finalScore >= $thresholds['needs_attention']) {
            return 'needs_attention';
        }

        return 'action_priority';
    }

    /**
     * Find the weakest or strongest dimension entry from a keyed dimension score map.
     *
     * @param  array<string, float>  $scores
     * @return array{key: string, label: string, score: float}
     */
    private function resolveExtremeDimension(array $scores, bool $findLowest): array
    {
        $selectedKey = array_key_first($scores) ?? 'workload';
        $selectedScore = (float) ($scores[$selectedKey] ?? 0.0);

        foreach ($scores as $key => $score) {
            $numeric = (float) $score;
            if ($findLowest ? ($numeric < $selectedScore) : ($numeric > $selectedScore)) {
                $selectedKey = $key;
                $selectedScore = $numeric;
            }
        }

        return [
            'key' => $selectedKey,
            'label' => self::DIMENSION_META[$selectedKey]['label'] ?? $selectedKey,
            'score' => round($selectedScore, 2),
        ];
    }

    private function clamp(float $value, float $min = 0.0, float $max = 100.0): float
    {
        return max($min, min($max, $value));
    }
}
