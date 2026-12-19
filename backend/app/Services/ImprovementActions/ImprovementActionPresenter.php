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
        return $department?->only(['id', 'code', 'name']);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatPicEmployee(?Employee $pic): ?array
    {
        return $pic?->only(['id', 'employee_code', 'full_name', 'department_id']);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatRecommendation(?Recommendation $rec): ?array
    {
        if ($rec === null) {
            return null;
        }
        $attrs = $rec->only(['id', 'title', 'trigger_source', 'priority', 'period', 'is_adopted']);
        $attrs['is_adopted'] = (bool) ($attrs['is_adopted'] ?? false);

        return $attrs;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function formatUpdates(ImprovementAction $action): array
    {
        return $action->updates
            ->sort(fn (ActionUpdate $a, ActionUpdate $b): int => $this->compareUpdates($a, $b))
            ->values()
            ->map(fn (ActionUpdate $update): array => $this->formatSingleUpdate($update))
            ->all();
    }

    private function compareUpdates(ActionUpdate $a, ActionUpdate $b): int
    {
        $timeCmp = strcmp((string) $a->getAttribute('created_at'), (string) $b->getAttribute('created_at'));

        return $timeCmp !== 0 ? $timeCmp : ((int) $a->getKey() <=> (int) $b->getKey());
    }

    /**
     * @return array<string, mixed>
     */
    private function formatSingleUpdate(ActionUpdate $update): array
    {
        $attrs = $update->only(['id', 'previous_status', 'new_status', 'notes', 'updated_by']);
        $updater = $update->getRelationValue('updater');

        return array_merge($attrs, [
            'updater' => $updater?->only(['id', 'employee_code', 'full_name']),
            'created_at' => $update->getAttribute('created_at')?->toISOString(),
        ]);
    }
}
