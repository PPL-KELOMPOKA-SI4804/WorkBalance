<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add foreign-key and period filter indexes for PostgreSQL performance.
     * PostgreSQL does not automatically create indexes on foreign key columns.
     */
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->index('department_id', 'idx_employees_department_id');
            $table->index('position_id', 'idx_employees_position_id');
            $table->index('employment_type_id', 'idx_employees_employment_type_id');
            $table->index('status', 'idx_employees_status');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->index(['department_id', 'status'], 'idx_tasks_dept_status');
            $table->index('due_date', 'idx_tasks_due_date');
        });

        Schema::table('task_assignments', function (Blueprint $table) {
            $table->index(['employee_id', 'status'], 'idx_task_assignments_emp_status');
            $table->index('task_id', 'idx_task_assignments_task_id');
        });

        Schema::table('work_logs', function (Blueprint $table) {
            $table->index(['employee_id', 'work_date'], 'idx_work_logs_emp_date');
            $table->index('task_assignment_id', 'idx_work_logs_assignment_id');
        });

        Schema::table('survey_responses', function (Blueprint $table) {
            $table->index(['work_survey_id', 'employee_id'], 'idx_survey_responses_survey_emp');
        });

        Schema::table('workplace_issues', function (Blueprint $table) {
            $table->index(['department_id', 'status'], 'idx_workplace_issues_dept_status');
            $table->index('reported_by', 'idx_workplace_issues_reported_by');
        });

        Schema::table('safety_incidents', function (Blueprint $table) {
            $table->index(['department_id', 'incident_date'], 'idx_safety_incidents_dept_date');
            $table->index('status', 'idx_safety_incidents_status');
        });

        Schema::table('training_participations', function (Blueprint $table) {
            $table->index(['employee_id', 'status'], 'idx_training_part_emp_status');
            $table->index('training_id', 'idx_training_part_training_id');
        });

        Schema::table('employee_competencies', function (Blueprint $table) {
            $table->index(['employee_id', 'competency_id'], 'idx_emp_comp_emp_comp');
        });

        Schema::table('workload_risks', function (Blueprint $table) {
            $table->index(['employee_id', 'period_month'], 'idx_workload_risks_emp_month');
            $table->index('period_week', 'idx_workload_risks_period_week');
        });

        Schema::table('decent_work_scores', function (Blueprint $table) {
            $table->index(['department_id', 'period_month'], 'idx_dws_dept_month');
        });

        Schema::table('improvement_actions', function (Blueprint $table) {
            $table->index(['department_id', 'status'], 'idx_improvement_actions_dept_status');
            $table->index('pic_employee_id', 'idx_improvement_actions_pic_emp');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('improvement_actions', function (Blueprint $table) {
            $table->dropIndex('idx_improvement_actions_pic_emp');
            $table->dropIndex('idx_improvement_actions_dept_status');
        });

        Schema::table('decent_work_scores', function (Blueprint $table) {
            $table->dropIndex('idx_dws_dept_month');
        });

        Schema::table('workload_risks', function (Blueprint $table) {
            $table->dropIndex('idx_workload_risks_period_week');
            $table->dropIndex('idx_workload_risks_emp_month');
        });

        Schema::table('employee_competencies', function (Blueprint $table) {
            $table->dropIndex('idx_emp_comp_emp_comp');
        });

        Schema::table('training_participations', function (Blueprint $table) {
            $table->dropIndex('idx_training_part_training_id');
            $table->dropIndex('idx_training_part_emp_status');
        });

        Schema::table('safety_incidents', function (Blueprint $table) {
            $table->dropIndex('idx_safety_incidents_status');
            $table->dropIndex('idx_safety_incidents_dept_date');
        });

        Schema::table('workplace_issues', function (Blueprint $table) {
            $table->dropIndex('idx_workplace_issues_reported_by');
            $table->dropIndex('idx_workplace_issues_dept_status');
        });

        Schema::table('survey_responses', function (Blueprint $table) {
            $table->dropIndex('idx_survey_responses_survey_emp');
        });

        Schema::table('work_logs', function (Blueprint $table) {
            $table->dropIndex('idx_work_logs_assignment_id');
            $table->dropIndex('idx_work_logs_emp_date');
        });

        Schema::table('task_assignments', function (Blueprint $table) {
            $table->dropIndex('idx_task_assignments_task_id');
            $table->dropIndex('idx_task_assignments_emp_status');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex('idx_tasks_due_date');
            $table->dropIndex('idx_tasks_dept_status');
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->dropIndex('idx_employees_status');
            $table->dropIndex('idx_employees_employment_type_id');
            $table->dropIndex('idx_employees_position_id');
            $table->dropIndex('idx_employees_department_id');
        });
    }
};
