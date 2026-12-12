<?php

namespace App\Services;

use App\Models\ActionUpdate;
use App\Models\Department;
use App\Models\Employee;
use App\Models\ImprovementAction;
use App\Models\Recommendation;
use App\Models\UserAccount;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ImprovementActionService
{
    private const STATUS_RANK = [
        'in_progress' => 1,
        'planned' => 2,
        'completed' => 3,
        'cancelled' => 4,
    ];

    /**
     * List improvement actions with department, PIC, recommendation, and audit counts.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $departmentId = ! empty($filters['department_id']) ? (int) $filters['department_id'] : null;
        $statusFilter = ! empty($filters['status'])
            && array_key_exists((string) $filters['status'], self::STATUS_RANK)
            ? (string) $filters['status']
            : '';
        $picEmployeeId = ! empty($filters['pic_employee_id']) ? (int) $filters['pic_employee_id'] : null;
        $overdueFilter = $filters['overdue'] ?? '';
        $search = trim((string) ($filters['search'] ?? ''));

        $actions = ImprovementAction::query()
            ->with([
                'department:id,code,name',
                'picEmployee:id,employee_code,full_name,department_id',
                'recommendation:id,title,trigger_source,priority,period,is_adopted',
            ])
            ->withCount('updates')
            ->when($departmentId !== null, fn ($q) => $q->where('department_id', $departmentId))
            ->orderByDesc('id')
            ->get();

        $formatted = $actions->map(fn (ImprovementAction $action) => $this->formatAction($action, false));

        $total = $formatted->count();
        $plannedCount = $formatted->where('status', 'planned')->count();
        $inProgressCount = $formatted->where('status', 'in_progress')->count();
        $completedCount = $formatted->where('status', 'completed')->count();
        $cancelledCount = $formatted->where('status', 'cancelled')->count();
        $overdueCount = $formatted->where('is_overdue', true)->count();
        $adoptedCount = $formatted->filter(fn (array $row) => $row['recommendation_id'] !== null)->count();

        $activeDenominator = $total - $cancelledCount;
        $completionRate = $activeDenominator > 0
            ? round(($completedCount / $activeDenominator) * 100.0, 1)
            : 0.0;

        $summary = [
            'total' => $total,
            'planned_count' => $plannedCount,
            'in_progress_count' => $inProgressCount,
            'completed_count' => $completedCount,
            'cancelled_count' => $cancelledCount,
            'overdue_count' => $overdueCount,
            'adopted_from_recommendation_count' => $adoptedCount,
            'completion_rate' => $completionRate,
        ];

        $filtered = $formatted
            ->when($statusFilter !== '', fn (Collection $rows) => $rows->where('status', $statusFilter))
            ->when($picEmployeeId !== null, fn (Collection $rows) => $rows->where('pic_employee_id', $picEmployeeId))
            ->when($overdueFilter !== '', function (Collection $rows) use ($overdueFilter) {
                $val = strtolower((string) $overdueFilter);
                if (in_array($val, ['1', 'true', 'yes'], true)) {
                    return $rows->where('is_overdue', true);
                }
                if (in_array($val, ['0', 'false', 'no'], true)) {
                    return $rows->where('is_overdue', false);
                }

                return $rows;
            })
            ->when($search !== '', function (Collection $rows) use ($search) {
                $needle = mb_strtolower($search);

                return $rows->filter(function (array $row) use ($needle): bool {
                    $haystack = mb_strtolower(
                        ($row['title'] ?? '').' '.
                        ($row['action_plan'] ?? '').' '.
                        ($row['department']['name'] ?? '').' '.
                        ($row['department']['code'] ?? '').' '.
                        ($row['pic_employee']['full_name'] ?? '').' '.
                        ($row['pic_employee']['employee_code'] ?? '').' '.
                        ($row['recommendation']['title'] ?? '')
                    );

                    return str_contains($haystack, $needle);
                });
            })
            ->sort(function (array $a, array $b): int {
                if ($a['is_overdue'] !== $b['is_overdue']) {
                    return $a['is_overdue'] ? -1 : 1;
                }

                $rankA = self::STATUS_RANK[$a['status']] ?? 9;
                $rankB = self::STATUS_RANK[$b['status']] ?? 9;
                if ($rankA !== $rankB) {
                    return $rankA <=> $rankB;
                }

                $dateCmp = strcmp((string) ($a['due_date'] ?? ''), (string) ($b['due_date'] ?? ''));
                if ($dateCmp !== 0) {
                    return $dateCmp;
                }

                return $b['id'] <=> $a['id'];
            })
            ->values()
            ->all();

        $departments = Department::query()
            ->select(['id', 'code', 'name'])
            ->orderBy('name')
            ->get();

        $employees = Employee::query()
            ->where('status', 'active')
            ->select(['id', 'employee_code', 'full_name', 'department_id'])
            ->orderBy('full_name')
            ->get();

        return [
            'filters' => [
                'department_id' => $departmentId,
                'status' => $statusFilter,
                'pic_employee_id' => $picEmployeeId,
                'overdue' => $overdueFilter,
                'search' => $search,
            ],
            'summary' => $summary,
            'improvement_actions' => $filtered,
            'departments' => $departments,
            'employees' => $employees,
        ];
    }

    /**
     * Create an improvement action (adopted or manual), adopt recommendation, and write initial NFR-08 audit log.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function create(array $data, UserAccount $actor): array
    {
        $action = DB::transaction(function () use ($data, $actor): ImprovementAction {
            $recommendationId = ! empty($data['recommendation_id']) ? (int) $data['recommendation_id'] : null;
            $status = ! empty($data['status']) ? (string) $data['status'] : 'planned';

            $created = ImprovementAction::create([
                'recommendation_id' => $recommendationId,
                'department_id' => (int) $data['department_id'],
                'pic_employee_id' => (int) $data['pic_employee_id'],
                'title' => trim((string) $data['title']),
                'action_plan' => trim((string) $data['action_plan']),
                'due_date' => (string) $data['due_date'],
                'status' => $status,
            ]);

            if ($recommendationId !== null) {
                Recommendation::query()
                    ->where('id', $recommendationId)
                    ->update(['is_adopted' => true]);
            }

            $notes = isset($data['notes']) ? trim((string) $data['notes']) : '';
            if ($notes === '') {
                $notes = $recommendationId !== null
                    ? 'Rencana tindak lanjut dibuat dengan mengadopsi rekomendasi sistem.'
                    : 'Rencana tindak lanjut dibuat secara manual oleh pengelola.';
            }

            ActionUpdate::create([
                'improvement_action_id' => $created->id,
                'updated_by' => $actor->employee?->id ?? (int) $created->pic_employee_id,
                'previous_status' => null,
                'new_status' => $status,
                'notes' => $notes,
                'created_at' => now(),
            ]);

            return $created;
        });

        return $this->find($action, $actor);
    }

    /**
     * Load a single improvement action together with its chronological NFR-08 audit history.
     *
     * @return array<string, mixed>
     */
    public function find(ImprovementAction $action, UserAccount $actor): array
    {
        $action->load([
            'department:id,code,name',
            'picEmployee:id,employee_code,full_name,department_id',
            'recommendation:id,title,trigger_source,priority,period,is_adopted',
            'updates.updater:id,employee_code,full_name',
        ]);

        return [
            'improvement_action' => $this->formatAction($action, true),
        ];
    }

    /**
     * Update an improvement action and append an immutable NFR-08 audit entry in `action_updates`.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function update(ImprovementAction $action, array $data, UserAccount $actor): array
    {
        DB::transaction(function () use ($action, $data, $actor): void {
            $previousStatus = (string) $action->status;

            $updatable = [];
            foreach (['department_id', 'pic_employee_id', 'title', 'action_plan', 'due_date', 'status'] as $field) {
                if (array_key_exists($field, $data) && $data[$field] !== null && $data[$field] !== '') {
                    $updatable[$field] = in_array($field, ['department_id', 'pic_employee_id'], true)
                        ? (int) $data[$field]
                        : trim((string) $data[$field]);
                }
            }

            if ($updatable !== []) {
                $action->update($updatable);
            }

            $newStatus = (string) $action->status;
            $notes = isset($data['notes']) ? trim((string) $data['notes']) : '';
            if ($notes === '') {
                $notes = $previousStatus !== $newStatus
                    ? "Status diperbarui dari {$previousStatus} menjadi {$newStatus}."
                    : 'Detail rencana tindak lanjut diperbarui.';
            }

            ActionUpdate::create([
                'improvement_action_id' => $action->id,
                'updated_by' => $actor->employee?->id ?? (int) $action->pic_employee_id,
                'previous_status' => $previousStatus,
                'new_status' => $newStatus,
                'notes' => $notes,
                'created_at' => now(),
            ]);
        });

        return $this->find($action->fresh(), $actor);
    }

    /**
     * Delete an improvement action and restore recommendation adoption state when unlinked.
     */
    public function delete(ImprovementAction $action, UserAccount $actor): void
    {
        DB::transaction(function () use ($action): void {
            $recommendationId = $action->recommendation_id;
            $action->delete();

            if ($recommendationId !== null) {
                $hasRemainingActions = ImprovementAction::query()
                    ->where('recommendation_id', $recommendationId)
                    ->exists();

                if (! $hasRemainingActions) {
                    Recommendation::query()
                        ->where('id', $recommendationId)
                        ->update(['is_adopted' => false]);
                }
            }
        });
    }

    /**
     * Format improvement action payload consistently across list, create, show, and update responses.
     *
     * @return array<string, mixed>
     */
    private function formatAction(ImprovementAction $action, bool $includeUpdates): array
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
            'department' => $action->department ? [
                'id' => $action->department->id,
                'code' => $action->department->code,
                'name' => $action->department->name,
            ] : null,
            'pic_employee' => $action->picEmployee ? [
                'id' => $action->picEmployee->id,
                'employee_code' => $action->picEmployee->employee_code,
                'full_name' => $action->picEmployee->full_name,
                'department_id' => $action->picEmployee->department_id,
            ] : null,
            'recommendation' => $action->recommendation ? [
                'id' => $action->recommendation->id,
                'title' => $action->recommendation->title,
                'trigger_source' => $action->recommendation->trigger_source,
                'priority' => $action->recommendation->priority,
                'period' => $action->recommendation->period,
                'is_adopted' => (bool) $action->recommendation->is_adopted,
            ] : null,
            'created_at' => $action->created_at?->toISOString(),
            'updated_at' => $action->updated_at?->toISOString(),
        ];

        if ($includeUpdates) {
            $payload['updates'] = $action->updates
                ->sort(function (ActionUpdate $a, ActionUpdate $b): int {
                    $timeCmp = strcmp((string) $a->created_at, (string) $b->created_at);
                    if ($timeCmp !== 0) {
                        return $timeCmp;
                    }

                    return $a->id <=> $b->id;
                })
                ->values()
                ->map(fn (ActionUpdate $update) => [
                    'id' => $update->id,
                    'previous_status' => $update->previous_status,
                    'new_status' => $update->new_status,
                    'notes' => $update->notes,
                    'updated_by' => $update->updated_by,
                    'updater' => $update->updater ? [
                        'id' => $update->updater->id,
                        'employee_code' => $update->updater->employee_code,
                        'full_name' => $update->updater->full_name,
                    ] : null,
                    'created_at' => $update->created_at?->toISOString(),
                ])
                ->all();
        }

        return $payload;
    }
}
