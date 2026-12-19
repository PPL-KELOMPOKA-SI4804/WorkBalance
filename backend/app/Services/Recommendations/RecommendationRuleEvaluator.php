<?php

namespace App\Services\Recommendations;

use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\Recommendation;
use App\Models\Training;
use App\Models\WorkloadRisk;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RecommendationRuleEvaluator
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

    private const PRIORITY_RANK = ['critical' => 1, 'high' => 2, 'medium' => 3, 'low' => 4];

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

    public function hasTrigger(string $trigger): bool
    {
        return array_key_exists($trigger, self::TRIGGER_LABELS);
    }

    public function priorityRank(string $priority): int
    {
        return self::PRIORITY_RANK[$priority] ?? 9;
    }

    /**
     * Trigger 1: Pegawai dengan Workload Risk Tinggi atau Override PP No. 35/2021.
     *
     * @param  Collection<int, Employee>  $scopedEmployees
     * @return Collection<int, array<string, mixed>>
     */
    public function evaluateWorkloadRiskRule(Collection $scopedEmployees, string $period): Collection
    {
        $empIds = $scopedEmployees->keys()->all();
        $latestRisks = WorkloadRisk::query()
            ->whereIn('employee_id', $empIds ?: [0])
            ->where('period_month', $period)
            ->get()
            ->toBase()
            ->groupBy('employee_id')
            ->map(fn (Collection $rows) => $rows->sortByDesc('period_week')->first())
            ->filter();

        $candidates = collect();
        foreach ($latestRisks as $empId => $risk) {
            if ($risk->risk_category !== 'high' && ! $risk->is_overridden) {
                continue;
            }
            $emp = $scopedEmployees->get((int) $empId);
            if (! $emp) {
                continue;
            }

            $scoreText = number_format((float) $risk->final_score, 1);
            $overrideNotice = $risk->is_overridden
                ? ' Pegawai terdeteksi melewati batas jam kerja/lembur PP No. 35/2021 sehingga memerlukan penyesuaian kapasitas segera.'
                : '';

            $candidates->push([
                'target_type' => 'employee',
                'target_id' => $emp->id,
                'period' => $period,
                'trigger_source' => 'workload_risk_high',
                'title' => $risk->is_overridden
                    ? "Redistribusi Beban Mendesak (Override PP 35): {$emp->full_name}"
                    : "Evaluasi & Redistribusi Beban Kerja: {$emp->full_name}",
                'suggested_action' => "Skor Workload Risk mencapai {$scoreText}/100 ({$risk->period_week}).{$overrideNotice} Evaluasi distribusi tugas aktif, tinjau ulang tenggat waktu, dan realokasikan sebagian penugasan ke rekan departemen {$emp->department?->name}.",
                'priority' => $risk->is_overridden ? 'critical' : 'high',
            ]);
        }

        return $candidates;
    }

    /**
     * Trigger 2: Dimensi terendah Decent Work Score di bawah target NFR-07.
     *
     * @param  Collection<int, Department>  $scopedDepartments
     * @param  array<string, float|int>  $thresholds
     * @return Collection<int, array<string, mixed>>
     */
    public function evaluateLowestDimensionRule(Collection $scopedDepartments, string $period, array $thresholds): Collection
    {
        $scores = DecentWorkScore::query()
            ->whereIn('department_id', $scopedDepartments->keys()->all() ?: [0])
            ->where('period_month', $period)
            ->get();

        $candidates = collect();
        foreach ($scores as $dwScore) {
            $dept = $scopedDepartments->get((int) $dwScore->department_id);
            if (! $dept) {
                continue;
            }

            [$lowestField, $lowestVal] = $this->findLowestDimension($dwScore);
            if ($lowestVal >= $thresholds['decent_work_target_threshold']) {
                continue;
            }

            $dimMeta = self::DIMENSION_META[$lowestField];
            $scoreText = number_format($lowestVal, 1);

            $candidates->push([
                'target_type' => 'department',
                'target_id' => $dept->id,
                'period' => $period,
                'trigger_source' => 'decent_work_lowest_dimension',
                'title' => "Perbaikan Dimensi {$dimMeta['label']}: {$dept->name}",
                'suggested_action' => "Dimensi {$dimMeta['label']} berada pada skor {$scoreText}/100 (di bawah target {$thresholds['decent_work_target_threshold']}). {$dimMeta['action']}",
                'priority' => $this->resolveDimensionPriority($lowestVal, $thresholds),
            ]);
        }

        return $candidates;
    }

    /**
     * Trigger 3: Kompetensi pegawai di bawah level target -> Rekomendasi pelatihan relevan.
     *
     * @param  Collection<int, Employee>  $scopedEmployees
     * @param  array<string, float|int>  $thresholds
     * @return Collection<int, array<string, mixed>>
     */
    public function evaluateCompetencyGapRule(Collection $scopedEmployees, string $period, array $thresholds): Collection
    {
        $gaps = EmployeeCompetency::query()
            ->whereIn('employee_id', $scopedEmployees->keys()->all() ?: [0])
            ->whereColumn('current_level', '<', 'target_level')
            ->with('competency:id,name,category')
            ->get()
            ->groupBy('employee_id');

        $trainings = Training::query()->select(['id', 'title', 'category', 'provider', 'duration_hours'])->orderBy('title')->get();
        $candidates = collect();

        foreach ($gaps as $empId => $rows) {
            $emp = $scopedEmployees->get((int) $empId);
            if (! $emp) {
                continue;
            }

            $candidate = $this->buildCompetencyGapCandidate($emp, $rows, $trainings, $period, $thresholds);
            if ($candidate !== null) {
                $candidates->push($candidate);
            }
        }

        return $candidates;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $candidates
     * @return array{created: int, updated: int}
     */
    public function upsertCandidates(Collection $candidates): array
    {
        $created = 0;
        $updated = 0;

        DB::transaction(function () use ($candidates, &$created, &$updated): void {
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
                    $updated++;
                } else {
                    Recommendation::create($candidate + ['is_adopted' => false]);
                    $created++;
                }
            }
        });

        return ['created' => $created, 'updated' => $updated];
    }

    /**
     * @param  Collection<int, Employee>  $employeesById
     * @param  Collection<int, Department>  $departmentsById
     * @return array<string, mixed>
     */
    public function formatRecommendation(Recommendation $rec, Collection $employeesById, Collection $departmentsById): array
    {
        if ($rec->target_type === 'employee') {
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
            'department' => $dept ? ['id' => $dept->id, 'code' => $dept->code, 'name' => $dept->name] : null,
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
    }

    /**
     * @return array{0: string, 1: float}
     */
    private function findLowestDimension(DecentWorkScore $dwScore): array
    {
        $lowestField = 'dim_workload_score';
        $lowestVal = (float) $dwScore->dim_workload_score;

        foreach (array_keys(self::DIMENSION_META) as $field) {
            $val = (float) $dwScore->{$field};
            if ($val < $lowestVal) {
                $lowestVal = $val;
                $lowestField = $field;
            }
        }

        return [$lowestField, $lowestVal];
    }

    /**
     * @param  array<string, float|int>  $thresholds
     */
    private function resolveDimensionPriority(float $lowestVal, array $thresholds): string
    {
        if ($lowestVal < $thresholds['decent_work_critical_threshold']) {
            return 'critical';
        }

        return $lowestVal < $thresholds['decent_work_high_threshold'] ? 'high' : 'medium';
    }

    /**
     * @param  Collection<int, EmployeeCompetency>  $rows
     * @param  Collection<int, Training>  $trainings
     * @param  array<string, float|int>  $thresholds
     * @return array<string, mixed>|null
     */
    private function buildCompetencyGapCandidate(
        Employee $emp,
        Collection $rows,
        Collection $trainings,
        string $period,
        array $thresholds
    ): ?array {
        $sortedGaps = $rows->sort(function (EmployeeCompetency $a, EmployeeCompetency $b): int {
            $gapA = (int) $a->target_level - (int) $a->current_level;
            $gapB = (int) $b->target_level - (int) $b->current_level;

            return $gapA !== $gapB ? ($gapB <=> $gapA) : ($a->competency_id <=> $b->competency_id);
        })->values();

        $topGap = $sortedGaps->first();
        if (! $topGap || ! $topGap->competency) {
            return null;
        }

        $gapSize = (int) $topGap->target_level - (int) $topGap->current_level;
        $compCategory = mb_strtolower(trim((string) $topGap->competency->category));
        $matched = $trainings->first(function (Training $training) use ($compCategory): bool {
            $tCat = mb_strtolower(trim((string) $training->category));

            return $tCat !== '' && ($tCat === $compCategory || str_contains($tCat, $compCategory) || str_contains($compCategory, $tCat));
        });

        $trainingHint = $matched
            ? "Daftarkan ke program pelatihan relevan \"{$matched->title}\" ({$matched->provider}, {$matched->duration_hours} jam)."
            : "Daftarkan ke program pelatihan pada kategori {$topGap->competency->category} yang sesuai dengan rencana pengembangan tim.";

        $extraGapsCount = $sortedGaps->count() - 1;
        $extraText = $extraGapsCount > 0 ? " Terdapat juga {$extraGapsCount} kompetensi lain yang masih di bawah target." : '';

        return [
            'target_type' => 'employee',
            'target_id' => $emp->id,
            'period' => $period,
            'trigger_source' => 'competency_gap',
            'title' => "Pendaftaran Pelatihan {$topGap->competency->name}: {$emp->full_name}",
            'suggested_action' => "Kompetensi {$topGap->competency->name} berada pada level {$topGap->current_level} dari target level {$topGap->target_level} (gap {$gapSize} level). {$trainingHint}{$extraText}",
            'priority' => $gapSize >= $thresholds['competency_high_gap_threshold'] ? 'high' : 'medium',
        ];
    }
}
