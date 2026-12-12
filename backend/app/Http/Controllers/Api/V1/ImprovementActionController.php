<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreImprovementActionRequest;
use App\Http\Requests\Api\V1\UpdateImprovementActionRequest;
use App\Models\ImprovementAction;
use App\Services\ImprovementActionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ImprovementActionController extends Controller
{
    public function __construct(private readonly ImprovementActionService $improvementActionService) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'status' => ['sometimes', 'nullable', 'string', 'in:planned,in_progress,completed,cancelled'],
            'pic_employee_id' => ['sometimes', 'nullable', 'integer', 'exists:employees,id'],
            'overdue' => ['sometimes', 'nullable'],
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
        ], [
            'department_id.integer' => 'Departemen yang dipilih tidak valid.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
            'status.in' => 'Status harus planned, in_progress, completed, atau cancelled.',
            'pic_employee_id.integer' => 'Pegawai PIC tidak valid.',
            'pic_employee_id.exists' => 'Pegawai PIC tidak ditemukan.',
        ]);

        $data = $this->improvementActionService->list($validated, $request->user());

        return $this->successResponse($data, 'Daftar rencana tindak lanjut perbaikan berhasil diambil.');
    }

    public function store(StoreImprovementActionRequest $request): JsonResponse
    {
        $data = $this->improvementActionService->create($request->validated(), $request->user());

        return $this->successResponse($data, 'Rencana tindak lanjut perbaikan berhasil dibuat.', 201);
    }

    public function show(Request $request, ImprovementAction $improvementAction): JsonResponse
    {
        $data = $this->improvementActionService->find($improvementAction, $request->user());

        return $this->successResponse($data, 'Detail tindak lanjut perbaikan berhasil diambil.');
    }

    public function update(UpdateImprovementActionRequest $request, ImprovementAction $improvementAction): JsonResponse
    {
        $data = $this->improvementActionService->update($improvementAction, $request->validated(), $request->user());

        return $this->successResponse($data, 'Progres tindak lanjut perbaikan berhasil diperbarui.');
    }

    public function destroy(Request $request, ImprovementAction $improvementAction): JsonResponse
    {
        $this->improvementActionService->delete($improvementAction, $request->user());

        return $this->successResponse(null, 'Rencana tindak lanjut perbaikan berhasil dihapus.');
    }
}
