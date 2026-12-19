<?php

namespace App\Services\Surveys;

use App\Models\Department;
use App\Models\SurveyResponse;
use App\Models\UserAccount;
use App\Models\WorkSurvey;
use Illuminate\Support\Collection;

class SurveyPresenter
{
    /**
     * Format survey with strictly aggregated department metrics (NFR-02 zero individual leakage).
     *
     * @param  array{actor: UserAccount, departments: Collection<int, Department>, active_employees_count: int, my_responses: array<int, array<string, mixed>>}  $context
     * @return array<string, mixed>
     */
    public function formatSurvey(WorkSurvey $survey, array $context): array
    {
        $overall = SurveyResponse::query()
            ->where('work_survey_id', $survey->id)
            ->selectRaw('COUNT(*) as total_count, AVG(work_life_balance_score) as avg_wlb, AVG(workload_perception_score) as avg_workload')
            ->first();

        $responsesCount = (int) ($overall->total_count ?? 0);
        $avgWlb = $responsesCount > 0 ? round((float) $overall->avg_wlb, 2) : null;
        $avgWorkload = $responsesCount > 0 ? round((float) $overall->avg_workload, 2) : null;
        $activeEmployeesCount = (int) $context['active_employees_count'];

        $payload = [
            'id' => $survey->id,
            'title' => $survey->title,
            'period_month' => $survey->period_month,
            'description' => $survey->description,
            'is_active' => (bool) $survey->is_active,
            'responses_count' => $responsesCount,
            'avg_wlb_score' => $avgWlb,
            'avg_workload_perception_score' => $avgWorkload,
            'converted_wlb_dimension_score' => $avgWlb !== null ? round((($avgWlb - 1) / 4) * 100, 2) : null,
            'participation_rate' => $activeEmployeesCount > 0 ? round(($responsesCount / $activeEmployeesCount) * 100, 1) : 0.0,
            'department_aggregates' => $this->formatDepartmentAggregates($survey->id, $context['departments']),
            'created_at' => $survey->created_at?->toIso8601String(),
            'updated_at' => $survey->updated_at?->toIso8601String(),
        ];

        if ($context['actor']->role === 'employee') {
            $payload['my_response'] = $context['my_responses'][$survey->id] ?? null;
        }

        return $payload;
    }

    /**
     * Format an employee's own submitted response payload.
     *
     * @return array<string, mixed>
     */
    public function formatOwnResponse(SurveyResponse $response): array
    {
        return [
            'id' => $response->id,
            'work_survey_id' => $response->work_survey_id,
            'work_life_balance_score' => $response->work_life_balance_score,
            'workload_perception_score' => $response->workload_perception_score,
            'comments' => $response->comments,
            'submitted_at' => $response->submitted_at?->toIso8601String(),
        ];
    }

    /**
     * @param  Collection<int, Department>  $departments
     * @return array<int, array<string, mixed>>
     */
    private function formatDepartmentAggregates(int $surveyId, Collection $departments): array
    {
        $deptStats = SurveyResponse::query()
            ->join('employees', 'survey_responses.employee_id', '=', 'employees.id')
            ->where('survey_responses.work_survey_id', $surveyId)
            ->groupBy('employees.department_id')
            ->selectRaw('employees.department_id, COUNT(*) as respondents_count, AVG(survey_responses.work_life_balance_score) as avg_wlb, AVG(survey_responses.workload_perception_score) as avg_workload')
            ->get()
            ->keyBy('department_id');

        return $departments->map(function (Department $dept) use ($deptStats): array {
            $stat = $deptStats->get($dept->id);
            $respondents = (int) ($stat->respondents_count ?? 0);
            $activeCount = (int) ($dept->active_employees_count ?? 0);
            $avgWlb = $respondents > 0 ? round((float) $stat->avg_wlb, 2) : null;

            return [
                'department_id' => $dept->id,
                'department_code' => $dept->code,
                'department_name' => $dept->name,
                'active_employees_count' => $activeCount,
                'respondents_count' => $respondents,
                'participation_rate' => $activeCount > 0 ? round(($respondents / $activeCount) * 100, 1) : 0.0,
                'avg_wlb_score' => $avgWlb,
                'avg_workload_perception_score' => $respondents > 0 ? round((float) $stat->avg_workload, 2) : null,
                'converted_wlb_dimension_score' => $avgWlb !== null ? round((($avgWlb - 1) / 4) * 100, 2) : null,
            ];
        })->values()->all();
    }
}
