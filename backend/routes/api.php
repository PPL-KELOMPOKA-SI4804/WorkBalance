<?php

use App\Http\Controllers\Api\V1\AnalyticsTrendController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CompetencyController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\EmployeeCompetencyController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\EmploymentTypeController;
use App\Http\Controllers\Api\V1\ImprovementActionController;
use App\Http\Controllers\Api\V1\ManagerDashboardController;
use App\Http\Controllers\Api\V1\PositionController;
use App\Http\Controllers\Api\V1\RecommendationController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SafetyIncidentController;
use App\Http\Controllers\Api\V1\SurveyController;
use App\Http\Controllers\Api\V1\TaskAssignmentController;
use App\Http\Controllers\Api\V1\TaskController;
use App\Http\Controllers\Api\V1\TrainingController;
use App\Http\Controllers\Api\V1\TrainingParticipationController;
use App\Http\Controllers\Api\V1\WorkloadRiskController;
use App\Http\Controllers\Api\V1\WorkLogController;
use App\Http\Controllers\Api\V1\WorkplaceIssueController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public Auth routes (JWT HS256)
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/refresh', [AuthController::class, 'refresh']);

    // Protected routes (Strict JWT Guard)
    Route::middleware('auth:jwt')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::delete('/auth/logout', [AuthController::class, 'logout']);

        // Read access for Admin & Manager
        Route::middleware('role:admin,manager')->group(function () {
            Route::get('/employees', [EmployeeController::class, 'index']);
            Route::get('/employees/{employee}', [EmployeeController::class, 'show']);
            Route::get('/employment-types', [EmploymentTypeController::class, 'index']);
            Route::get('/employment-types/{employmentType}', [EmploymentTypeController::class, 'show']);
            Route::get('/departments', [DepartmentController::class, 'index']);
            Route::get('/departments/{department}', [DepartmentController::class, 'show']);
            Route::get('/positions', [PositionController::class, 'index']);
            Route::get('/positions/{position}', [PositionController::class, 'show']);
        });

        // Write access strictly for Admin (PBI-01: FR-02 & FR-05, PBI-02: FR-03, PBI-12: FR-04)
        Route::middleware('role:admin')->group(function () {
            Route::post('/employees', [EmployeeController::class, 'store']);
            Route::put('/employees/{employee}', [EmployeeController::class, 'update']);
            Route::delete('/employees/{employee}', [EmployeeController::class, 'destroy']);

            Route::post('/employment-types', [EmploymentTypeController::class, 'store']);
            Route::put('/employment-types/{employmentType}', [EmploymentTypeController::class, 'update']);
            Route::delete('/employment-types/{employmentType}', [EmploymentTypeController::class, 'destroy']);

            Route::post('/departments', [DepartmentController::class, 'store']);
            Route::put('/departments/{department}', [DepartmentController::class, 'update']);
            Route::delete('/departments/{department}', [DepartmentController::class, 'destroy']);

            Route::post('/positions', [PositionController::class, 'store']);
            Route::put('/positions/{position}', [PositionController::class, 'update']);
            Route::delete('/positions/{position}', [PositionController::class, 'destroy']);
        });

        // Read access for Admin, Manager, & Employee (PBI-03: FR-06, PBI-04: FR-07, PBI-06: FR-15)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/tasks', [TaskController::class, 'index']);
            Route::get('/tasks/{task}', [TaskController::class, 'show']);

            Route::get('/task-assignments', [TaskAssignmentController::class, 'index']);
            Route::get('/task-assignments/{taskAssignment}', [TaskAssignmentController::class, 'show']);

            Route::get('/training-participations', [TrainingParticipationController::class, 'index']);
            Route::get('/training-participations/{trainingParticipation}', [TrainingParticipationController::class, 'show']);
        });

        // Write access for Admin & Manager (PBI-03: FR-06, PBI-04: FR-07, PBI-05 & PBI-06: FR-15)
        Route::middleware('role:admin,manager')->group(function () {
            Route::post('/tasks', [TaskController::class, 'store']);
            Route::put('/tasks/{task}', [TaskController::class, 'update']);
            Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);

            Route::post('/task-assignments', [TaskAssignmentController::class, 'store']);
            Route::put('/task-assignments/{taskAssignment}', [TaskAssignmentController::class, 'update']);
            Route::delete('/task-assignments/{taskAssignment}', [TaskAssignmentController::class, 'destroy']);

            Route::get('/trainings', [TrainingController::class, 'index']);
            Route::get('/trainings/{training}', [TrainingController::class, 'show']);
            Route::post('/trainings', [TrainingController::class, 'store']);
            Route::put('/trainings/{training}', [TrainingController::class, 'update']);
            Route::delete('/trainings/{training}', [TrainingController::class, 'destroy']);

            Route::post('/training-participations', [TrainingParticipationController::class, 'store']);
            Route::put('/training-participations/{trainingParticipation}', [TrainingParticipationController::class, 'update']);
            Route::delete('/training-participations/{trainingParticipation}', [TrainingParticipationController::class, 'destroy']);
        });

        // Work Surveys & NFR-02 Department Aggregation Privacy (PBI-07: FR-12)
        Route::middleware('survey.privacy')->group(function () {
            Route::middleware('role:admin,manager,employee')->group(function () {
                Route::get('/surveys', [SurveyController::class, 'index']);
                Route::get('/surveys/{survey}', [SurveyController::class, 'show']);
                Route::post('/surveys/{survey}/responses', [SurveyController::class, 'submitResponse']);
                Route::put('/surveys/{survey}/responses', [SurveyController::class, 'updateResponse']);
            });

            Route::middleware('role:admin,manager')->group(function () {
                Route::post('/surveys', [SurveyController::class, 'store']);
                Route::put('/surveys/{survey}', [SurveyController::class, 'update']);
                Route::delete('/surveys/{survey}', [SurveyController::class, 'destroy']);
            });
        });

        // Workplace Issues Reporting & Resolution (PBI-08: FR-13)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/workplace-issues', [WorkplaceIssueController::class, 'index']);
            Route::post('/workplace-issues', [WorkplaceIssueController::class, 'store']);
            Route::get('/workplace-issues/{workplaceIssue}', [WorkplaceIssueController::class, 'show']);
            Route::put('/workplace-issues/{workplaceIssue}', [WorkplaceIssueController::class, 'update']);
            Route::delete('/workplace-issues/{workplaceIssue}', [WorkplaceIssueController::class, 'destroy']);
        });

        // Daily Work Logs & Estimation vs Realization (PBI-09: FR-08)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/work-logs', [WorkLogController::class, 'index']);
            Route::get('/work-logs/{workLog}', [WorkLogController::class, 'show']);
        });

        Route::middleware('role:admin,employee')->group(function () {
            Route::post('/work-logs', [WorkLogController::class, 'store']);
            Route::put('/work-logs/{workLog}', [WorkLogController::class, 'update']);
            Route::delete('/work-logs/{workLog}', [WorkLogController::class, 'destroy']);
        });

        // Manager Team Condition, Workload & Issues Dashboard Summary (PBI-10: FR-19)
        Route::middleware(['survey.privacy', 'role:admin,manager'])->group(function () {
            Route::get('/dashboard/manager', [ManagerDashboardController::class, 'index']);
        });

        // Workload Risk Analysis & Recalculation (PBI-11: FR-17)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/analytics/workload-risk', [WorkloadRiskController::class, 'index']);
            Route::get('/analytics/workload-risk/{workloadRisk}', [WorkloadRiskController::class, 'show']);
        });

        Route::middleware('role:admin,manager')->group(function () {
            Route::post('/analytics/workload-risk', [WorkloadRiskController::class, 'calculate']);
        });

        // Competency Catalog & Employee Competency Gap Assessment (PBI-13: FR-16)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/competencies', [CompetencyController::class, 'index']);
            Route::get('/competencies/{competency}', [CompetencyController::class, 'show']);

            Route::get('/employee-competencies', [EmployeeCompetencyController::class, 'index']);
            Route::post('/employee-competencies', [EmployeeCompetencyController::class, 'store']);
            Route::get('/employee-competencies/{employeeCompetency}', [EmployeeCompetencyController::class, 'show']);
            Route::put('/employee-competencies/{employeeCompetency}', [EmployeeCompetencyController::class, 'update']);
            Route::delete('/employee-competencies/{employeeCompetency}', [EmployeeCompetencyController::class, 'destroy']);
        });

        Route::middleware('role:admin,manager')->group(function () {
            Route::post('/competencies', [CompetencyController::class, 'store']);
            Route::put('/competencies/{competency}', [CompetencyController::class, 'update']);
            Route::delete('/competencies/{competency}', [CompetencyController::class, 'destroy']);
        });

        // Safety Incidents Reporting & K3 Mitigation (PBI-14: FR-14)
        Route::middleware('role:admin,manager,employee')->group(function () {
            Route::get('/safety-incidents', [SafetyIncidentController::class, 'index']);
            Route::post('/safety-incidents', [SafetyIncidentController::class, 'store']);
            Route::get('/safety-incidents/{safetyIncident}', [SafetyIncidentController::class, 'show']);
            Route::put('/safety-incidents/{safetyIncident}', [SafetyIncidentController::class, 'update']);
            Route::delete('/safety-incidents/{safetyIncident}', [SafetyIncidentController::class, 'destroy']);
        });

        // Multi-Period Workload Risk & Decent Work Trends (PBI-15: FR-19)
        Route::middleware(['survey.privacy', 'role:admin,manager'])->group(function () {
            Route::get('/analytics/trends', [AnalyticsTrendController::class, 'index']);
        });

        // Periodic Work Condition Reports & Export (PBI-16: FR-22)
        Route::middleware(['survey.privacy', 'role:admin,manager'])->group(function () {
            Route::get('/reports/work-condition', [ReportController::class, 'index']);
            Route::post('/reports/work-condition', [ReportController::class, 'generate']);
        });

        // Rule-Based Recommendations & Improvement Action Audit Monitoring (PBI-18: FR-20 & FR-21)
        Route::middleware(['survey.privacy', 'role:admin,manager'])->group(function () {
            Route::get('/recommendations', [RecommendationController::class, 'index']);
            Route::post('/recommendations', [RecommendationController::class, 'generate']);
        });

        Route::middleware('role:admin,manager')->group(function () {
            Route::get('/improvement-actions', [ImprovementActionController::class, 'index']);
            Route::post('/improvement-actions', [ImprovementActionController::class, 'store']);
            Route::get('/improvement-actions/{improvementAction}', [ImprovementActionController::class, 'show']);
            Route::put('/improvement-actions/{improvementAction}', [ImprovementActionController::class, 'update']);
            Route::delete('/improvement-actions/{improvementAction}', [ImprovementActionController::class, 'destroy']);
        });
    });
});
