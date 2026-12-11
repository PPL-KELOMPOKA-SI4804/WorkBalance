<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\GenerateRecommendationsRequest;
use App\Services\RecommendationEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RecommendationController extends Controller
{
    public function __construct(private readonly RecommendationEngine $recommendationEngine) {}

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['sometimes', 'nullable', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'target_type' => ['sometimes', 'nullable', 'string', 'in:employee,department'],
            'trigger_source' => ['sometimes', 'nullable', 'string', 'in:workload_risk_high,decent_work_lowest_dimension,competency_gap'],
            'priority' => ['sometimes', 'nullable', 'string', 'in:critical,high,medium,low'],
            'is_adopted' => ['sometimes', 'nullable'],
            'search' => ['sometimes', 'nullable', 'string', 'max:100'],
        ], [
            'period.regex' => 'Format bulan periode harus YYYY-MM (contoh: 2026-11).',
            'department_id.integer' => 'Departemen yang dipilih tidak valid.',
            'department_id.exists' => 'Departemen tidak ditemukan.',
            'target_type.in' => 'Target rekomendasi harus employee atau department.',
            'trigger_source.in' => 'Pemicu rekomendasi tidak valid.',
            'priority.in' => 'Prioritas harus critical, high, medium, atau low.',
        ]);

        $data = $this->recommendationEngine->list($validated, $request->user());

        return $this->successResponse($data, 'Daftar rekomendasi tindakan berhasil diambil.');
    }

    public function generate(GenerateRecommendationsRequest $request): JsonResponse
    {
        $data = $this->recommendationEngine->generate($request->validated(), $request->user());

        return $this->successResponse($data, 'Evaluasi rekomendasi tindakan berbasis aturan berhasil dijalankan.');
    }
}
