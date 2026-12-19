<?php

namespace App\Services\DecentWork;

use App\Models\DecentWorkScore;
use App\Models\Department;

class DecentWorkScorePresenter
{
    public function __construct(private readonly DecentWorkConfigProvider $configProvider) {}

    /**
     * Format a unified response item combining persisted or live scores with aggregated metrics.
     *
     * @param  array{period_month: string, persisted: ?DecentWorkScore, live: ?array<string, mixed>, model_config: array<string, mixed>}  $context
     * @return array<string, mixed>
     */
    public function formatItem(Department $dept, array $context): array
    {
        $persisted = $context['persisted'];
        $live = $context['live'];
        $resolved = $this->extractScores($persisted, $live);
        $metaMap = $this->configProvider->getDimensionMeta();
        $normalizedWeights = $context['model_config']['normalized_weights'] ?? [];

        $dimensions = [];
        foreach ($metaMap as $key => $meta) {
            $dimensions[] = [
                'key' => $key,
                'field' => $meta['field'],
                'label' => $meta['label'],
                'score' => $resolved['scores'][$key] ?? 0.0,
                'weight_pct' => round(((float) ($normalizedWeights[$key] ?? 0.0)) * 100.0, 2),
                'source' => $meta['source'],
            ];
        }

        $weakest = $this->configProvider->resolveExtremeDimension($resolved['scores'], true);
        $strongest = $this->configProvider->resolveExtremeDimension($resolved['scores'], false);

        return [
            'id' => $persisted?->id,
            'department_id' => $dept->id,
            'period_month' => $context['period_month'],
            'is_persisted' => $persisted !== null,
            'department' => ['id' => $dept->id, 'code' => $dept->code, 'name' => $dept->name],
            'dim_workload_score' => $resolved['scores']['workload'],
            'dim_wlb_score' => $resolved['scores']['wlb'],
            'dim_compensation_score' => $resolved['scores']['compensation'],
            'dim_safety_score' => $resolved['scores']['safety'],
            'dim_voice_score' => $resolved['scores']['voice'],
            'dim_competency_score' => $resolved['scores']['competency'],
            'final_score' => $resolved['final_score'],
            'status_category' => $resolved['status_category'],
            'dimensions' => $dimensions,
            'weakest_dimension' => $weakest,
            'strongest_dimension' => $strongest,
            'recommendation_note' => $metaMap[$weakest['key']]['recommendation'] ?? '',
            'metrics' => $live['metrics'] ?? ['active_employees_count' => 0, 'survey_responses_count' => 0],
            'calculated_at' => $persisted?->updated_at?->toISOString(),
        ];
    }

    /**
     * @param  array<string, mixed>|null  $live
     * @return array{scores: array<string, float>, final_score: float, status_category: string}
     */
    private function extractScores(?DecentWorkScore $persisted, ?array $live): array
    {
        if ($persisted) {
            $attrs = $persisted->only([
                'dim_workload_score',
                'dim_wlb_score',
                'dim_compensation_score',
                'dim_safety_score',
                'dim_voice_score',
                'dim_competency_score',
                'final_score',
                'status_category',
            ]);

            return [
                'scores' => [
                    'workload' => $this->roundTwo((float) ($attrs['dim_workload_score'] ?? 0)),
                    'wlb' => $this->roundTwo((float) ($attrs['dim_wlb_score'] ?? 0)),
                    'compensation' => $this->roundTwo((float) ($attrs['dim_compensation_score'] ?? 0)),
                    'safety' => $this->roundTwo((float) ($attrs['dim_safety_score'] ?? 0)),
                    'voice' => $this->roundTwo((float) ($attrs['dim_voice_score'] ?? 0)),
                    'competency' => $this->roundTwo((float) ($attrs['dim_competency_score'] ?? 0)),
                ],
                'final_score' => $this->roundTwo((float) ($attrs['final_score'] ?? 0)),
                'status_category' => (string) ($attrs['status_category'] ?? 'action_priority'),
            ];
        }

        return [
            'scores' => $live['scores'] ?? [
                'workload' => 0.0, 'wlb' => 0.0, 'compensation' => 0.0,
                'safety' => 0.0, 'voice' => 0.0, 'competency' => 0.0,
            ],
            'final_score' => $this->roundTwo((float) ($live['final_score'] ?? 0.0)),
            'status_category' => (string) ($live['status_category'] ?? 'action_priority'),
        ];
    }

    private function roundTwo(float $value): float
    {
        return round($value, 2);
    }
}
