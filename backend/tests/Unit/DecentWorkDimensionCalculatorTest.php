<?php

namespace Tests\Unit;

use App\Services\DecentWork\DecentWorkConfigProvider;
use App\Services\DecentWork\DecentWorkDimensionCalculator;
use Tests\TestCase;

class DecentWorkDimensionCalculatorTest extends TestCase
{
    public function test_normalizes_dynamic_nfr07_weights_and_falls_back_when_all_zero(): void
    {
        config([
            'workbalance.decent_work.weights' => [
                'workload' => 3.0,
                'wlb' => 3.0,
                'compensation' => 0.0,
                'safety' => 0.0,
                'voice' => 0.0,
                'competency' => 0.0,
            ],
        ]);

        $provider = new DecentWorkConfigProvider();
        $config = $provider->getModelConfig();
        $this->assertEquals(0.5, $config['normalized_weights']['workload']);
        $this->assertEquals(0.5, $config['normalized_weights']['wlb']);
        $this->assertEquals(0.0, $config['normalized_weights']['safety']);

        config([
            'workbalance.decent_work.weights' => [
                'workload' => 0.0,
                'wlb' => 0.0,
                'compensation' => 0.0,
                'safety' => 0.0,
                'voice' => 0.0,
                'competency' => 0.0,
            ],
        ]);

        $fallbackConfig = $provider->getModelConfig();
        $this->assertEqualsWithDelta(1 / 6, $fallbackConfig['normalized_weights']['workload'], 0.0001);
    }

    public function test_computes_weighted_total_clamped_and_classifies_thresholds(): void
    {
        config([
            'workbalance.decent_work.thresholds' => [
                'good' => 80.0,
                'needs_attention' => 55.0,
            ],
        ]);

        $provider = new DecentWorkConfigProvider();
        $calculator = new DecentWorkDimensionCalculator($provider);
        $config = $provider->getModelConfig();

        $total = $calculator->computeWeightedTotal(
            ['workload' => 90.0, 'wlb' => 80.0, 'compensation' => 80.0, 'safety' => 80.0, 'voice' => 70.0, 'competency' => 80.0],
            $config['normalized_weights']
        );

        $this->assertSame(80.0, $total);
        $this->assertSame('good', $provider->resolveStatusCategory(80.0, $config['thresholds']));
        $this->assertSame('needs_attention', $provider->resolveStatusCategory(60.0, $config['thresholds']));
        $this->assertSame('action_priority', $provider->resolveStatusCategory(54.99, $config['thresholds']));
    }
}
