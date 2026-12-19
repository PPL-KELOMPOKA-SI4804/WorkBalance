<?php

namespace App\Services;

use App\Models\ActionUpdate;
use App\Models\Department;
use App\Models\Employee;
use App\Models\ImprovementAction;
use App\Models\Recommendation;
use App\Models\UserAccount;
use App\Services\ImprovementActions\ImprovementActionPresenter;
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

    public function __construct(private readonly ImprovementActionPresenter $presenter) {}

    /**
     * List improvement actions with department, PIC, recommendation, and audit counts.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters): array
    {
        $parsed = $this->parseListFilters($filters);

        $formatted = ImprovementAction::query()
            ->with([
                'department:id,code,name',
                'picEmployee:id,employee_code,full_name,department_id',
                'recommendation:id,title,trigger_source,priority,period,is_adopted',
            ])
            ->withCount('updates')
            ->when($parsed['department_id'] !== null, fn ($q) => $q->where('department_id', $parsed['department_id']))
            ->orderByDesc('id')
            ->get()
            ->map(fn (ImprovementAction $action) => $this->presenter->formatAction($action, false));

        return [
            'filters' => $parsed,
            'summary' => $this->buildSummary($formatted),
            'improvement_actions' => $this->applyListFilters($formatted, $parsed),
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'employees' => Employee::query()->where('status', 'active')
                ->select(['id', 'employee_code', 'full_name', 'department_id'])->orderBy('full_name')->get(),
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
                Recommendation::query()->where('id', $recommendationId)->update(['is_adopted' => true]);
            }

            $notes = trim((string) ($data['notes'] ?? ''));
            if ($notes === '') {
                $notes = $recommendationId !== null
                    ? 'Rencana tindak lanjut dibuat dengan mengadopsi rekomendasi sistem.'
                    : 'Rencana tindak lanjut dibuat secara manual oleh pengelola.';
            }

            $this->recordAuditEntry([
                'action' => $created,
                'actor' => $actor,
                'previous_status' => null,
                'new_status' => $status,
                'notes' => $notes,
            ]);

            return $created;
        });

        return $this->find($action);
    }

    /**
     * Load a single improvement action together with its chronological NFR-08 audit history.
     *
     * @return array<string, mixed>
     */
    public function find(ImprovementAction $action): array
    {
        $action->load([
            'department:id,code,name',
            'picEmployee:id,employee_code,full_name,department_id',
            'recommendation:id,title,trigger_source,priority,period,is_adopted',
            'updates.updater:id,employee_code,full_name',
        ]);

        return ['improvement_action' => $this->presenter->formatAction($action, true)];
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
            $updatable = $this->collectUpdatableFields($data);
            if ($updatable !== []) {
                $action->update($updatable);
            }

            $newStatus = (string) $action->status;
            $notes = trim((string) ($data['notes'] ?? ''));
            if ($notes === '') {
                $notes = $previousStatus !== $newStatus
                    ? "Status diperbarui dari {$previousStatus} menjadi {$newStatus}."
                    : 'Detail rencana tindak lanjut diperbarui.';
            }

            $this->recordAuditEntry([
                'action' => $action,
                'actor' => $actor,
                'previous_status' => $previousStatus,
                'new_status' => $newStatus,
                'notes' => $notes,
            ]);
        });

        return $this->find($action->fresh());
    }

    /**
     * Delete an improvement action and restore recommendation adoption state when unlinked.
     */
    public function delete(ImprovementAction $action): void
    {
        DB::transaction(function () use ($action): void {
            $recommendationId = $action->recommendation_id;
            $action->delete();

            if ($recommendationId !== null && ! ImprovementAction::query()->where('recommendation_id', $recommendationId)->exists()) {
                Recommendation::query()->where('id', $recommendationId)->update(['is_adopted' => false]);
            }
        });
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function parseListFilters(array $filters): array
    {
        $status = (string) ($filters['status'] ?? '');

        return [
            'department_id' => ! empty($filters['department_id']) ? (int) $filters['department_id'] : null,
            'status' => array_key_exists($status, self::STATUS_RANK) ? $status : '',
            'pic_employee_id' => ! empty($filters['pic_employee_id']) ? (int) $filters['pic_employee_id'] : null,
            'overdue' => $filters['overdue'] ?? '',
            'search' => trim((string) ($filters['search'] ?? '')),
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $formatted
     * @return array<string, mixed>
     */
    private function buildSummary(Collection $formatted): array
    {
        $total = $formatted->count();
        $completedCount = $formatted->where('status', 'completed')->count();
        $cancelledCount = $formatted->where('status', 'cancelled')->count();
        $activeDenominator = $total - $cancelledCount;

        return [
            'total' => $total,
            'planned_count' => $formatted->where('status', 'planned')->count(),
            'in_progress_count' => $formatted->where('status', 'in_progress')->count(),
            'completed_count' => $completedCount,
            'cancelled_count' => $cancelledCount,
            'overdue_count' => $formatted->where('is_overdue', true)->count(),
            'adopted_from_recommendation_count' => $formatted->filter(fn (array $row) => $row['recommendation_id'] !== null)->count(),
            'completion_rate' => $activeDenominator > 0 ? round(($completedCount / $activeDenominator) * 100.0, 1) : 0.0,
        ];
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $formatted
     * @param  array<string, mixed>  $filters
     * @return array<int, array<string, mixed>>
     */
    private function applyListFilters(Collection $formatted, array $filters): array
    {
        $overdueVal = strtolower((string) $filters['overdue']);
        $needle = mb_strtolower($filters['search']);

        return $formatted
            ->when($filters['status'] !== '', fn (Collection $rows) => $rows->where('status', $filters['status']))
            ->when($filters['pic_employee_id'] !== null, fn (Collection $rows) => $rows->where('pic_employee_id', $filters['pic_employee_id']))
            ->when(in_array($overdueVal, ['1', 'true', 'yes', '0', 'false', 'no'], true), function (Collection $rows) use ($overdueVal) {
                return $rows->where('is_overdue', in_array($overdueVal, ['1', 'true', 'yes'], true));
            })
            ->when($needle !== '', fn (Collection $rows) => $rows->filter(fn (array $row) => $this->matchesSearch($row, $needle)))
            ->sort($this->actionComparator())
            ->values()->all();
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function matchesSearch(array $row, string $needle): bool
    {
        $haystack = mb_strtolower(
            ($row['title'] ?? '').' '.($row['action_plan'] ?? '').' '.
            ($row['department']['name'] ?? '').' '.($row['department']['code'] ?? '').' '.
            ($row['pic_employee']['full_name'] ?? '').' '.($row['pic_employee']['employee_code'] ?? '').' '.
            ($row['recommendation']['title'] ?? '')
        );

        return str_contains($haystack, $needle);
    }

    private function actionComparator(): \Closure
    {
        return function (array $a, array $b): int {
            if ($a['is_overdue'] !== $b['is_overdue']) {
                return $a['is_overdue'] ? -1 : 1;
            }
            $rankA = self::STATUS_RANK[$a['status']] ?? 9;
            $rankB = self::STATUS_RANK[$b['status']] ?? 9;
            if ($rankA !== $rankB) {
                return $rankA <=> $rankB;
            }
            $dateCmp = strcmp((string) ($a['due_date'] ?? ''), (string) ($b['due_date'] ?? ''));

            return $dateCmp !== 0 ? $dateCmp : ($b['id'] <=> $a['id']);
        };
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function collectUpdatableFields(array $data): array
    {
        $updatable = [];
        foreach (['department_id', 'pic_employee_id', 'title', 'action_plan', 'due_date', 'status'] as $field) {
            if (array_key_exists($field, $data) && $data[$field] !== null && $data[$field] !== '') {
                $updatable[$field] = in_array($field, ['department_id', 'pic_employee_id'], true)
                    ? (int) $data[$field]
                    : trim((string) $data[$field]);
            }
        }

        return $updatable;
    }

    /**
     * @param  array{action: ImprovementAction, actor: UserAccount, previous_status: ?string, new_status: string, notes: string}  $entry
     */
    private function recordAuditEntry(array $entry): void
    {
        $action = $entry['action'];
        $actor = $entry['actor'];

        ActionUpdate::create([
            'improvement_action_id' => $action->id,
            'updated_by' => $actor->employee?->id ?? (int) $action->pic_employee_id,
            'previous_status' => $entry['previous_status'],
            'new_status' => $entry['new_status'],
            'notes' => $entry['notes'],
            'created_at' => now(),
        ]);
    }
}
