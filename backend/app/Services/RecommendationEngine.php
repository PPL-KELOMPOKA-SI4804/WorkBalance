<?php

namespace App\Services;

use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\Recommendation;
use App\Models\Training;
use App\Models\UserAccount;
use App\Models\WorkloadRisk;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RecommendationEngine
{
    private const TRIGGER_LABELS = [
        'workload_risk_high' => 'Risiko Beban Kerja Tinggi',
        'decent_work_lowest_dimension' => 'Dimensi Terendah Decent Work',
        'competency_gap' => 'Kesenjangan Kompetensi Pegawai',
    ];

    private const DIMENSION_META = [
        'dim_workload_score' => [
            'label' => 'Waktu Kerja & Beban',
            'action' => 'Lakukan audit beban mingguan departemen, redistribusi tugas kritis, dan kendalikan lembur agar jam kerja kembali sesuai batas aman.',
        ],
        'dim_wlb_score' => [
            'label' => 'Keseimbangan Hidup & Kerja',
            'action' => 'Evaluasi penjadwalan lembur, pastikan hak istirahat dan cuti terakomodasi, serta atur ulang ritme tenggat proyek tim.',
        ],
        'dim_compensation_score' => [
            'label' => 'Kelengkapan Kompensasi',
            'action' => 'Lengkapi dan verifikasi pencatatan data komponen kompensasi pegawai aktif pada periode berjalan bersama tim admin/SDM.',
        ],
        'dim_safety_score' => [
            'label' => 'Keselamatan Kerja (K3)',
            'action' => 'Percepat investigasi serta penutupan insiden K3 terbuka dan jadwalkan inspeksi keselamatan kerja preventif di area departemen.',
        ],
        'dim_voice_score' => [
            'label' => 'Suara Pekerja',
            'action' => 'Tindak lanjuti laporan permasalahan kerja yang belum selesai dan tingkatkan partisipasi anonim pegawai dalam survei kondisi kerja.',
        ],
        'dim_competency_score' => [
            'label' => 'Pengembangan Kompetensi',
            'action' => 'Jadwalkan pelatihan relevan bagi pegawai dengan gap kompetensi dan lakukan asesmen ulang pencapaian target kompetensi tim.',
        ],
    ];

    private const PRIORITY_RANK = [
        'critical' => 1,
        'high' => 2,
        'medium' => 3,
        'low' => 4,
    ];

    /**
     * Retrieve configurable NFR-07 thresholds for the deterministic recommendation rules.
     *
     * @return array<string, float|int>
     */
    public function getThresholds(): array
    {
        $config = config('workbalance.recommendations', []);

        return [
            'decent_work_critical_threshold' => max(0.0, min(100.0, (float) ($config['decent_work_critical_threshold'] ?? 50.0))),
            'decent_work_high_threshold' => max(0.0, min(100.0, (float) ($config['decent_work_high_threshold'] ?? 65.0))),
            'decent_work_target_threshold' => max(0.0, min(100.0, (float) ($config['decent_work_target_threshold'] ?? 75.0))),
            'competency_high_gap_threshold' => max(1, (int) ($config['competency_high_gap_threshold'] ?? 2)),
        ];
    }

    /**
     * Generate or refresh deterministic rule-based recommendations across 3 triggers (FR-20).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function generate(array $filters, UserAccount $actor): array
    {
        $period = ! empty($filters['period']) ? (string) $filters['period'] : now()->format('Y-m');
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $thresholds = $this->getThresholds();

        $scopedEmployees = Employee::query()
            ->where('status', 'active')
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->with(['department:id,code,name', 'position:id,title'])
            ->orderBy('full_name')
            ->get()
            ->keyBy('id');

        $scopedEmpIds = $scopedEmployees->keys()->all();

        $scopedDepartments = Department::query()
            ->when($departmentId !== null, fn ($q) => $q->where('id', $departmentId))
            ->orderBy('name')
            ->get()
            ->keyBy('id');

        $scopedDeptIds = $scopedDepartments->keys()->all();

        $candidates = collect();

        // Trigger 1: Pegawai dengan Workload Risk Tinggi atau Override PP No. 35/2021
        $latestRisksByEmp = WorkloadRisk::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->where('period_month', $period)
            ->get()
            ->toBase()
            ->groupBy('employee_id')
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();

        foreach ($latestRisksByEmp as $empId => $risk) {
            if ($risk->risk_category !== 'high' && ! $risk->is_overridden) {
                continue;
            }

            /** @var Employee|null $emp */
            $emp = $scopedEmployees->get((int) $empId);
            if (! $emp) {
                continue;
            }

            $scoreFormatted = number_format((float) $risk->final_score, 1);
            $priority = $risk->is_overridden ? 'critical' : 'high';
            $title = $risk->is_overridden
                ? "Redistribusi Beban Mendesak (Override PP 35): {$emp->full_name}"
                : "Evaluasi & Redistribusi Beban Kerja: {$emp->full_name}";

            $overrideNotice = $risk->is_overridden
                ? ' Pegawai terdeteksi melewati batas jam kerja/lembur PP No. 35/2021 sehingga memerlukan penyesuaian kapasitas segera.'
                : '';

            $candidates->push([
                'target_type' => 'employee',
                'target_id' => $emp->id,
                'period' => $period,
                'trigger_source' => 'workload_risk_high',
                'title' => $title,
                'suggested_action' => "Skor Workload Risk mencapai {$scoreFormatted}/100 ({$risk->period_week}).{$overrideNotice} Evaluasi distribusi tugas aktif, tinjau ulang tenggat waktu, dan realokasikan sebagian penugasan ke rekan departemen {$emp->department?->name}.",
                'priority' => $priority,
            ]);
        }

        // Trigger 2: Dimensi terendah Decent Work Score di bawah target NFR-07
        $departmentScores = DecentWorkScore::query()
            ->whereIn('department_id', $scopedDeptIds ?: [0])
            ->where('period_month', $period)
            ->get();

        foreach ($departmentScores as $dwScore) {
            /** @var Department|null $dept */
            $dept = $scopedDepartments->get((int) $dwScore->department_id);
            if (! $dept) {
                continue;
            }

            $lowestField = 'dim_workload_score';
            $lowestVal = (float) $dwScore->dim_workload_score;

            foreach (array_keys(self::DIMENSION_META) as $field) {
                $val = (float) $dwScore->{$field};
                if ($val < $lowestVal) {
                    $lowestVal = $val;
                    $lowestField = $field;
                }
            }

            if ($lowestVal >= $thresholds['decent_work_target_threshold']) {
                continue;
            }

            $dimMeta = self::DIMENSION_META[$lowestField];
            $priority = 'medium';
            if ($lowestVal < $thresholds['decent_work_critical_threshold']) {
                $priority = 'critical';
            } elseif ($lowestVal < $thresholds['decent_work_high_threshold']) {
                $priority = 'high';
            }

            $scoreFormatted = number_format($lowestVal, 1);

            $candidates->push([
                'target_type' => 'department',
                'target_id' => $dept->id,
                'period' => $period,
                'trigger_source' => 'decent_work_lowest_dimension',
                'title' => "Perbaikan Dimensi {$dimMeta['label']}: {$dept->name}",
                'suggested_action' => "Dimensi {$dimMeta['label']} berada pada skor {$scoreFormatted}/100 (di bawah target {$thresholds['decent_work_target_threshold']}). {$dimMeta['action']}",
                'priority' => $priority,
            ]);
        }

        // Trigger 3: Kompetensi pegawai di bawah level target -> Rekomendasi pelatihan relevan
        $competencyGaps = EmployeeCompetency::query()
            ->whereIn('employee_id', $scopedEmpIds ?: [0])
            ->whereColumn('current_level', '<', 'target_level')
            ->with('competency:id,name,category')
            ->get()
            ->groupBy('employee_id');

        $trainings = Training::query()
            ->select(['id', 'title', 'category', 'provider', 'duration_hours'])
            ->orderBy('title')
            ->get();

        foreach ($competencyGaps as $empId => $rows) {
            /** @var Employee|null $emp */
            $emp = $scopedEmployees->get((int) $empId);
            if (! $emp) {
                continue;
            }

            $sortedGaps = $rows->sort(function (EmployeeCompetency $a, EmployeeCompetency $b): int {
                $gapA = (int) $a->target_level - (int) $a->current_level;
                $gapB = (int) $b->target_level - (int) $b->current_level;
                if ($gapA !== $gapB) {
                    return $gapB <=> $gapA;
                }

                return $a->competency_id <=> $b->competency_id;
            })->values();

            /** @var EmployeeCompetency|null $topGap */
            $topGap = $sortedGaps->first();
            if (! $topGap || ! $topGap->competency) {
                continue;
            }

            $gapSize = (int) $topGap->target_level - (int) $topGap->current_level;
            $priority = $gapSize >= $thresholds['competency_high_gap_threshold'] ? 'high' : 'medium';

            $compCategory = mb_strtolower(trim((string) $topGap->competency->category));
            $matchedTraining = $trainings->first(function (Training $training) use ($compCategory): bool {
                $tCat = mb_strtolower(trim((string) $training->category));

                return $tCat !== '' && ($tCat === $compCategory || str_contains($tCat, $compCategory) || str_contains($compCategory, $tCat));
            });

            $trainingHint = $matchedTraining
                ? "Daftarkan ke program pelatihan relevan \"{$matchedTraining->title}\" ({$matchedTraining->provider}, {$matchedTraining->duration_hours} jam)."
                : "Daftarkan ke program pelatihan pada kategori {$topGap->competency->category} yang sesuai dengan rencana pengembangan tim.";

            $extraGapsCount = $sortedGaps->count() - 1;
            $extraText = $extraGapsCount > 0 ? " Terdapat juga {$extraGapsCount} kompetensi lain yang masih di bawah target." : '';

            $candidates->push([
                'target_type' => 'employee',
                'target_id' => $emp->id,
                'period' => $period,
                'trigger_source' => 'competency_gap',
                'title' => "Pendaftaran Pelatihan {$topGap->competency->name}: {$emp->full_name}",
                'suggested_action' => "Kompetensi {$topGap->competency->name} berada pada level {$topGap->current_level} dari target level {$topGap->target_level} (gap {$gapSize} level). {$trainingHint}{$extraText}",
                'priority' => $priority,
            ]);
        }

        $createdCount = 0;
        $updatedCount = 0;

        DB::transaction(function () use ($candidates, &$createdCount, &$updatedCount): void {
            foreach ($candidates as $candidate) {
                $existing = Recommendation::query()
                    ->where('target_type', $candidate['target_type'])
                    ->where('target_id', $candidate['target_id'])
                    ->where('period', $candidate['period'])
                    ->where('trigger_source', $candidate['trigger_source'])
                    ->first();

                if ($existing) {
                    $existing->update([
                        'title' => $candidate['title'],
                        'suggested_action' => $candidate['suggested_action'],
                        'priority' => $candidate['priority'],
                    ]);
                    $updatedCount++;
                } else {
                    Recommendation::create([
                        'target_type' => $candidate['target_type'],
                        'target_id' => $candidate['target_id'],
                        'period' => $candidate['period'],
                        'trigger_source' => $candidate['trigger_source'],
                        'title' => $candidate['title'],
                        'suggested_action' => $candidate['suggested_action'],
                        'priority' => $candidate['priority'],
                        'is_adopted' => false,
                    ]);
                    $createdCount++;
                }
            }
        });

        $result = $this->list([
            'period' => $period,
            'department_id' => $departmentId,
        ], $actor);

        $result['generated_count'] = $createdCount;
        $result['updated_count'] = $updatedCount;
        $result['evaluated_count'] = $candidates->count();

        return $result;
    }

    /**
     * List rule-based recommendations with department enrichment and non-N+1 lookups.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $period = ! empty($filters['period']) ? (string) $filters['period'] : '';
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $targetType = ! empty($filters['target_type']) && in_array($filters['target_type'], ['employee', 'department'], true)
            ? (string) $filters['target_type']
            : '';
        $triggerSource = ! empty($filters['trigger_source'])
            && array_key_exists((string) $filters['trigger_source'], self::TRIGGER_LABELS)
            ? (string) $filters['trigger_source']
            : '';
        $priorityFilter = ! empty($filters['priority']) && array_key_exists((string) $filters['priority'], self::PRIORITY_RANK)
            ? (string) $filters['priority']
            : '';
        $isAdoptedFilter = $filters['is_adopted'] ?? '';
        $search = trim((string) ($filters['search'] ?? ''));

        $allDepartments = Department::query()
            ->select(['id', 'code', 'name'])
            ->orderBy('name')
            ->get();

        $departmentsById = $allDepartments->keyBy('id');

        $rows = Recommendation::query()
            ->withCount('improvementActions')
            ->when($period !== '', fn ($q) => $q->where('period', $period))
            ->orderByDesc('id')
            ->get();

        $employeeTargetIds = $rows
            ->where('target_type', 'employee')
            ->pluck('target_id')
            ->unique()
            ->values()
            ->all();

        $employeesById = Employee::query()
            ->whereIn('id', $employeeTargetIds ?: [0])
            ->with(['department:id,code,name', 'position:id,title'])
            ->get()
            ->keyBy('id');

        $enriched = $rows->map(function (Recommendation $rec) use ($employeesById, $departmentsById): array {
            if ($rec->target_type === 'employee') {
                /** @var Employee|null $emp */
                $emp = $employeesById->get($rec->target_id);
                $dept = $emp?->department;
                $resolvedDeptId = $emp?->department_id;

                $targetPayload = [
                    'type' => 'employee',
                    'id' => $rec->target_id,
                    'code' => $emp?->employee_code ?? '-',
                    'name' => $emp?->full_name ?? "Pegawai #{$rec->target_id}",
                    'subtitle' => $emp?->position?->title ?? '-',
                ];
            } else {
                /** @var Department|null $dept */
                $dept = $departmentsById->get($rec->target_id);
                $resolvedDeptId = $dept?->id ?? $rec->target_id;

                $targetPayload = [
                    'type' => 'department',
                    'id' => $rec->target_id,
                    'code' => $dept?->code ?? '-',
                    'name' => $dept?->name ?? "Departemen #{$rec->target_id}",
                    'subtitle' => 'Tingkat Departemen',
                ];
            }

            return [
                'id' => $rec->id,
                'target_type' => $rec->target_type,
                'target_id' => $rec->target_id,
                'department_id' => $resolvedDeptId,
                'department' => $dept ? [
                    'id' => $dept->id,
                    'code' => $dept->code,
                    'name' => $dept->name,
                ] : null,
                'target' => $targetPayload,
                'period' => $rec->period,
                'trigger_source' => $rec->trigger_source,
                'trigger_label' => self::TRIGGER_LABELS[$rec->trigger_source] ?? $rec->trigger_source,
                'title' => $rec->title,
                'suggested_action' => $rec->suggested_action,
                'priority' => $rec->priority,
                'is_adopted' => (bool) $rec->is_adopted,
                'adopted_actions_count' => (int) ($rec->improvement_actions_count ?? 0),
                'created_at' => $rec->created_at?->toISOString(),
                'updated_at' => $rec->updated_at?->toISOString(),
            ];
        });

        $deptScoped = $departmentId !== null
            ? $enriched->where('department_id', $departmentId)->values()
            : $enriched->values();

        $summary = [
            'total' => $deptScoped->count(),
            'adopted_count' => $deptScoped->where('is_adopted', true)->count(),
            'pending_count' => $deptScoped->where('is_adopted', false)->count(),
            'critical_count' => $deptScoped->where('priority', 'critical')->count(),
            'high_count' => $deptScoped->where('priority', 'high')->count(),
            'medium_count' => $deptScoped->where('priority', 'medium')->count(),
            'low_count' => $deptScoped->where('priority', 'low')->count(),
            'by_trigger' => [
                'workload_risk_high' => $deptScoped->where('trigger_source', 'workload_risk_high')->count(),
                'decent_work_lowest_dimension' => $deptScoped->where('trigger_source', 'decent_work_lowest_dimension')->count(),
                'competency_gap' => $deptScoped->where('trigger_source', 'competency_gap')->count(),
            ],
        ];

        $filtered = $deptScoped
            ->when($targetType !== '', fn (Collection $items) => $items->where('target_type', $targetType))
            ->when($triggerSource !== '', fn (Collection $items) => $items->where('trigger_source', $triggerSource))
            ->when($priorityFilter !== '', fn (Collection $items) => $items->where('priority', $priorityFilter))
            ->when($isAdoptedFilter !== '', function (Collection $items) use ($isAdoptedFilter) {
                $val = strtolower((string) $isAdoptedFilter);
                if (in_array($val, ['1', 'true', 'yes'], true)) {
                    return $items->where('is_adopted', true);
                }
                if (in_array($val, ['0', 'false', 'no'], true)) {
                    return $items->where('is_adopted', false);
                }

                return $items;
            })
            ->when($search !== '', function (Collection $items) use ($search) {
                $needle = mb_strtolower($search);

                return $items->filter(function (array $item) use ($needle): bool {
                    $haystack = mb_strtolower(
                        ($item['title'] ?? '').' '.
                        ($item['suggested_action'] ?? '').' '.
                        ($item['trigger_label'] ?? '').' '.
                        ($item['target']['name'] ?? '').' '.
                        ($item['target']['code'] ?? '').' '.
                        ($item['department']['name'] ?? '')
                    );

                    return str_contains($haystack, $needle);
                });
            })
            ->sort(function (array $a, array $b): int {
                if ($a['is_adopted'] !== $b['is_adopted']) {
                    return $a['is_adopted'] ? 1 : -1;
                }

                $rankA = self::PRIORITY_RANK[$a['priority']] ?? 9;
                $rankB = self::PRIORITY_RANK[$b['priority']] ?? 9;
                if ($rankA !== $rankB) {
                    return $rankA <=> $rankB;
                }

                return $b['id'] <=> $a['id'];
            })
            ->values()
            ->all();

        return [
            'filters' => [
                'period' => $period,
                'department_id' => $departmentId,
                'target_type' => $targetType,
                'trigger_source' => $triggerSource,
                'priority' => $priorityFilter,
                'is_adopted' => $isAdoptedFilter,
                'search' => $search,
            ],
            'thresholds' => $this->getThresholds(),
            'summary' => $summary,
            'recommendations' => $filtered,
            'departments' => $allDepartments->map(fn (Department $d) => [
                'id' => $d->id,
                'code' => $d->code,
                'name' => $d->name,
            ])->values()->all(),
        ];
    }
}
