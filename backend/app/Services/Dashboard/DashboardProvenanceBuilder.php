<?php

namespace App\Services\Dashboard;

use App\Services\Workload\WorkloadPeriodContext;
use Illuminate\Support\Collection;

class DashboardProvenanceBuilder
{
    /**
     * Build the 6 Decent Work dimension entries with aggregate provenance text (NFR-02 safe).
     *
     * @param  array<string, mixed>  $inputs
     * @param  array<string, mixed>  $params
     * @return array<int, array<string, mixed>>
     */
    public function buildDecentWorkEntries(
        int $empCount,
        array $inputs,
        array $params,
        float $severePenalty
    ): array {
        return [
            $this->buildWorkloadDimension($empCount, $params['priorities']),
            $this->buildWlbDimension($empCount, $params['survey']),
            $this->buildCompensationDimension($empCount, (int) $inputs['comp_complete_count']),
            $this->buildSafetyDimension($inputs['incidents'], $severePenalty),
            $this->buildVoiceDimension($params),
            $this->buildCompetencyDimension($empCount, (int) $inputs['trained_count'], $inputs['competencies']),
        ];
    }

    /**
     * Build team-average Workload Risk breakdown and threshold metadata for provenance inspection.
     *
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @return array<string, mixed>
     */
    public function buildWorkloadRiskBreakdown(Collection $priorities, WorkloadPeriodContext $context): array
    {
        $empCount = $priorities->count();
        $t = $context->thresholds;
        $w = $t['weights'];
        $avgScore = $empCount > 0 ? round((float) $priorities->avg('final_score'), 2) : 0.0;
        $overriddenCount = $priorities->where('is_overridden', true)->count();
        $thresholds = $this->extractWorkloadThresholds($t);

        return [
            'active_employees_count' => $empCount,
            'avg_score' => $avgScore,
            'distribution' => [
                'high' => $priorities->where('risk_category', 'high')->count(),
                'medium' => $priorities->where('risk_category', 'medium')->count(),
                'low' => $priorities->where('risk_category', 'low')->count(),
                'overridden' => $overriddenCount,
            ],
            'thresholds' => $thresholds,
            'category_rule_note' => $this->resolveTeamRiskRuleNote($avgScore, $overriddenCount, $thresholds),
            'sub_indicators' => [
                $this->buildWeeklyHoursIndicator($priorities, $empCount, $w, $thresholds),
                $this->buildOvertimeIndicator($priorities, $empCount, $w, $thresholds),
                $this->buildTaskLoadIndicator($priorities, $empCount, $w, $thresholds),
                $this->buildDeadlineIndicator($priorities, $empCount, $w, $thresholds),
            ],
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @return array<string, mixed>
     */
    private function buildWorkloadDimension(int $empCount, Collection $priorities): array
    {
        $avgRisk = $priorities->isNotEmpty() ? round((float) $priorities->avg('final_score'), 1) : 0.0;

        return [
            'key' => 'workload',
            'label' => '1. Waktu Kerja & Beban',
            'score' => round(min(100.0, max(0.0, 100.0 - $avgRisk)), 2),
            'description' => '100 dikurangi rata-rata skor Workload Risk pegawai.',
            'formula' => '100 - Rata-rata Workload Risk Tim',
            'inputs_summary' => "100 - {$avgRisk} rata-rata risiko dari {$empCount} pegawai aktif.",
        ];
    }

    /**
     * @param  array<string, mixed>  $survey
     * @return array<string, mixed>
     */
    private function buildWlbDimension(int $empCount, array $survey): array
    {
        $avgWlb = $survey['avg_wlb_score'] ?? null;
        $respondents = (int) ($survey['respondents_count'] ?? 0);

        return [
            'key' => 'wlb',
            'label' => '2. Keseimbangan Kerja-Hidup',
            'score' => round(min(100.0, max(0.0, (float) ($survey['converted_wlb_dimension_score'] ?? 0.0))), 2),
            'description' => $avgWlb !== null ? "Skor WLB survei agregat {$avgWlb} / 5." : 'Menunggu pengisian survei periode berjalan.',
            'formula' => '((Rata-rata WLB - 1) / 4) x 100',
            'inputs_summary' => $avgWlb !== null
                ? "Rata-rata WLB {$avgWlb}/5 dari {$respondents} responden agregat (NFR-02)."
                : "Belum ada respons survei pada periode ini ({$empCount} pegawai aktif).",
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildCompensationDimension(int $empCount, int $completeCount): array
    {
        return [
            'key' => 'compensation',
            'label' => '3. Kelengkapan Kompensasi',
            'score' => $empCount > 0 ? round(($completeCount / $empCount) * 100.0, 2) : 0.0,
            'description' => "{$completeCount} dari {$empCount} pegawai memiliki catatan kompensasi lengkap.",
            'formula' => '(Pegawai Kompensasi Lengkap / Total Pegawai Aktif) x 100',
            'inputs_summary' => "{$completeCount} dari {$empCount} pegawai aktif tercatat lengkap.",
        ];
    }

    /**
     * @param  Collection<int, mixed>  $incidents
     * @return array<string, mixed>
     */
    private function buildSafetyDimension(Collection $incidents, float $severePenalty): array
    {
        $total = $incidents->count();
        $resolved = $incidents->where('status', 'resolved')->count();
        $severe = $incidents->where('severity', 'severe')->count();
        $severityScore = max(0.0, 100.0 - ($severePenalty * $severe));
        $resolutionScore = $total > 0 ? (($resolved / $total) * 100.0) : 100.0;

        return [
            'key' => 'safety',
            'label' => '4. Keselamatan Kerja (K3)',
            'score' => round(($severityScore + $resolutionScore) / 2.0, 2),
            'description' => $total === 0 ? '0 insiden keselamatan tercatat pada periode ini.' : "{$resolved} dari {$total} insiden selesai ditangani.",
            'formula' => "(Skor Insiden Berat [penalti {$severePenalty}] + % Penyelesaian) / 2",
            'inputs_summary' => "{$severe} insiden berat; {$resolved}/{$total} insiden selesai ditangani.",
        ];
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    private function buildVoiceDimension(array $params): array
    {
        $totalIssues = (int) $params['total_issues'];
        $resolvedIssues = (int) $params['resolved_issues'];
        $issuePct = $totalIssues > 0 ? (($resolvedIssues / $totalIssues) * 100.0) : 100.0;
        $surveyPct = (float) ($params['survey']['participation_rate'] ?? 0.0);

        return [
            'key' => 'voice',
            'label' => '5. Suara Pekerja',
            'score' => round(($issuePct + $surveyPct) / 2.0, 2),
            'description' => 'Rasio penyelesaian isu ('.round($issuePct, 1).'%) & partisipasi survei ('.round($surveyPct, 1).'%).',
            'formula' => '(% Penyelesaian Isu + % Partisipasi Survei) / 2',
            'inputs_summary' => "{$resolvedIssues}/{$totalIssues} isu selesai (".round($issuePct, 1).'%); partisipasi survei '.round($surveyPct, 1).'%.',
        ];
    }

    /**
     * @param  Collection<int, mixed>  $competencies
     * @return array<string, mixed>
     */
    private function buildCompetencyDimension(int $empCount, int $trainedCount, Collection $competencies): array
    {
        $trainingPct = $empCount > 0 ? (($trainedCount / $empCount) * 100.0) : 0.0;
        $totalComp = $competencies->count();
        $metComp = $competencies->filter(fn ($c) => $c->current_level >= $c->target_level)->count();
        $compTargetPct = $totalComp > 0 ? (($metComp / $totalComp) * 100.0) : 0.0;

        return [
            'key' => 'competency',
            'label' => '6. Pengembangan Kompetensi',
            'score' => round(($trainingPct + $compTargetPct) / 2.0, 2),
            'description' => "{$trainedCount} dari {$empCount} pegawai mengikuti pelatihan; {$metComp}/{$totalComp} target kompetensi.",
            'formula' => '(% Pegawai Terlatih + % Target Kompetensi Tercapai) / 2',
            'inputs_summary' => "{$trainedCount}/{$empCount} pegawai ikut pelatihan (".round($trainingPct, 1)."%); {$metComp}/{$totalComp} target kompetensi tercapai.",
        ];
    }

    /**
     * @param  array<string, mixed>  $t
     * @return array<string, float|int>
     */
    private function extractWorkloadThresholds(array $t): array
    {
        return [
            'medium' => (float) $t['medium_risk_threshold'],
            'high' => (float) $t['high_risk_threshold'],
            'normal_weekly_hours' => (float) $t['normal_weekly_hours_threshold'],
            'critical_weekly_hours' => (float) $t['critical_weekly_hours_threshold'],
            'max_daily_overtime' => (float) $t['max_daily_overtime_hours'],
            'max_weekly_overtime' => (float) $t['max_weekly_overtime_hours'],
            'task_load_safe_ratio' => (float) $t['task_load_safe_ratio'],
            'task_load_max_ratio' => (float) $t['task_load_max_ratio'],
            'deadline_window_days' => (int) $t['deadline_window_days'],
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @param  array<string, float>  $weights
     * @param  array<string, float|int>  $thresholds
     * @return array<string, mixed>
     */
    private function buildWeeklyHoursIndicator(Collection $priorities, int $empCount, array $weights, array $thresholds): array
    {
        $totalHours = round((float) $priorities->sum('weekly_hours_total'), 1);
        $avgHours = $empCount > 0 ? round($totalHours / $empCount, 1) : 0.0;

        return [
            'key' => 'weekly_hours',
            'label' => '1. Waktu Kerja Mingguan',
            'avg_score' => $empCount > 0 ? round((float) $priorities->avg('weekly_hours_score'), 2) : 0.0,
            'weight_pct' => round(((float) ($weights['weekly_hours'] ?? 0.25)) * 100.0, 1),
            'formula' => "Interpolasi jam kerja mingguan (sehat <= {$thresholds['normal_weekly_hours']}j, kritis >= {$thresholds['critical_weekly_hours']}j)",
            'source' => 'Work Logs mingguan',
            'inputs_summary' => "Rata-rata {$avgHours}j/pegawai (total {$totalHours}j dari {$empCount} pegawai aktif).",
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @param  array<string, float>  $weights
     * @param  array<string, float|int>  $thresholds
     * @return array<string, mixed>
     */
    private function buildOvertimeIndicator(Collection $priorities, int $empCount, array $weights, array $thresholds): array
    {
        $totalOtHours = round((float) $priorities->sum('overtime_hours_total'), 1);
        $avgOtDays = $empCount > 0 ? round((float) $priorities->avg('overtime_days_count'), 1) : 0.0;
        $overridden = $priorities->where('is_overridden', true)->count();

        return [
            'key' => 'overtime',
            'label' => '2. Lembur (PP 35/2021)',
            'avg_score' => $empCount > 0 ? round((float) $priorities->avg('overtime_score'), 2) : 0.0,
            'weight_pct' => round(((float) ($weights['overtime'] ?? 0.25)) * 100.0, 1),
            'formula' => "Proporsi hari lembur vs hari kerja normal; >{$thresholds['max_daily_overtime']}j/hari atau >{$thresholds['max_weekly_overtime']}j/minggu = 100",
            'source' => 'Lembur disetujui / selisih Work Logs',
            'inputs_summary' => "Total {$totalOtHours}j lembur, rata-rata {$avgOtDays} hari/pegawai ({$overridden} override PP 35/2021).",
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @param  array<string, float>  $weights
     * @param  array<string, float|int>  $thresholds
     * @return array<string, mixed>
     */
    private function buildTaskLoadIndicator(Collection $priorities, int $empCount, array $weights, array $thresholds): array
    {
        $totalEstHours = round((float) $priorities->sum('active_estimated_hours'), 1);
        $totalCapHours = round((float) $priorities->sum('available_capacity_hours'), 1);
        $totalLeaveHours = round((float) $priorities->sum('approved_leave_hours'), 1);

        return [
            'key' => 'task_load',
            'label' => '3. Beban Tugas vs Kapasitas',
            'avg_score' => $empCount > 0 ? round((float) $priorities->avg('task_load_score'), 2) : 0.0,
            'weight_pct' => round(((float) ($weights['task_load'] ?? 0.25)) * 100.0, 1),
            'formula' => "Rasio estimasi tugas aktif / kapasitas efektif (aman <= {$thresholds['task_load_safe_ratio']}, maks >= {$thresholds['task_load_max_ratio']})",
            'source' => 'Penugasan Aktif & Cuti Disetujui',
            'inputs_summary' => "Estimasi {$totalEstHours}j / kapasitas efektif {$totalCapHours}j (cuti disetujui {$totalLeaveHours}j).",
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $priorities
     * @param  array<string, float>  $weights
     * @param  array<string, float|int>  $thresholds
     * @return array<string, mixed>
     */
    private function buildDeadlineIndicator(Collection $priorities, int $empCount, array $weights, array $thresholds): array
    {
        $totalActive = (int) $priorities->sum('active_assignments_count');
        $totalUrgent = (int) $priorities->sum('urgent_assignments_count');
        $totalOverdue = (int) $priorities->sum('overdue_assignments_count');

        return [
            'key' => 'deadline_pressure',
            'label' => '4. Tekanan Tenggat',
            'avg_score' => $empCount > 0 ? round((float) $priorities->avg('deadline_pressure_score'), 2) : 0.0,
            'weight_pct' => round(((float) ($weights['deadline_pressure'] ?? 0.25)) * 100.0, 1),
            'formula' => "Proporsi tugas aktif jatuh tempo <= {$thresholds['deadline_window_days']} hari (termasuk overdue)",
            'source' => 'Penugasan Aktif',
            'inputs_summary' => "{$totalUrgent} tugas urgent ({$totalOverdue} lewat tenggat) dari {$totalActive} penugasan aktif.",
        ];
    }

    /**
     * @param  array<string, float|int>  $thresholds
     */
    private function resolveTeamRiskRuleNote(float $avgScore, int $overriddenCount, array $thresholds): string
    {
        $medium = $thresholds['medium'];
        $high = $thresholds['high'];

        if ($overriddenCount > 0) {
            return "Terdapat {$overriddenCount} pegawai terkena Override PP No. 35/2021, sehingga kategori tim otomatis dinaikkan menjadi Risiko Tinggi meskipun rata-rata skor tim berada di {$avgScore} (ambang normal >= {$high}).";
        }

        return "Kategori ditentukan dari rata-rata skor tim ({$avgScore}): < {$medium} Risiko Rendah, {$medium}-".round($high - 0.1, 1)." Risiko Sedang, >= {$high} Risiko Tinggi.";
    }
}
