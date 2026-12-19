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
    private const PRIORITY_RANK = ['critical' => 1, 'high' => 2, 'medium' => 3, 'low' => 4];

    private readonly WellbeingRecommendationRules $rules;

    public function __construct(?WellbeingRecommendationRules $rules = null)
    {
        $this->rules = $rules ?? new WellbeingRecommendationRules;
    }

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
        return array_key_exists($trigger, WellbeingRecommendationRules::TRIGGER_LABELS);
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
            $emp = $scopedEmployees->get((int) $empId);
            $candidate = $emp ? $this->buildWorkloadRiskCandidate($risk, $emp, $period) : null;
            if ($candidate !== null) {
                $candidates->push($candidate);
            }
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

            [$lowestField, $lowestVal] = $this->rules->findLowestDimension($dwScore);
            if ($lowestVal >= $thresholds['decent_work_target_threshold']) {
                continue;
            }

            $dimMeta = $this->rules->dimensionMeta($lowestField);
            $scoreText = number_format($lowestVal, 1);

            $candidates->push([
                'target_type' => 'department',
                'target_id' => $dept->id,
                'period' => $period,
                'trigger_source' => 'decent_work_lowest_dimension',
                'title' => "Perbaikan Dimensi {$dimMeta['label']}: {$dept->name}",
                'suggested_action' => "Dimensi {$dimMeta['label']} berada pada skor {$scoreText}/100 (di bawah target {$thresholds['decent_work_target_threshold']}). {$dimMeta['action']}",
                'priority' => $this->rules->resolveDimensionPriority($lowestVal, $thresholds),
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

            $candidate = $this->rules->buildCompetencyGapCandidate([
                'employee' => $emp,
                'rows' => $rows,
                'trainings' => $trainings,
                'period' => $period,
                'thresholds' => $thresholds,
            ]);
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
        return $this->rules->formatRecommendation($rec, $employeesById, $departmentsById);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function buildWorkloadRiskCandidate(WorkloadRisk $risk, Employee $emp, string $period): ?array
    {
        $attrs = $risk->only(['risk_category', 'is_overridden', 'final_score', 'period_week']);
        $isOverridden = (bool) ($attrs['is_overridden'] ?? false);
        if (($attrs['risk_category'] ?? '') !== 'high' && ! $isOverridden) {
            return null;
        }

        $scoreText = number_format((float) ($attrs['final_score'] ?? 0), 1);
        $empName = (string) $emp->getAttribute('full_name');
        $deptName = (string) data_get($emp, 'department.name');
        $overrideNotice = $isOverridden
            ? ' Pegawai terdeteksi melewati batas jam kerja/lembur PP No. 35/2021 sehingga memerlukan penyesuaian kapasitas segera.'
            : '';

        return [
            'target_type' => 'employee',
            'target_id' => (int) $emp->getKey(),
            'period' => $period,
            'trigger_source' => 'workload_risk_high',
            'title' => $isOverridden
                ? "Redistribusi Beban Mendesak (Override PP 35): {$empName}"
                : "Evaluasi & Redistribusi Beban Kerja: {$empName}",
            'suggested_action' => "Skor Workload Risk mencapai {$scoreText}/100 ({$attrs['period_week']}).{$overrideNotice} Evaluasi distribusi tugas aktif, tinjau ulang tenggat waktu, dan realokasikan sebagian penugasan ke rekan departemen {$deptName}.",
            'priority' => $isOverridden ? 'critical' : 'high',
        ];
    }
}
