<?php

namespace Tests\Unit;

use App\Models\Competency;
use App\Models\DecentWorkScore;
use App\Models\Employee;
use App\Models\EmployeeCompetency;
use App\Models\Training;
use App\Services\Recommendations\RecommendationRuleEvaluator;
use App\Services\Recommendations\WellbeingRecommendationRules;
use Tests\TestCase;

class RecommendationRuleEvaluatorTest extends TestCase
{
    public function test_thresholds_respect_dynamic_configuration_and_clamp_bounds(): void
    {
        config([
            'workbalance.recommendations' => [
                'decent_work_critical_threshold' => 40,
                'decent_work_high_threshold' => 60,
                'decent_work_target_threshold' => 120,
                'competency_high_gap_threshold' => 0,
            ],
        ]);

        $evaluator = new RecommendationRuleEvaluator;
        $thresholds = $evaluator->getThresholds();

        $this->assertSame(40.0, $thresholds['decent_work_critical_threshold']);
        $this->assertSame(60.0, $thresholds['decent_work_high_threshold']);
        $this->assertSame(100.0, $thresholds['decent_work_target_threshold']);
        $this->assertSame(1, $thresholds['competency_high_gap_threshold']);
        $this->assertTrue($evaluator->hasTrigger('workload_risk_high'));
        $this->assertFalse($evaluator->hasTrigger('unknown_trigger'));
        $this->assertLessThan($evaluator->priorityRank('high'), $evaluator->priorityRank('critical'));
    }

    public function test_find_lowest_dimension_and_priority_resolution(): void
    {
        $rules = new WellbeingRecommendationRules;
        $score = new DecentWorkScore([
            'dim_workload_score' => 82,
            'dim_wlb_score' => 70,
            'dim_compensation_score' => 90,
            'dim_safety_score' => 45,
            'dim_voice_score' => 68,
            'dim_competency_score' => 75,
        ]);

        [$field, $value] = $rules->findLowestDimension($score);

        $this->assertSame('dim_safety_score', $field);
        $this->assertSame(45.0, $value);

        $thresholds = [
            'decent_work_critical_threshold' => 50.0,
            'decent_work_high_threshold' => 65.0,
        ];
        $this->assertSame('critical', $rules->resolveDimensionPriority(45.0, $thresholds));
        $this->assertSame('high', $rules->resolveDimensionPriority(60.0, $thresholds));
        $this->assertSame('medium', $rules->resolveDimensionPriority(70.0, $thresholds));
    }

    public function test_build_competency_gap_candidate_uses_non_punitive_wording_and_matches_training(): void
    {
        $rules = new WellbeingRecommendationRules;
        $employee = new Employee(['full_name' => 'Budi Santoso']);
        $employee->id = 7;

        $competency = new Competency(['name' => 'Manajemen Risiko K3', 'category' => 'Keselamatan']);
        $gap = new EmployeeCompetency([
            'competency_id' => 3,
            'current_level' => 1,
            'target_level' => 4,
        ]);
        $gap->setRelation('competency', $competency);

        $training = new Training([
            'title' => 'Sertifikasi K3 Dasar',
            'category' => 'Keselamatan Kerja',
            'provider' => 'Pusdiklat',
            'duration_hours' => 16,
        ]);

        $candidate = $rules->buildCompetencyGapCandidate([
            'employee' => $employee,
            'rows' => collect([$gap]),
            'trainings' => collect([$training]),
            'period' => '2026-11',
            'thresholds' => ['competency_high_gap_threshold' => 2],
        ]);

        $this->assertNotNull($candidate);
        $this->assertSame('high', $candidate['priority']);
        $this->assertStringContainsString('Sertifikasi K3 Dasar', $candidate['suggested_action']);
        $this->assertStringNotContainsStringIgnoringCase('buruk', $candidate['suggested_action']);
        $this->assertStringNotContainsStringIgnoringCase('bermasalah', $candidate['title']);
    }
}
