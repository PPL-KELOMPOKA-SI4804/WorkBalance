<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    protected $table = 'employees';

    protected $fillable = [
        'department_id',
        'position_id',
        'employment_type_id',
        'employee_code',
        'full_name',
        'join_date',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'join_date' => 'date:Y-m-d',
        ];
    }

    public function userAccount(): BelongsTo
    {
        return $this->belongsTo(UserAccount::class, 'user_account_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class, 'position_id');
    }

    public function employmentType(): BelongsTo
    {
        return $this->belongsTo(EmploymentType::class, 'employment_type_id');
    }

    public function managedDepartments(): HasMany
    {
        return $this->hasMany(Department::class, 'manager_id');
    }

    public function createdTasks(): HasMany
    {
        return $this->hasMany(Task::class, 'created_by');
    }

    public function assignedTasks(): HasMany
    {
        return $this->hasMany(TaskAssignment::class, 'assigned_by');
    }

    public function taskAssignments(): HasMany
    {
        return $this->hasMany(TaskAssignment::class, 'employee_id');
    }

    public function workLogs(): HasMany
    {
        return $this->hasMany(WorkLog::class, 'employee_id');
    }

    public function overtimes(): HasMany
    {
        return $this->hasMany(Overtime::class, 'employee_id');
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class, 'employee_id');
    }

    public function compensations(): HasMany
    {
        return $this->hasMany(Compensation::class, 'employee_id');
    }

    public function surveyResponses(): HasMany
    {
        return $this->hasMany(SurveyResponse::class, 'employee_id');
    }

    public function workplaceIssues(): HasMany
    {
        return $this->hasMany(WorkplaceIssue::class, 'reported_by');
    }

    public function safetyIncidents(): HasMany
    {
        return $this->hasMany(SafetyIncident::class, 'reported_by');
    }

    public function trainingParticipations(): HasMany
    {
        return $this->hasMany(TrainingParticipation::class, 'employee_id');
    }

    public function employeeCompetencies(): HasMany
    {
        return $this->hasMany(EmployeeCompetency::class, 'employee_id');
    }

    public function workloadRisks(): HasMany
    {
        return $this->hasMany(WorkloadRisk::class, 'employee_id');
    }

    public function improvementActions(): HasMany
    {
        return $this->hasMany(ImprovementAction::class, 'pic_employee_id');
    }

    public function actionUpdates(): HasMany
    {
        return $this->hasMany(ActionUpdate::class, 'updated_by');
    }
}
