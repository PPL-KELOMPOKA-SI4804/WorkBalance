<?php

namespace Tests\Unit;

use App\Services\Reporting\WorkConditionCsvExporter;
use Tests\TestCase;

class WorkConditionCsvExporterTest extends TestCase
{
    public function test_build_csv_includes_bom_sections_and_neutralizes_formulas(): void
    {
        $exporter = new WorkConditionCsvExporter;

        $csv = $exporter->buildCsv([
            'meta' => [
                'report_code' => 'WB-RPT-202611-ALL',
                'title' => 'Laporan Evaluasi Kondisi Kerja Periodik',
                'period_month' => '2026-11',
                'scope_label' => 'Seluruh Departemen',
                'generated_by' => ['name' => 'Admin HR'],
                'generated_at' => '2026-11-30T10:00:00+07:00',
                'notes' => '=SUM(A1:A2)',
                'privacy_notice' => 'Agregat NFR-02.',
            ],
            'executive_summary' => [
                'active_employees_count' => 12,
                'avg_decent_work_score' => 78.5,
                'safety_score' => 95.0,
            ],
            'department_summaries' => [],
            'workload_risk_highlights' => [],
        ]);

        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('WB-RPT-202611-ALL', $csv);
        $this->assertStringContainsString('RINGKASAN EKSEKUTIF', $csv);
        $this->assertStringContainsString("'=SUM(A1:A2)", $csv);
        $this->assertStringNotContainsString(',=SUM(A1:A2)', $csv);
    }

    public function test_build_csv_handles_empty_payload_safely(): void
    {
        $exporter = new WorkConditionCsvExporter;

        $csv = $exporter->buildCsv([]);

        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('RINGKASAN EKSEKUTIF', $csv);
    }

    public function test_build_filename_reflects_period_and_department_scope(): void
    {
        $exporter = new WorkConditionCsvExporter;

        $allFile = $exporter->buildFilename([
            'meta' => ['period_month' => '2026-11'],
            'filters' => ['department_id' => null],
        ]);
        $deptFile = $exporter->buildFilename([
            'meta' => ['period_month' => '2026-11'],
            'filters' => ['department_id' => 3],
            'department_summaries' => [['code' => 'ENG-01']],
        ]);

        $this->assertSame('workbalance-laporan-kondisi-kerja-2026-11-all.csv', $allFile);
        $this->assertSame('workbalance-laporan-kondisi-kerja-2026-11-eng-01.csv', $deptFile);
    }
}
