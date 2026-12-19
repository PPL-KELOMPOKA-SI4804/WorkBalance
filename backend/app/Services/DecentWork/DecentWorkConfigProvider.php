<?php

namespace App\Services\DecentWork;

class DecentWorkConfigProvider
{
    /**
     * Metadata definitions for all 6 Decent Work dimensions (PRD Sub-Bab 4.2).
     *
     * @var array<string, array{field: string, label: string, source: string, recommendation: string}>
     */
    private const DIMENSION_META = [
        'workload' => ['field' => 'dim_workload_score', 'label' => 'Waktu Kerja & Beban', 'source' => 'Hasil Workload Risk pegawai departemen', 'recommendation' => 'Tinjau distribusi tugas mingguan, evaluasi target tenggat, dan lakukan redistribusi beban kerja pada pegawai berisiko tinggi.'],
        'wlb' => ['field' => 'dim_wlb_score', 'label' => 'Keseimbangan Hidup & Kerja', 'source' => 'Respons survei kondisi kerja (agregat NFR-02)', 'recommendation' => 'Kurangi lembur di luar jam kerja normal dan pastikan penjadwalan cuti serta waktu pemulihan tim berjalan seimbang.'],
        'compensation' => ['field' => 'dim_compensation_score', 'label' => 'Kelengkapan Kompensasi', 'source' => 'Kelengkapan pencatatan data kompensasi periode berjalan', 'recommendation' => 'Lengkapi dan verifikasi pencatatan komponen kompensasi pegawai aktif untuk periode berjalan bersama tim admin/SDM.'],
        'safety' => ['field' => 'dim_safety_score', 'label' => 'Keselamatan Kerja (K3)', 'source' => 'Jumlah insiden berat & rasio penyelesaian insiden K3', 'recommendation' => 'Percepat investigasi dan penyelesaian insiden K3 yang masih terbuka serta adakan inspeksi preventif area kerja.'],
        'voice' => ['field' => 'dim_voice_score', 'label' => 'Suara Pekerja', 'source' => 'Penyelesaian permasalahan kerja & partisipasi survei', 'recommendation' => 'Tingkatkan tindak lanjut laporan permasalahan kerja tim dan dorong partisipasi anonim pegawai dalam survei kondisi kerja.'],
        'competency' => ['field' => 'dim_competency_score', 'label' => 'Pengembangan Kompetensi', 'source' => 'Partisipasi pelatihan & pencapaian target kompetensi', 'recommendation' => 'Daftarkan pegawai dengan gap kompetensi ke program pelatihan relevan dan lakukan asesmen ulang secara berkala.'],
    ];

    /**
     * @return array<string, array{field: string, label: string, source: string, recommendation: string}>
     */
    public function getDimensionMeta(): array
    {
        return self::DIMENSION_META;
    }

    /**
     * Retrieve centralized NFR-07 weights, thresholds, and penalties for Decent Work Score.
     *
     * @return array<string, mixed>
     */
    public function getModelConfig(): array
    {
        $config = config('workbalance.decent_work', []);
        [$rawWeights, $normalizedWeights] = $this->resolveWeights(
            is_array($config['weights'] ?? null) ? $config['weights'] : []
        );

        return [
            'raw_weights' => $rawWeights,
            'normalized_weights' => $normalizedWeights,
            'thresholds' => $this->resolveThresholds(
                is_array($config['thresholds'] ?? null) ? $config['thresholds'] : []
            ),
            'safety_severe_penalty' => max(0.0, (float) ($config['safety_severe_penalty'] ?? 50.0)),
        ];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array{0: array<string, float>, 1: array<string, float>}
     */
    private function resolveWeights(array $overrides): array
    {
        $rawWeights = [];
        foreach ($this->defaultWeights() as $key => $defaultVal) {
            $rawWeights[$key] = round(max(0.0, (float) ($overrides[$key] ?? $defaultVal)), 4);
        }

        $weightSum = array_sum($rawWeights);
        if ($weightSum <= 0.0) {
            $rawWeights = $this->defaultWeights();
            $weightSum = array_sum($rawWeights);
        }

        $normalizedWeights = [];
        foreach ($rawWeights as $key => $value) {
            $normalizedWeights[$key] = round($value / $weightSum, 6);
        }

        return [$rawWeights, $normalizedWeights];
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array{good: float, needs_attention: float}
     */
    private function resolveThresholds(array $overrides): array
    {
        $good = max(0.0, min(100.0, (float) ($overrides['good'] ?? 75.0)));
        $needsAttention = max(0.0, min($good, (float) ($overrides['needs_attention'] ?? 50.0)));

        return ['good' => $good, 'needs_attention' => $needsAttention];
    }

    /**
     * Retrieve normalized 6-dimension weights (NFR-07).
     *
     * @return array<string, float>
     */
    public function getNormalizedWeights(): array
    {
        $defaults = $this->defaultWeights();
        $overrides = config('workbalance.decent_work.weights', []);
        $raw = is_array($overrides) ? array_merge($defaults, $overrides) : $defaults;
        $sum = array_sum(array_map(fn ($v) => max(0.0, (float) $v), $raw));

        if ($sum <= 0.0) {
            $sum = 6.0;
            $raw = $defaults;
        }

        $normalized = [];
        foreach ($defaults as $key => $defaultVal) {
            $normalized[$key] = max(0.0, (float) ($raw[$key] ?? $defaultVal)) / $sum;
        }

        return $normalized;
    }

    /**
     * @param  array{good?: float, needs_attention?: float}|null  $thresholds
     */
    public function resolveStatusCategory(float $finalScore, ?array $thresholds = null): string
    {
        $good = (float) ($thresholds['good'] ?? 75.0);
        $needsAttention = (float) ($thresholds['needs_attention'] ?? 50.0);

        if ($finalScore >= $good) {
            return 'good';
        }

        return $finalScore >= $needsAttention ? 'needs_attention' : 'action_priority';
    }

    public function resolveRiskCategory(float $avgRiskScore, int $highRiskCount = 0): string
    {
        if ($avgRiskScore >= 70.0 || $highRiskCount > 0) {
            return 'high';
        }

        return $avgRiskScore >= 40.0 ? 'medium' : 'low';
    }

    /**
     * @param  array<string, float>  $scores
     * @return array{key: string, label: string, score: float}
     */
    public function resolveExtremeDimension(array $scores, bool $findLowest): array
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

    /**
     * @return array<string, float>
     */
    private function defaultWeights(): array
    {
        return [
            'workload' => 1.0,
            'wlb' => 1.0,
            'compensation' => 1.0,
            'safety' => 1.0,
            'voice' => 1.0,
            'competency' => 1.0,
        ];
    }
}
