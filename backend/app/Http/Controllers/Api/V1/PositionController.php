<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StorePositionRequest;
use App\Http\Requests\Api\V1\UpdatePositionRequest;
use App\Models\Position;
use App\Services\PositionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PositionController extends Controller
{
    public function __construct(private readonly PositionService $positionService) {}

    public function index(Request $request): JsonResponse
    {
        $positions = $this->positionService->list($request->only([
            'search',
            'level',
        ]));

        return $this->successResponse($positions, 'Daftar jabatan berhasil diambil.');
    }

    public function store(StorePositionRequest $request): JsonResponse
    {
        $position = $this->positionService->create($request->validated());

        return $this->successResponse($position, 'Data jabatan berhasil ditambahkan.', 201);
    }

    public function show(Position $position): JsonResponse
    {
        $detail = $this->positionService->find($position);

        return $this->successResponse($detail, 'Detail jabatan berhasil diambil.');
    }

    public function update(UpdatePositionRequest $request, Position $position): JsonResponse
    {
        $updated = $this->positionService->update($position, $request->validated());

        return $this->successResponse($updated, 'Data jabatan berhasil diperbarui.');
    }

    public function destroy(Position $position): JsonResponse
    {
        $this->positionService->delete($position);

        return $this->successResponse(null, 'Data jabatan berhasil dihapus.');
    }
}
