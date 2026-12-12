<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\WorkConditionReportRequest;
use App\Services\ReportGeneratorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ReportController extends Controller
{
    public function __construct(private readonly ReportGeneratorService $reportGeneratorService) {}

    public function index(WorkConditionReportRequest $request): Response|JsonResponse
    {
        return $this->respondWithReport($request);
    }

    public function generate(WorkConditionReportRequest $request): Response|JsonResponse
    {
        return $this->respondWithReport($request);
    }

    private function respondWithReport(WorkConditionReportRequest $request): Response|JsonResponse
    {
        $validated = $request->validated();
        $report = $this->reportGeneratorService->generate($validated, $request->user());

        if (($validated['format'] ?? 'json') === 'csv') {
            $csv = $this->reportGeneratorService->buildCsv($report);
            $filename = $this->reportGeneratorService->buildFilename($report);

            return response($csv, 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
                'Cache-Control' => 'no-store, no-cache',
            ]);
        }

        return $this->successResponse($report, 'Laporan evaluasi kondisi kerja periodik berhasil disusun.');
    }
}
