<?php

namespace App\Services;

use App\Models\Department;
use App\Models\UserAccount;
use App\Models\WorkplaceIssue;
use App\Services\Concerns\AppliesServiceListQueries;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class WorkplaceIssueService
{
    use AppliesServiceListQueries;

    /**
     * Retrieve filtered workplace issues and summary metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = WorkplaceIssue::query()->with(['reporter.position', 'reporter.department', 'department']);
        $summaryBase = WorkplaceIssue::query();

        $this->applyEmployeeRoleScope($query, $actor, $filters, ['column' => 'reported_by', 'summary_base' => $summaryBase]);
        $this->applyIssueFilters($query, $filters);

        $issues = $query
            ->orderByRaw("CASE status WHEN 'open' THEN 1 WHEN 'in_progress' THEN 2 ELSE 3 END")
            ->orderByDesc('created_at')->orderByDesc('id')->get();

        $categories = (clone $summaryBase)->select('category')->distinct()->orderBy('category')->pluck('category')->values()->all();

        return [
            'issues' => $issues,
            'categories' => $categories,
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'summary' => $this->buildSummary($summaryBase),
        ];
    }

    /**
     * Find a single workplace issue with role-based ownership check.
     */
    public function find(WorkplaceIssue $issue, UserAccount $actor): WorkplaceIssue
    {
        $this->assertEmployeeRecordOwnership($actor, $issue->reported_by, 'Anda hanya dapat mengakses laporan permasalahan milik Anda sendiri.');

        return $issue->load(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Submit a new workplace issue inside a transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): WorkplaceIssue
    {
        $employee = $actor->employee;
        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException('Hanya pegawai aktif yang terhubung dengan profil pegawai yang dapat membuat laporan permasalahan.');
        }

        $departmentId = ! empty($data['department_id']) ? (int) $data['department_id'] : $employee->department_id;
        $issue = DB::transaction(fn () => WorkplaceIssue::create([
            'reported_by' => $employee->id,
            'department_id' => $departmentId,
            'category' => trim((string) $data['category']),
            'description' => trim((string) $data['description']),
            'status' => 'open',
            'resolution_notes' => null,
            'resolved_at' => null,
        ]));

        return $issue->load(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Update a workplace issue (employee edits own open report; manager/admin handles follow-up & resolution).
     *
     * @param  array<string, mixed>  $data
     */
    public function update(WorkplaceIssue $issue, array $data, UserAccount $actor): WorkplaceIssue
    {
        if ($actor->role === 'employee') {
            $this->assertEmployeeRecordOwnership($actor, $issue->reported_by, 'Anda tidak memiliki akses untuk mengubah laporan milik pegawai lain.');
            if (array_key_exists('status', $data) || array_key_exists('resolution_notes', $data)) {
                throw new AccessDeniedHttpException('Pegawai tidak dapat mengubah status penanganan atau catatan tindak lanjut laporan.');
            }
            if ($issue->status !== 'open') {
                throw new ConflictHttpException('Laporan yang sedang ditangani atau sudah diselesaikan tidak dapat diubah lagi oleh pelapor.');
            }
        }

        DB::transaction(function () use ($issue, $data, $actor): void {
            $fields = $this->collectUpdateFields($issue, $data, $actor->role !== 'employee');
            if ($fields !== []) {
                $issue->update($fields);
            }
        });

        return $issue->fresh(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Delete an open workplace issue while protecting in-progress or resolved audit trails.
     */
    public function delete(WorkplaceIssue $issue, UserAccount $actor): void
    {
        $this->assertEmployeeRecordOwnership($actor, $issue->reported_by, 'Anda tidak memiliki akses untuk menghapus laporan milik pegawai lain.');
        if ($issue->status !== 'open') {
            throw new ConflictHttpException('Laporan yang sedang ditangani atau sudah diselesaikan tidak dapat dihapus untuk menjaga jejak audit.');
        }

        DB::transaction(fn () => $issue->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyIssueFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $this->applyEmployeeAndDepartmentSearch($query, (string) $filters['search'], 'reporter', ['category', 'description', 'resolution_notes']);
        }
        if (! empty($filters['department_id'])) {
            $query->where('department_id', (int) $filters['department_id']);
        }
        if (! empty($filters['category'])) {
            $query->where('category', trim((string) $filters['category']));
        }
        if (! empty($filters['status']) && in_array($filters['status'], ['open', 'in_progress', 'resolved'], true)) {
            $query->where('status', $filters['status']);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(Builder $summaryBase): array
    {
        $total = (clone $summaryBase)->count();
        $resolved = (clone $summaryBase)->where('status', 'resolved')->count();

        return [
            'total' => $total,
            'open' => (clone $summaryBase)->where('status', 'open')->count(),
            'in_progress' => (clone $summaryBase)->where('status', 'in_progress')->count(),
            'resolved' => $resolved,
            'resolution_rate' => $total > 0 ? round(($resolved / $total) * 100, 1) : 0.0,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function collectUpdateFields(WorkplaceIssue $issue, array $data, bool $canManage): array
    {
        $fields = [];
        foreach (['category', 'description'] as $textField) {
            if (array_key_exists($textField, $data)) {
                $fields[$textField] = trim((string) $data[$textField]);
            }
        }
        if (array_key_exists('department_id', $data)) {
            $fields['department_id'] = (int) $data['department_id'];
        }
        if ($canManage && array_key_exists('resolution_notes', $data)) {
            $notes = $data['resolution_notes'] !== null ? trim((string) $data['resolution_notes']) : null;
            $fields['resolution_notes'] = $notes === '' ? null : $notes;
        }
        if ($canManage && array_key_exists('status', $data)) {
            $fields['status'] = $data['status'];
            $fields['resolved_at'] = $data['status'] === 'resolved' ? ($issue->resolved_at ?? now()) : null;
        }

        return $fields;
    }
}
