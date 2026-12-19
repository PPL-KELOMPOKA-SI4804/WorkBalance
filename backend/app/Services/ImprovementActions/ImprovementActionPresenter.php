<?php

namespace App\Services\ImprovementActions;

use App\Models\ActionUpdate;
use App\Models\Department;
use App\Models\Employee;
use App\Models\ImprovementAction;
use App\Models\Recommendation;

class ImprovementActionPresenter
{
    /**
     * Format improvement action payload consistently across list, create, show, and update responses.
     *
     * @return array<string, mixed>
     */
    public function formatAction(ImprovementAction $action, bool $includeUpdates): array
    {
        $isOverdue = ! in_array($action->status, ['completed', 'cancelled'], true)
            && $action->due_date !== null
            && $action->due_date->lt(now()->startOfDay());

        $updatesCount = $includeUpdates
            ? $action->updates->count()
            : (int) ($action->updates_count ?? 0);

        $payload = [
            'id' => $action->id,
            'recommendation_id' => $action->recommendation_id,
            'department_id' => $action->department_id,
            'pic_employee_id' => $action->pic_employee_id,
            'title' => $action->title,
            'action_plan' => $action->action_plan,
            'due_date' => $action->due_date?->format('Y-m-d'),
            'status' => $action->status,
            'is_overdue' => $isOverdue,
            'updates_count' => $updatesCount,
            'department' => $this->formatDepartment($action->department),
            'pic_employee' => $this->formatPicEmployee($action->picEmployee),
            'recommendation' => $this->formatRecommendation($action->recommendation),
            'created_at' => $action->created_at?->toISOString(),
            'updated_at' => $action->updated_at?->toISOString(),
        ];

        if ($includeUpdates) {
            $payload['updates'] = $this->formatUpdates($action);
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatDepartment(?Department $department): ?array
    {
        return $department ? [
            'id' => $department->id,
            'code' => $department->code,
            'name' => $department->name,
        ] : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatPicEmployee(?Employee $pic): ?array
    {
        return $pic ? [
            'id' => $pic->id,
            'employee_code' => $pic->employee_code,
            'full_name' => $pic->full_name,
            'department_id' => $pic->department_id,
        ] : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatRecommendation(?Recommendation $rec): ?array
    {
        return $rec ? [
            'id' => $rec->id,
            'title' => $rec->title,
            'trigger_source' => $rec->trigger_source,
            'priority' => $rec->priority,
            'period' => $rec->period,
            'is_adopted' => (bool) $rec->is_adopted,
        ] : null;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function formatUpdates(ImprovementAction $action): array
    {
        return $action->updates
            ->sort(function (ActionUpdate $a, ActionUpdate $b): int {
                $timeCmp = strcmp((string) $a->created_at, (string) $b->created_at);

                return $timeCmp !== 0 ? $timeCmp : ($a->id <=> $b->id);
            })
            ->values()
            ->map(function (ActionUpdate $update): array {
                $updater = $update->updater;

                return [
                    'id' => $update->id,
                    'previous_status' => $update->previous_status,
                    'new_status' => $update->new_status,
                    'notes' => $update->notes,
                    'updated_by' => $update->updated_by,
                    'updater' => $updater ? [
                        'id' => $updater->id,
                        'employee_code' => $updater->employee_code,
                        'full_name' => $updater->full_name,
                    ] : null,
                    'created_at' => $update->created_at?->toISOString(),
                ];
            })
            ->all();
    }
}
