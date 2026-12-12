<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreCompetencyRequest;
use App\Http\Requests\Api\V1\UpdateCompetencyRequest;
use App\Models\Competency;
use App\Services\CompetencyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompetencyController extends Controller
{
    public function __construct(private readonly CompetencyService $competencyService) {}

    public function index(Request $request): JsonResponse
    {
        $data = $this->competencyService->list(
            $request->only(['search', 'category'])
        );

        return $this->successResponse($data, 'Daftar katalog kompetensi berhasil diambil.');
    }

    public function store(StoreCompetencyRequest $request): JsonResponse
    {
        $competency = $this->competencyService->create($request->validated());

        return $this->successResponse($competency, 'Kompetensi baru berhasil ditambahkan.', 201);
    }

    public function show(Competency $competency): JsonResponse
    {
        $detail = $this->competencyService->find($competency);

        return $this->successResponse($detail, 'Detail kompetensi berhasil diambil.');
    }

    public function update(UpdateCompetencyRequest $request, Competency $competency): JsonResponse
    {
        $updated = $this->competencyService->update($competency, $request->validated());

        return $this->successResponse($updated, 'Data kompetensi berhasil diperbarui.');
    }

    public function destroy(Competency $competency): JsonResponse
    {
        $this->competencyService->delete($competency);

        return $this->successResponse(null, 'Data kompetensi berhasil dihapus.');
    }
}
