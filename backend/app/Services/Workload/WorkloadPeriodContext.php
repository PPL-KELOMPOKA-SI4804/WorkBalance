<?php

namespace App\Services\Workload;

use Carbon\Carbon;

readonly class WorkloadPeriodContext
{
    /**
     * @param  array<string, mixed>  $thresholds
     */
    public function __construct(
        public string $periodWeek,
        public string $periodMonth,
        public Carbon $weekStart,
        public Carbon $weekEnd,
        public string $today,
        public string $soonBoundary,
        public array $thresholds,
    ) {}

    /**
     * Resolve weekly period boundaries from ISO week / month request parameters.
     *
     * @param  array<string, mixed>  $thresholds
     */
    public static function fromRequest(?string $requestedWeek, ?string $requestedMonth, array $thresholds): self
    {
        [$periodWeek, $periodMonth, $weekStart, $weekEnd] = self::resolveWeekWindow($requestedWeek, $requestedMonth);

        return self::fromDashboardWindow($periodWeek, $periodMonth, $weekStart, $weekEnd, $thresholds);
    }

    /**
     * Construct context from pre-resolved weekly window dates.
     *
     * @param  array<string, mixed>  $thresholds
     */
    public static function fromDashboardWindow(
        string $periodWeek,
        string $periodMonth,
        Carbon $weekStart,
        Carbon $weekEnd,
        array $thresholds,
    ): self {
        $deadlineWindowDays = (int) ($thresholds['deadline_window_days'] ?? 7);

        return new self(
            periodWeek: $periodWeek,
            periodMonth: $periodMonth,
            weekStart: $weekStart,
            weekEnd: $weekEnd,
            today: now()->toDateString(),
            soonBoundary: now()->addDays($deadlineWindowDays)->toDateString(),
            thresholds: $thresholds,
        );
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
                : Carbon::createFromFormat('Y-m', $monthTrimmed)->endOfMonth()->startOfWeek();

            return [$weekStart->format('o-\WW'), $monthTrimmed, $weekStart, $weekStart->copy()->endOfWeek()];
        }

        $weekStart = now()->startOfWeek();

        return [$weekStart->format('o-\WW'), $weekStart->copy()->endOfWeek()->format('Y-m'), $weekStart, $weekStart->copy()->endOfWeek()];
    }
}
