<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreEmployeeCompetencyRequest;
use App\Http\Requests\Api\V1\UpdateEmployeeCompetencyRequest;
use App\Models\EmployeeCompetency;
use App\Services\EmployeeCompetencyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmployeeCompetencyController extends Controller
{
    public function __construct(private readonly EmployeeCompetencyService $employeeCompetencyService) {}

    public function index(Request $request): JsonResponse
    {
        $data = $this->employeeCompetencyService->list(
            $request->only([
                'search',
                'employee_id',
                'department_id',
                'competency_id',
                'category',
                'gap_status',
            ]),
            $request->user()
        );

        return $this->successResponse($data, 'Daftar kesenjangan kompetensi pegawai berhasil diambil.');
    }

    public function store(StoreEmployeeCompetencyRequest $request): JsonResponse
    {
        $record = $this->employeeCompetencyService->create($request->validated(), $request->user());

        return $this->successResponse($record, 'Penilaian kompetensi pegawai berhasil disimpan.', 201);
    }

    public function show(Request $request, EmployeeCompetency $employeeCompetency): JsonResponse
    {
        $detail = $this->employeeCompetencyService->find($employeeCompetency, $request->user());

        return $this->successResponse($detail, 'Detail kompetensi pegawai berhasil diambil.');
    }

    public function update(
        UpdateEmployeeCompetencyRequest $request,
        EmployeeCompetency $employeeCompetency
    ): JsonResponse {
        $updated = $this->employeeCompetencyService->update(
            $employeeCompetency,
            $request->validated(),
            $request->user()
        );

        return $this->successResponse($updated, 'Penilaian kompetensi pegawai berhasil diperbarui.');
    }

    public function destroy(Request $request, EmployeeCompetency $employeeCompetency): JsonResponse
    {
        $this->employeeCompetencyService->delete($employeeCompetency, $request->user());

        return $this->successResponse(null, 'Catatan kompetensi pegawai berhasil dihapus.');
    }
}
