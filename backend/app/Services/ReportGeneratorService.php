<?php

namespace App\Services;

use App\Models\UserAccount;
use App\Services\DecentWork\DecentWorkConfigProvider;
use App\Services\Reporting\WorkConditionCsvExporter;
use App\Services\Reporting\WorkConditionReportAssembler;

class ReportGeneratorService
{
    public function __construct(
        private readonly DecentWorkConfigProvider $configProvider,
        private readonly WorkConditionReportAssembler $assembler,
        private readonly WorkConditionCsvExporter $csvExporter,
    ) {}

    /**
     * Retrieve configurable Decent Work dimension weights (NFR-07).
     *
     * @return array<string, float>
     */
    public function getDecentWorkWeights(): array
    {
        return $this->configProvider->getNormalizedWeights();
    }

    /**
     * Compile periodic work condition evaluation report scoped by period and department (NFR-02 safe).
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function generate(array $filters, UserAccount $actor): array
    {
        return $this->assembler->assemble($filters, $actor);
    }

    /**
     * Format report payload into RFC 4180 CSV with UTF-8 BOM and formula neutralization.
     *
     * @param  array<string, mixed>  $report
     */
    public function buildCsv(array $report): string
    {
        return $this->csvExporter->buildCsv($report);
    }

    /**
     * Build a safe download filename for exported CSV reports.
     *
     * @param  array<string, mixed>  $report
     */
    public function buildFilename(array $report): string
    {
        return $this->csvExporter->buildFilename($report);
    }
}
