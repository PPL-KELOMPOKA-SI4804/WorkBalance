<?php

namespace App\Services\Workload;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\TaskAssignment;
use App\Models\WorkLog;
use Illuminate\Support\Collection;

readonly class EmployeeWorkloadSnapshot
{
    /**
     * @param  Collection<int, WorkLog>  $weekLogs
     * @param  Collection<int, Overtime>  $approvedOvertimes
     * @param  Collection<int, LeaveRequest>  $approvedLeaves
     * @param  Collection<int, TaskAssignment>  $activeAssignments
     */
    public function __construct(
        public Employee $employee,
        public Collection $weekLogs,
        public Collection $approvedOvertimes,
        public Collection $approvedLeaves,
        public Collection $activeAssignments,
    ) {}
}
