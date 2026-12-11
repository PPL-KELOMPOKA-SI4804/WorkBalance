<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Workload Risk Model Thresholds & Weights (NFR-07)
    |--------------------------------------------------------------------------
    */
    'workload_risk' => [
        'normal_weekly_hours_threshold' => (float) env('WB_NORMAL_WEEKLY_HOURS', 40.0),
        'critical_weekly_hours_threshold' => (float) env('WB_CRITICAL_WEEKLY_HOURS', 55.0),
        'max_daily_overtime_hours' => (float) env('WB_MAX_DAILY_OVERTIME', 4.0),
        'max_weekly_overtime_hours' => (float) env('WB_MAX_WEEKLY_OVERTIME', 18.0),
        'task_load_safe_ratio' => (float) env('WB_TASK_LOAD_SAFE_RATIO', 1.0),
        'task_load_max_ratio' => (float) env('WB_TASK_LOAD_MAX_RATIO', 1.5),
        'deadline_window_days' => (int) env('WB_DEADLINE_WINDOW_DAYS', 7),
        'medium_risk_threshold' => (float) env('WB_RISK_MEDIUM_THRESHOLD', 40.0),
        'high_risk_threshold' => (float) env('WB_RISK_HIGH_THRESHOLD', 70.0),
        'weights' => [
            'weekly_hours' => (float) env('WB_RISK_WEIGHT_WEEKLY_HOURS', 0.25),
            'overtime' => (float) env('WB_RISK_WEIGHT_OVERTIME', 0.25),
            'task_load' => (float) env('WB_RISK_WEIGHT_TASK_LOAD', 0.25),
            'deadline_pressure' => (float) env('WB_RISK_WEIGHT_DEADLINE', 0.25),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Decent Work Score 6-Dimension Weights & Thresholds (NFR-07)
    |--------------------------------------------------------------------------
    */
    'decent_work' => [
        'weights' => [
            'workload' => (float) env('WB_DW_WEIGHT_WORKLOAD', 1.0),
            'wlb' => (float) env('WB_DW_WEIGHT_WLB', 1.0),
            'compensation' => (float) env('WB_DW_WEIGHT_COMPENSATION', 1.0),
            'safety' => (float) env('WB_DW_WEIGHT_SAFETY', 1.0),
            'voice' => (float) env('WB_DW_WEIGHT_VOICE', 1.0),
            'competency' => (float) env('WB_DW_WEIGHT_COMPETENCY', 1.0),
        ],
        'thresholds' => [
            'good' => (float) env('WB_DW_THRESHOLD_GOOD', 75.0),
            'needs_attention' => (float) env('WB_DW_THRESHOLD_ATTENTION', 50.0),
        ],
        'safety_severe_penalty' => (float) env('WB_DW_SAFETY_SEVERE_PENALTY', 50.0),
    ],

    /*
    |--------------------------------------------------------------------------
    | Rule-Based Recommendation Engine Thresholds (FR-20 & NFR-07)
    |--------------------------------------------------------------------------
    */
    'recommendations' => [
        'decent_work_critical_threshold' => (float) env('WB_REC_DW_CRITICAL', 50.0),
        'decent_work_high_threshold' => (float) env('WB_REC_DW_HIGH', 65.0),
        'decent_work_target_threshold' => (float) env('WB_REC_DW_TARGET', 75.0),
        'competency_high_gap_threshold' => (int) env('WB_REC_COMP_HIGH_GAP', 2),
    ],
];
