<?php

namespace App\Services;

use App\Models\Department;
use App\Models\SafetyIncident;
use App\Models\UserAccount;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class SafetyIncidentService
{
    /**
     * Retrieve filtered safety incidents and K3 Dimension 4 summary metrics scoped by actor role.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = SafetyIncident::query()
            ->with(['reporter.position', 'reporter.department', 'department']);

        $summaryBase = SafetyIncident::query();

        if ($actor->role === 'employee') {
            $employeeId = $actor->employee?->id ?? 0;
            $query->where('reported_by', $employeeId);
            $summaryBase->where('reported_by', $employeeId);
        } elseif (! empty($filters['reported_by'])) {
            $query->where('reported_by', (int) $filters['reported_by']);
        }

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->where('location', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhereHas('department', function ($dq) use ($search) {
                        $dq->where('name', 'like', "%{$search}%")
                            ->orWhere('code', 'like', "%{$search}%");
                    })
                    ->orWhereHas('reporter', function ($rq) use ($search) {
                        $rq->where('full_name', 'like', "%{$search}%")
                            ->orWhere('employee_code', 'like', "%{$search}%");
                    });
            });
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

        if (! empty($filters['date_from'])) {
            $query->whereDate('incident_date', '>=', trim((string) $filters['date_from']));
        }

        if (! empty($filters['date_to'])) {
            $query->whereDate('incident_date', '<=', trim((string) $filters['date_to']));
        }

        $incidents = $query
            ->orderByRaw("CASE status WHEN 'reported' THEN 1 WHEN 'investigating' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE severity WHEN 'severe' THEN 1 WHEN 'moderate' THEN 2 ELSE 3 END")
            ->orderByDesc('incident_date')
            ->orderByDesc('id')
            ->get();

        $departments = Department::query()
            ->select(['id', 'code', 'name'])
            ->orderBy('name')
            ->get();

        $summaryRows = $summaryBase->get(['severity', 'status']);
        $total = $summaryRows->count();
        $reported = $summaryRows->where('status', 'reported')->count();
        $investigating = $summaryRows->where('status', 'investigating')->count();
        $resolved = $summaryRows->where('status', 'resolved')->count();

        $minorCount = $summaryRows->where('severity', 'minor')->count();
        $moderateCount = $summaryRows->where('severity', 'moderate')->count();
        $severeCount = $summaryRows->where('severity', 'severe')->count();

        $resolutionRate = $total > 0 ? round(($resolved / $total) * 100, 1) : 100.0;
        $severityPenaltyScore = max(0.0, round(100.0 - (50.0 * $severeCount), 1));
        $safetyScore = round(($severityPenaltyScore + $resolutionRate) / 2, 1);

        return [
            'incidents' => $incidents,
            'departments' => $departments,
            'summary' => [
                'total' => $total,
                'reported' => $reported,
                'investigating' => $investigating,
                'resolved' => $resolved,
                'minor_count' => $minorCount,
                'moderate_count' => $moderateCount,
                'severe_count' => $severeCount,
                'resolution_rate' => $resolutionRate,
                'severity_penalty_score' => $severityPenaltyScore,
                'safety_score' => $safetyScore,
            ],
        ];
    }

    /**
     * Find a single safety incident with ownership enforcement for employees.
     */
    public function find(SafetyIncident $incident, UserAccount $actor): SafetyIncident
    {
        if ($actor->role === 'employee' && $incident->reported_by !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException('Anda hanya dapat mengakses laporan insiden K3 milik Anda sendiri.');
        }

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

        $departmentId = ! empty($data['department_id'])
            ? (int) $data['department_id']
            : $employee->department_id;

        $incident = DB::transaction(function () use ($data, $employee, $departmentId) {
            return SafetyIncident::create([
                'reported_by' => $employee->id,
                'department_id' => $departmentId,
                'incident_date' => trim((string) $data['incident_date']),
                'location' => trim((string) $data['location']),
                'severity' => trim((string) $data['severity']),
                'description' => trim((string) $data['description']),
                'status' => 'reported',
            ]);
        });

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
            if ($incident->reported_by !== ($actor->employee?->id ?? 0)) {
                throw new AccessDeniedHttpException('Anda tidak memiliki akses untuk mengubah laporan insiden K3 milik pegawai lain.');
            }

            if (array_key_exists('status', $data)) {
                throw new AccessDeniedHttpException('Pegawai tidak dapat mengubah status investigasi atau penyelesaian insiden K3.');
            }

            if ($incident->status !== 'reported') {
                throw new ConflictHttpException('Laporan insiden K3 yang sedang diinvestigasi atau sudah diselesaikan tidak dapat diubah lagi oleh pelapor.');
            }

            DB::transaction(function () use ($incident, $data) {
                $fields = $this->extractDetailFields($data);

                if ($fields !== []) {
                    $incident->update($fields);
                }
            });

            return $incident->fresh(['reporter.position', 'reporter.department', 'department']);
        }

        DB::transaction(function () use ($incident, $data) {
            $fields = $this->extractDetailFields($data);

            if (array_key_exists('status', $data)) {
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
        if ($actor->role === 'employee' && $incident->reported_by !== ($actor->employee?->id ?? 0)) {
            throw new AccessDeniedHttpException('Anda tidak memiliki akses untuk menghapus laporan insiden K3 milik pegawai lain.');
        }

        if ($incident->status !== 'reported') {
            throw new ConflictHttpException('Laporan insiden K3 yang sedang diinvestigasi atau sudah diselesaikan tidak dapat dihapus untuk menjaga jejak audit K3.');
        }

        DB::transaction(function () use ($incident) {
            $incident->delete();
        });
    }

    /**
     * Normalize editable detail fields from validated payload.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function extractDetailFields(array $data): array
    {
        $fields = [];

        if (array_key_exists('incident_date', $data)) {
            $fields['incident_date'] = trim((string) $data['incident_date']);
        }

        if (array_key_exists('location', $data)) {
            $fields['location'] = trim((string) $data['location']);
        }

        if (array_key_exists('severity', $data)) {
            $fields['severity'] = trim((string) $data['severity']);
        }

        if (array_key_exists('description', $data)) {
            $fields['description'] = trim((string) $data['description']);
        }

        if (array_key_exists('department_id', $data)) {
            $fields['department_id'] = (int) $data['department_id'];
        }

        return $fields;
    }
}
