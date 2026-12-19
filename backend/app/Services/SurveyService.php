<?php

namespace App\Services;

use App\Models\Department;
use App\Models\Employee;
use App\Models\SurveyResponse;
use App\Models\UserAccount;
use App\Models\WorkSurvey;
use App\Services\Surveys\SurveyPresenter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class SurveyService
{
    public function __construct(private readonly SurveyPresenter $presenter) {}

    /**
     * Retrieve surveys with strictly aggregated department metrics (NFR-02 privacy).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function list(array $filters, UserAccount $actor): array
    {
        $query = $this->buildSurveyListQuery($filters);
        $surveys = $query->orderByDesc('period_month')->orderByDesc('id')->get();
        $departments = $this->loadDepartmentsWithActiveCount();
        $activeEmployeesCount = Employee::where('status', 'active')->count();
        $myResponses = $this->loadOwnResponsesMap($actor);

        $formattedSurveys = $surveys->map(fn (WorkSurvey $survey) => $this->presenter->formatSurvey($survey, [
            'actor' => $actor,
            'departments' => $departments,
            'active_employees_count' => $activeEmployeesCount,
            'my_responses' => $myResponses,
        ]))->values();

        return [
            'surveys' => $formattedSurveys,
            'summary' => $this->buildListSummary($actor, $activeEmployeesCount),
        ];
    }

    /**
     * Load a single survey with aggregated department breakdown (NFR-02).
     *
     * @return array<string, mixed>
     */
    public function find(WorkSurvey $survey, UserAccount $actor): array
    {
        return $this->presenter->formatSurvey($survey, [
            'actor' => $actor,
            'departments' => $this->loadDepartmentsWithActiveCount(),
            'active_employees_count' => Employee::where('status', 'active')->count(),
            'my_responses' => $this->loadOwnResponsesMap($actor),
        ]);
    }

    /**
     * Create a new work survey period inside a transaction.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function createSurvey(array $data, UserAccount $actor): array
    {
        $title = trim((string) $data['title']);
        $periodMonth = trim((string) $data['period_month']);
        $this->assertUniqueSurvey($title, $periodMonth);

        $survey = DB::transaction(function () use ($data, $title, $periodMonth): WorkSurvey {
            $description = isset($data['description']) ? trim((string) $data['description']) : null;

            return WorkSurvey::create([
                'title' => $title,
                'period_month' => $periodMonth,
                'description' => $description === '' ? null : $description,
                'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
            ]);
        });

        return $this->find($survey, $actor);
    }

    /**
     * Update an existing work survey questionnaire inside a transaction.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function updateSurvey(WorkSurvey $survey, array $data, UserAccount $actor): array
    {
        $targetTitle = array_key_exists('title', $data) ? trim((string) $data['title']) : $survey->title;
        $targetPeriod = array_key_exists('period_month', $data) ? trim((string) $data['period_month']) : $survey->period_month;
        $this->assertUniqueSurvey($targetTitle, $targetPeriod, $survey->id);

        DB::transaction(function () use ($survey, $data): void {
            $fields = $this->collectSurveyUpdateFields($data);
            if ($fields !== []) {
                $survey->update($fields);
            }
        });

        return $this->find($survey->fresh(), $actor);
    }

    /**
     * Delete a work survey unless responses already exist.
     */
    public function deleteSurvey(WorkSurvey $survey): void
    {
        if ($survey->responses()->exists()) {
            throw new ConflictHttpException('Survei tidak dapat dihapus karena sudah memiliki respons dari pegawai.');
        }

        DB::transaction(fn () => $survey->delete());
    }

    /**
     * Submit an employee response for an active survey.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function submitResponse(WorkSurvey $survey, array $data, UserAccount $actor): array
    {
        $employee = $this->guardActiveResponder($survey, $actor, false);

        if (SurveyResponse::where('work_survey_id', $survey->id)->where('employee_id', $employee->id)->exists()) {
            throw new ConflictHttpException('Anda sudah mengirimkan respons untuk survei ini.');
        }

        $response = DB::transaction(fn () => SurveyResponse::create(
            ['work_survey_id' => $survey->id, 'employee_id' => $employee->id] + $this->buildResponseAttributes($data)
        ));

        return $this->presenter->formatOwnResponse($response);
    }

    /**
     * Update an employee's own survey response while the survey remains active.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function updateResponse(WorkSurvey $survey, array $data, UserAccount $actor): array
    {
        $employee = $this->guardActiveResponder($survey, $actor, true);

        $response = SurveyResponse::where('work_survey_id', $survey->id)
            ->where('employee_id', $employee->id)
            ->firstOrFail();

        DB::transaction(fn () => $response->update($this->buildResponseAttributes($data)));

        return $this->presenter->formatOwnResponse($response->refresh());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function buildSurveyListQuery(array $filters): Builder
    {
        $query = WorkSurvey::query()->withCount('responses');

        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('period_month', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['period_month'])) {
            $query->where('period_month', trim((string) $filters['period_month']));
        }

        if (isset($filters['is_active']) && $filters['is_active'] !== '') {
            $val = strtolower((string) $filters['is_active']);
            if (in_array($val, ['1', 'true', 'active'], true)) {
                $query->where('is_active', true);
            } elseif (in_array($val, ['0', 'false', 'inactive'], true)) {
                $query->where('is_active', false);
            }
        }

        return $query;
    }

    /**
     * @return Collection<int, Department>
     */
    private function loadDepartmentsWithActiveCount()
    {
        return Department::query()
            ->withCount(['employees as active_employees_count' => fn ($q) => $q->where('status', 'active')])
            ->orderBy('name')
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    private function buildListSummary(UserAccount $actor, int $activeEmployeesCount): array
    {
        $totalSurveys = WorkSurvey::count();
        $overallStats = SurveyResponse::query()
            ->selectRaw('COUNT(*) as total_responses, AVG(work_life_balance_score) as avg_wlb, AVG(workload_perception_score) as avg_workload')
            ->first();

        $totalResponses = (int) ($overallStats->total_responses ?? 0);
        $avgWlb = $totalResponses > 0 ? round((float) $overallStats->avg_wlb, 2) : null;

        $summary = [
            'total_surveys' => $totalSurveys,
            'active_surveys_count' => WorkSurvey::where('is_active', true)->count(),
            'total_responses' => $totalResponses,
            'overall_avg_wlb' => $avgWlb,
            'overall_avg_workload_perception' => $totalResponses > 0 ? round((float) $overallStats->avg_workload, 2) : null,
            'overall_wlb_dimension_score' => $avgWlb !== null ? round((($avgWlb - 1) / 4) * 100, 2) : null,
            'overall_participation_rate' => ($totalSurveys > 0 && $activeEmployeesCount > 0)
                ? round(($totalResponses / ($totalSurveys * $activeEmployeesCount)) * 100, 1)
                : 0.0,
        ];

        if ($actor->role === 'employee') {
            $employeeId = $actor->employee?->id ?? 0;
            $submittedIds = SurveyResponse::where('employee_id', $employeeId)->pluck('work_survey_id')->all();
            $myAvgWlbRaw = SurveyResponse::where('employee_id', $employeeId)->avg('work_life_balance_score');

            $summary['my_submitted_count'] = count($submittedIds);
            $summary['my_pending_count'] = WorkSurvey::where('is_active', true)
                ->when($submittedIds !== [], fn ($q) => $q->whereNotIn('id', $submittedIds))
                ->count();
            $summary['my_avg_wlb'] = $myAvgWlbRaw !== null ? round((float) $myAvgWlbRaw, 2) : null;
        }

        return $summary;
    }

    /**
     * Load only the authenticated employee's own survey responses keyed by survey ID.
     *
     * @return array<int, array<string, mixed>>
     */
    private function loadOwnResponsesMap(UserAccount $actor): array
    {
        if ($actor->role !== 'employee' || ! $actor->employee) {
            return [];
        }

        return SurveyResponse::where('employee_id', $actor->employee->id)
            ->get()
            ->mapWithKeys(fn (SurveyResponse $resp) => [$resp->work_survey_id => $this->presenter->formatOwnResponse($resp)])
            ->all();
    }

    private function assertUniqueSurvey(string $title, string $periodMonth, ?int $ignoreId = null): void
    {
        $exists = WorkSurvey::where('title', $title)
            ->where('period_month', $periodMonth)
            ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw new ConflictHttpException('Survei dengan judul yang sama sudah terdaftar pada periode ini.');
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function collectSurveyUpdateFields(array $data): array
    {
        $fields = [];
        foreach (['title', 'period_month'] as $textField) {
            if (array_key_exists($textField, $data)) {
                $fields[$textField] = trim((string) $data[$textField]);
            }
        }
        if (array_key_exists('description', $data)) {
            $desc = $data['description'] !== null ? trim((string) $data['description']) : null;
            $fields['description'] = $desc === '' ? null : $desc;
        }
        if (array_key_exists('is_active', $data)) {
            $fields['is_active'] = (bool) $data['is_active'];
        }

        return $fields;
    }

    private function guardActiveResponder(WorkSurvey $survey, UserAccount $actor, bool $isUpdate): Employee
    {
        $employee = $actor->employee;
        if (! $employee || $employee->status !== 'active') {
            throw new ConflictHttpException($isUpdate
                ? 'Hanya pegawai aktif yang dapat memperbarui respons survei.'
                : 'Hanya pegawai aktif yang terhubung dengan profil pegawai yang dapat mengisi survei.');
        }

        if (! $survey->is_active) {
            throw new ConflictHttpException($isUpdate
                ? 'Periode pengisian survei ini sudah ditutup sehingga respons tidak dapat diubah.'
                : 'Periode pengisian survei ini sudah ditutup.');
        }

        return $employee;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function buildResponseAttributes(array $data): array
    {
        $comments = array_key_exists('comments', $data) && $data['comments'] !== null
            ? trim((string) $data['comments'])
            : null;

        return [
            'work_life_balance_score' => (int) $data['work_life_balance_score'],
            'workload_perception_score' => (int) $data['workload_perception_score'],
            'comments' => $comments === '' ? null : $comments,
            'submitted_at' => now(),
        ];
    }
}
