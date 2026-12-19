<?php

namespace App\Services\Recommendations;

use App\Models\DecentWorkScore;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\Recommendation;
use App\Models\Training;
use Illuminate\Support\Collection;

class WellbeingRecommendationRules
{
    public const TRIGGER_LABELS = [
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

    /**
     * Find the lowest scoring dimension field and value on a persisted DecentWorkScore.
     *
     * @return array{0: string, 1: float}
     */
    public function findLowestDimension(DecentWorkScore $dwScore): array
    {
        $attrs = $dwScore->only(array_keys(self::DIMENSION_META));
        $lowestField = 'dim_workload_score';
        $lowestVal = (float) ($attrs['dim_workload_score'] ?? 0.0);

        foreach ($attrs as $field => $value) {
            $numeric = (float) $value;
            if ($numeric < $lowestVal) {
                $lowestVal = $numeric;
                $lowestField = $field;
            }
        }

        return [$lowestField, $lowestVal];
    }

    /**
     * @return array{label: string, action: string}
     */
    public function dimensionMeta(string $field): array
    {
        return self::DIMENSION_META[$field] ?? self::DIMENSION_META['dim_workload_score'];
    }

    /**
     * @param  array<string, float|int>  $thresholds
     */
    public function resolveDimensionPriority(float $lowestVal, array $thresholds): string
    {
        if ($lowestVal < $thresholds['decent_work_critical_threshold']) {
            return 'critical';
        }

        return $lowestVal < $thresholds['decent_work_high_threshold'] ? 'high' : 'medium';
    }

    /**
     * Build a competency gap recommendation candidate from grouped employee competency rows.
     *
     * @param  array{employee: Employee, rows: Collection<int, EmployeeCompetency>, trainings: Collection<int, Training>, period: string, thresholds: array<string, float|int>}  $context
     * @return array<string, mixed>|null
     */
    public function buildCompetencyGapCandidate(array $context): ?array
    {
        $sortedGaps = $context['rows']
            ->sort(fn (EmployeeCompetency $a, EmployeeCompetency $b): int => $this->compareCompetencyGap($a, $b))
            ->values();

        $topGap = $sortedGaps->first();
        if ($topGap === null || data_get($topGap, 'competency') === null) {
            return null;
        }

        $gapSize = (int) $topGap->getAttribute('target_level') - (int) $topGap->getAttribute('current_level');
        $compName = (string) data_get($topGap, 'competency.name');
        $compCategory = (string) data_get($topGap, 'competency.category');
        $trainingHint = $this->resolveTrainingHint($context['trainings'], $compCategory);
        $extraCount = $sortedGaps->count() - 1;
        $extraText = $extraCount > 0 ? " Terdapat juga {$extraCount} kompetensi lain yang masih di bawah target." : '';
        $empName = (string) $context['employee']->getAttribute('full_name');

        return [
            'target_type' => 'employee',
            'target_id' => (int) $context['employee']->getKey(),
            'period' => $context['period'],
            'trigger_source' => 'competency_gap',
            'title' => "Pendaftaran Pelatihan {$compName}: {$empName}",
            'suggested_action' => "Kompetensi {$compName} berada pada level {$topGap->getAttribute('current_level')} dari target level {$topGap->getAttribute('target_level')} (gap {$gapSize} level). {$trainingHint}{$extraText}",
            'priority' => $gapSize >= $context['thresholds']['competency_high_gap_threshold'] ? 'high' : 'medium',
        ];
    }

    /**
     * @param  Collection<int, Employee>  $employeesById
     * @param  Collection<int, Department>  $departmentsById
     * @return array<string, mixed>
     */
    public function formatRecommendation(Recommendation $rec, Collection $employeesById, Collection $departmentsById): array
    {
        $attrs = $rec->only([
            'id', 'target_type', 'target_id', 'period', 'trigger_source',
            'title', 'suggested_action', 'priority', 'is_adopted', 'improvement_actions_count',
        ]);
        [$dept, $resolvedDeptId, $targetPayload] = $this->resolveTargetMeta($attrs, $employeesById, $departmentsById);

        return [
            'id' => $attrs['id'],
            'target_type' => $attrs['target_type'],
            'target_id' => $attrs['target_id'],
            'department_id' => $resolvedDeptId,
            'department' => $dept ? ['id' => data_get($dept, 'id'), 'code' => data_get($dept, 'code'), 'name' => data_get($dept, 'name')] : null,
            'target' => $targetPayload,
            'period' => $attrs['period'],
            'trigger_source' => $attrs['trigger_source'],
            'trigger_label' => self::TRIGGER_LABELS[$attrs['trigger_source']] ?? $attrs['trigger_source'],
            'title' => $attrs['title'],
            'suggested_action' => $attrs['suggested_action'],
            'priority' => $attrs['priority'],
            'is_adopted' => (bool) $attrs['is_adopted'],
            'adopted_actions_count' => (int) ($attrs['improvement_actions_count'] ?? 0),
            'created_at' => $rec->getAttribute('created_at')?->toISOString(),
            'updated_at' => $rec->getAttribute('updated_at')?->toISOString(),
        ];
    }

    /**
     * @param  array<string, mixed>  $attrs
     * @param  Collection<int, Employee>  $employeesById
     * @param  Collection<int, Department>  $departmentsById
     * @return array{0: mixed, 1: mixed, 2: array<string, mixed>}
     */
    private function resolveTargetMeta(array $attrs, Collection $employeesById, Collection $departmentsById): array
    {
        $targetId = $attrs['target_id'];
        if ($attrs['target_type'] === 'employee') {
            $emp = $employeesById->get($targetId);

            return [
                data_get($emp, 'department'),
                data_get($emp, 'department_id'),
                [
                    'type' => 'employee',
                    'id' => $targetId,
                    'code' => data_get($emp, 'employee_code') ?? '-',
                    'name' => data_get($emp, 'full_name') ?? "Pegawai #{$targetId}",
                    'subtitle' => data_get($emp, 'position.title') ?? '-',
                ],
            ];
        }

        $dept = $departmentsById->get($targetId);

        return [
            $dept,
            data_get($dept, 'id') ?? $targetId,
            [
                'type' => 'department',
                'id' => $targetId,
                'code' => data_get($dept, 'code') ?? '-',
                'name' => data_get($dept, 'name') ?? "Departemen #{$targetId}",
                'subtitle' => 'Tingkat Departemen',
            ],
        ];
    }

    private function compareCompetencyGap(EmployeeCompetency $a, EmployeeCompetency $b): int
    {
        $gapA = (int) $a->getAttribute('target_level') - (int) $a->getAttribute('current_level');
        $gapB = (int) $b->getAttribute('target_level') - (int) $b->getAttribute('current_level');

        return $gapA !== $gapB ? ($gapB <=> $gapA) : ((int) $a->getAttribute('competency_id') <=> (int) $b->getAttribute('competency_id'));
    }

    /**
     * @param  Collection<int, Training>  $trainings
     */
    private function resolveTrainingHint(Collection $trainings, string $compCategory): string
    {
        $needle = mb_strtolower(trim($compCategory));
        $matched = $trainings->first(function (Training $training) use ($needle): bool {
            $tCat = mb_strtolower(trim((string) $training->getAttribute('category')));

            return $tCat !== '' && ($tCat === $needle || str_contains($tCat, $needle) || str_contains($needle, $tCat));
        });

        if ($matched !== null) {
            return sprintf(
                'Daftarkan ke program pelatihan relevan "%s" (%s, %s jam).',
                $matched->getAttribute('title'),
                $matched->getAttribute('provider'),
                $matched->getAttribute('duration_hours')
            );
        }

        return "Daftarkan ke program pelatihan pada kategori {$compCategory} yang sesuai dengan rencana pengembangan tim.";
    }
}
