<?php

namespace App\Services\Workload;

use Carbon\Carbon;

readonly class WorkloadPeriodContext
{
    public string $periodWeek;

    public string $periodMonth;

    public Carbon $weekStart;

    public Carbon $weekEnd;

    public string $today;

    public string $soonBoundary;

    /**
     * @param  array{period_week: string, period_month: string, week_start: Carbon, week_end: Carbon}  $window
     * @param  array<string, mixed>  $thresholds
     */
    public function __construct(
        array $window,
        public array $thresholds,
    ) {
        $deadlineWindowDays = (int) ($thresholds['deadline_window_days'] ?? 7);
        $this->periodWeek = $window['period_week'];
        $this->periodMonth = $window['period_month'];
        $this->weekStart = $window['week_start'];
        $this->weekEnd = $window['week_end'];
        $this->today = now()->toDateString();
        $this->soonBoundary = now()->addDays($deadlineWindowDays)->toDateString();
    }

    /**
     * Resolve weekly period boundaries from ISO week / month request parameters.
     *
     * @param  array<string, mixed>  $thresholds
     */
    public static function fromRequest(?string $requestedWeek, ?string $requestedMonth, array $thresholds): self
    {
        [$periodWeek, $periodMonth, $weekStart, $weekEnd] = self::resolveWeekWindow($requestedWeek, $requestedMonth);

        return new self([
            'period_week' => $periodWeek,
            'period_month' => $periodMonth,
            'week_start' => $weekStart,
            'week_end' => $weekEnd,
        ], $thresholds);
    }

    /**
     * Construct context from pre-resolved weekly window dates.
     *
     * @param  array{period_week: string, period_month: string, week_start: Carbon, week_end: Carbon}  $window
     * @param  array<string, mixed>  $thresholds
     */
    public static function fromDashboardWindow(array $window, array $thresholds): self
    {
        return new self($window, $thresholds);
    }

    /**
     * @return array{0: string, 1: string, 2: Carbon, 3: Carbon}
     */
    public static function resolveWeekWindow(?string $requestedWeek, ?string $requestedMonth): array
    {
        if ($requestedWeek !== null && preg_match('/^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/', trim($requestedWeek), $matches)) {
            $weekStart = Carbon::now()->setISODate((int) $matches[1], (int) $matches[2])->startOfWeek();
            $weekEnd = $weekStart->copy()->endOfWeek();
            $periodMonth = $requestedMonth !== null && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', trim($requestedMonth))
                ? trim($requestedMonth)
                : $weekEnd->format('Y-m');

            return [$weekStart->format('o-\WW'), $periodMonth, $weekStart, $weekEnd];
        }

        if ($requestedMonth !== null && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', trim($requestedMonth))) {
            $monthTrimmed = trim($requestedMonth);
            $weekStart = $monthTrimmed === now()->format('Y-m')
                ? now()->startOfWeek()
                : Carbon::createFromFormat('!Y-m', $monthTrimmed)->endOfMonth()->startOfWeek();

            return [$weekStart->format('o-\WW'), $monthTrimmed, $weekStart, $weekStart->copy()->endOfWeek()];
        }

        $weekStart = now()->startOfWeek();

        return [$weekStart->format('o-\WW'), $weekStart->copy()->endOfWeek()->format('Y-m'), $weekStart, $weekStart->copy()->endOfWeek()];
    }
}
