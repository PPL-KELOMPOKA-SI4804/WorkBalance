<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreSafetyIncidentRequest;
use App\Http\Requests\Api\V1\UpdateSafetyIncidentRequest;
use App\Models\SafetyIncident;
use App\Services\SafetyIncidentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SafetyIncidentController extends Controller
{
    public function __construct(private readonly SafetyIncidentService $safetyIncidentService) {}

    public function index(Request $request): JsonResponse
    {
        $data = $this->safetyIncidentService->list(
            $request->only([
                'search',
                'department_id',
                'severity',
                'status',
                'reported_by',
                'date_from',
                'date_to',
            ]),
            $request->user()
        );

        return $this->successResponse($data, 'Daftar laporan insiden K3 berhasil diambil.');
    }

    public function store(StoreSafetyIncidentRequest $request): JsonResponse
    {
        $incident = $this->safetyIncidentService->create($request->validated(), $request->user());

        return $this->successResponse($incident, 'Laporan insiden K3 berhasil dikirim.', 201);
    }

    public function show(Request $request, SafetyIncident $safetyIncident): JsonResponse
    {
        $detail = $this->safetyIncidentService->find($safetyIncident, $request->user());

        return $this->successResponse($detail, 'Detail laporan insiden K3 berhasil diambil.');
    }

    public function update(UpdateSafetyIncidentRequest $request, SafetyIncident $safetyIncident): JsonResponse
    {
        $updated = $this->safetyIncidentService->update(
            $safetyIncident,
            $request->validated(),
            $request->user()
        );

        return $this->successResponse($updated, 'Laporan insiden K3 berhasil diperbarui.');
    }

    public function destroy(Request $request, SafetyIncident $safetyIncident): JsonResponse
    {
        $this->safetyIncidentService->delete($safetyIncident, $request->user());

        return $this->successResponse(null, 'Laporan insiden K3 berhasil dihapus.');
    }
}
