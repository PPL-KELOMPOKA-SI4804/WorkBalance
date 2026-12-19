<?php

namespace App\Services;

use App\Models\Department;
use App\Models\SafetyIncident;
use App\Models\UserAccount;
use App\Services\Concerns\AppliesServiceListQueries;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class SafetyIncidentService
{
    use AppliesServiceListQueries;

    /**
     * Retrieve filtered safety incidents and K3 Dimension 4 summary metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = SafetyIncident::query()->with(['reporter.position', 'reporter.department', 'department']);
        $summaryBase = SafetyIncident::query();

        $this->applyEmployeeRoleScope($query, $actor, $filters, ['column' => 'reported_by', 'summary_base' => $summaryBase]);
        $this->applyIncidentFilters($query, $filters);

        $incidents = $query
            ->orderByRaw("CASE status WHEN 'reported' THEN 1 WHEN 'investigating' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE severity WHEN 'severe' THEN 1 WHEN 'moderate' THEN 2 ELSE 3 END")
            ->orderByDesc('incident_date')->orderByDesc('id')->get();

        return [
            'incidents' => $incidents,
            'departments' => Department::query()->select(['id', 'code', 'name'])->orderBy('name')->get(),
            'summary' => $this->buildSummary($summaryBase),
        ];
    }

    /**
     * Find a single safety incident with ownership enforcement for employees.
     */
    public function find(SafetyIncident $incident, UserAccount $actor): SafetyIncident
    {
        $this->assertEmployeeRecordOwnership($actor, $incident->reported_by, 'Anda hanya dapat mengakses laporan insiden K3 milik Anda sendiri.');

        return $incident->load(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Submit a new safety incident inside a database transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, UserAccount $actor): SafetyIncident
    {
        $employee = $actor->employee;
        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException('Hanya pegawai aktif yang terhubung dengan profil pegawai yang dapat melaporkan insiden K3.');
        }

        $departmentId = ! empty($data['department_id']) ? (int) $data['department_id'] : $employee->department_id;
        $incident = DB::transaction(fn () => SafetyIncident::create([
            'reported_by' => $employee->id,
            'department_id' => $departmentId,
            'incident_date' => trim((string) $data['incident_date']),
            'location' => trim((string) $data['location']),
            'severity' => trim((string) $data['severity']),
            'description' => trim((string) $data['description']),
            'status' => 'reported',
        ]));

        return $incident->load(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Update a safety incident (employee edits own reported incident; manager/admin manages K3 mitigation).
     *
     * @param  array<string, mixed>  $data
     */
    public function update(SafetyIncident $incident, array $data, UserAccount $actor): SafetyIncident
    {
        if ($actor->role === 'employee') {
            $this->assertEmployeeRecordOwnership($actor, $incident->reported_by, 'Anda tidak memiliki akses untuk mengubah laporan insiden K3 milik pegawai lain.');
            if (array_key_exists('status', $data)) {
                throw new AccessDeniedHttpException('Pegawai tidak dapat mengubah status investigasi atau penyelesaian insiden K3.');
            }
            if ($incident->status !== 'reported') {
                throw new ConflictHttpException('Laporan insiden K3 yang sedang diinvestigasi atau sudah diselesaikan tidak dapat diubah lagi oleh pelapor.');
            }
        }

        DB::transaction(function () use ($incident, $data, $actor): void {
            $fields = $this->extractDetailFields($data);
            if ($actor->role !== 'employee' && array_key_exists('status', $data)) {
                $fields['status'] = trim((string) $data['status']);
            }
            if ($fields !== []) {
                $incident->update($fields);
            }
        });

        return $incident->fresh(['reporter.position', 'reporter.department', 'department']);
    }

    /**
     * Delete a reported safety incident while protecting investigating/resolved K3 audit trails.
     */
    public function delete(SafetyIncident $incident, UserAccount $actor): void
    {
        $this->assertEmployeeRecordOwnership($actor, $incident->reported_by, 'Anda tidak memiliki akses untuk menghapus laporan insiden K3 milik pegawai lain.');
        if ($incident->status !== 'reported') {
            throw new ConflictHttpException('Laporan insiden K3 yang sedang diinvestigasi atau sudah diselesaikan tidak dapat dihapus untuk menjaga jejak audit K3.');
        }

        DB::transaction(fn () => $incident->delete());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function applyIncidentFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $this->applyEmployeeAndDepartmentSearch($query, (string) $filters['search'], 'reporter', ['location', 'description']);
        }
        if (! empty($filters['department_id'])) {
            $query->where('department_id', (int) $filters['department_id']);
        }
        if (! empty($filters['severity']) && in_array($filters['severity'], ['minor', 'moderate', 'severe'], true)) {
            $query->where('severity', $filters['severity']);
        }
        if (! empty($filters['status']) && in_array($filters['status'], ['reported', 'investigating', 'resolved'], true)) {
            $query->where('status', $filters['status']);
        }
        $this->applyDateRangeFilters($query, $filters, 'incident_date');
    }

    /**
     * @return array<string, mixed>
     */
    private function buildSummary(Builder $summaryBase): array
    {
        $rows = $summaryBase->get(['severity', 'status']);
        $total = $rows->count();
        $resolved = $rows->where('status', 'resolved')->count();
        $severeCount = $rows->where('severity', 'severe')->count();
        $resolutionRate = $total > 0 ? round(($resolved / $total) * 100, 1) : 100.0;
        $penaltyScore = max(0.0, round(100.0 - (50.0 * $severeCount), 1));

        return [
            'total' => $total,
            'reported' => $rows->where('status', 'reported')->count(),
            'investigating' => $rows->where('status', 'investigating')->count(),
            'resolved' => $resolved,
            'minor_count' => $rows->where('severity', 'minor')->count(),
            'moderate_count' => $rows->where('severity', 'moderate')->count(),
            'severe_count' => $severeCount,
            'resolution_rate' => $resolutionRate,
            'severity_penalty_score' => $penaltyScore,
            'safety_score' => round(($penaltyScore + $resolutionRate) / 2, 1),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function extractDetailFields(array $data): array
    {
        $fields = [];
        foreach (['incident_date', 'location', 'severity', 'description'] as $key) {
            if (array_key_exists($key, $data)) {
                $fields[$key] = trim((string) $data[$key]);
            }
        }
        if (array_key_exists('department_id', $data)) {
            $fields['department_id'] = (int) $data['department_id'];
        }

        return $fields;
    }
}
