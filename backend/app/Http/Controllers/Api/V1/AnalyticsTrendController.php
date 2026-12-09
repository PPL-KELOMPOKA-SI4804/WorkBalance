<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AnalyticsTrendsRequest;
use App\Services\AnalyticsTrendService;
use Illuminate\Http\JsonResponse;

class AnalyticsTrendController extends Controller
{
    public function __construct(private readonly AnalyticsTrendService $analyticsTrendService) {}

    public function index(AnalyticsTrendsRequest $request): JsonResponse
    {
        $data = $this->analyticsTrendService->getTrends(
            $request->validated(),
            $request->user()
        );

        return $this->successResponse($data, 'Data tren beban kerja dan skor kerja layak berhasil diambil.');
    }
}
