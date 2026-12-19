<?php

namespace App\Services\Workload;

use App\Models\Employee;
use Illuminate\Support\Collection;

readonly class EmployeeWorkloadSnapshot
{
    /**
     * @param  Collection<int, \App\Models\WorkLog>  $weekLogs
     * @param  Collection<int, \App\Models\Overtime>  $approvedOvertimes
     * @param  Collection<int, \App\Models\LeaveRequest>  $approvedLeaves
     * @param  Collection<int, \App\Models\TaskAssignment>  $activeAssignments
     */
    public function __construct(
        public Employee $employee,
        public Collection $weekLogs,
        public Collection $approvedOvertimes,
        public Collection $approvedLeaves,
        public Collection $activeAssignments,
    ) {}
}
