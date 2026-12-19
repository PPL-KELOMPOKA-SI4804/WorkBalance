<?php

namespace App\Services\Reporting;

class WorkConditionCsvExporter
{
    /**
     * Format report payload into RFC 4180 CSV with UTF-8 BOM and formula neutralization.
     *
     * @param  array<string, mixed>  $report
     */
    public function buildCsv(array $report): string
    {
        $handle = fopen('php://temp', 'r+');
        fwrite($handle, "\xEF\xBB\xBF");

        $this->writeMetadataSection($handle, $report['meta'] ?? []);
        $this->writeExecutiveSection($handle, $report['executive_summary'] ?? []);
        $this->writeDepartmentSection($handle, $report['department_summaries'] ?? []);
        $this->writeEmployeeRisksSection($handle, $report['workload_risk_highlights'] ?? []);

        rewind($handle);
        $csv = (string) stream_get_contents($handle);
        fclose($handle);

        return $csv;
    }

    /**
     * @param  array<string, mixed>  $report
     */
    public function buildFilename(array $report): string
    {
        $period = preg_replace('/[^0-9\-]/', '', (string) ($report['meta']['period_month'] ?? now()->format('Y-m')));
        $deptId = $report['filters']['department_id'] ?? null;
        $scopeSlug = 'all';

        if ($deptId !== null && ! empty($report['department_summaries'][0]['code'])) {
            $scopeSlug = strtolower((string) preg_replace('/[^A-Za-z0-9\-]/', '', (string) $report['department_summaries'][0]['code']));
        }

        return sprintf('workbalance-laporan-kondisi-kerja-%s-%s.csv', $period, $scopeSlug ?: 'all');
    }

    /**
     * @param  resource  $handle
     * @param  array<string, mixed>  $meta
     */
    private function writeMetadataSection($handle, array $meta): void
    {
        $rows = [
            ['Kode Laporan', $meta['report_code'] ?? ''],
            ['Judul', $meta['title'] ?? ''],
            ['Periode', $meta['period_month'] ?? ''],
            ['Cakupan', $meta['scope_label'] ?? ''],
            ['Disusun Oleh', $meta['generated_by']['name'] ?? ''],
            ['Waktu Pembuatan', $meta['generated_at'] ?? ''],
        ];
        if (! empty($meta['notes'])) {
            $rows[] = ['Catatan Eksekutif', $meta['notes']];
        }
        $rows[] = ['Kebijakan Privasi', $meta['privacy_notice'] ?? ''];

        foreach ($rows as [$label, $val]) {
            fputcsv($handle, [$label, $this->sanitizeCell((string) $val)]);
        }
        fputcsv($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  array<string, mixed>  $exec
     */
    private function writeExecutiveSection($handle, array $exec): void
    {
        fputcsv($handle, ['RINGKASAN EKSEKUTIF']);
        $fields = [
            'Pegawai Aktif' => ['active_employees_count', 0],
            'Rata-Rata Decent Work Score' => ['avg_decent_work_score', 0],
            'Rata-Rata Workload Risk' => ['avg_workload_risk_score', 0],
            'Pegawai Risiko Tinggi' => ['high_risk_employees_count', 0],
            'Kasus Override PP 35/2021' => ['overridden_employees_count', 0],
            'Total Jam Kerja (Work Log)' => ['total_work_hours', 0],
            'Total Lembur Disetujui (Jam)' => ['total_overtime_hours', 0],
            'Total Cuti Disetujui (Jam)' => ['total_approved_leave_hours', 0],
            'Skor Keselamatan K3' => ['safety_score', 100],
            'Tingkat Partisipasi Survei (%)' => ['survey_participation_rate', 0],
            'Rata-Rata Skor WLB Agregat (1-5)' => ['avg_work_life_balance_score', 0],
            'Cakupan Pelatihan (%)' => ['training_coverage_rate', 0],
            'Capaian Target Kompetensi (%)' => ['competency_target_achievement_rate', 0],
        ];
        foreach ($fields as $label => [$key, $default]) {
            fputcsv($handle, [$label, $exec[$key] ?? $default]);
        }
        fputcsv($handle, []);
    }

    /**
     * @param  resource  $handle
     * @param  array<int, array<string, mixed>>  $departments
     */
    private function writeDepartmentSection($handle, array $departments): void
    {
        fputcsv($handle, ['EVALUASI PER DEPARTEMEN (AGREGAT NFR-02)']);
        fputcsv($handle, [
            'Kode', 'Departemen', 'Pegawai Aktif', 'Decent Work Score', 'Status Kerja Layak',
            'Dim. Beban Kerja', 'Dim. WLB', 'Dim. Kompensasi', 'Dim. K3', 'Dim. Suara Pekerja',
            'Dim. Kompetensi', 'Rata-Rata Workload Risk', 'Risiko Tinggi', 'Override PP 35',
            'Isu Terbuka', 'Isu Selesai', 'Insiden K3', 'Respons Survei (Agregat)', 'Rata-Rata WLB (1-5)',
        ]);

        foreach ($departments as $dept) {
            fputcsv($handle, $this->mapDepartmentCsvRow($dept));
        }
    }

    /**
     * @param  resource  $handle
     * @param  array<int, array<string, mixed>>  $highlights
     */
    private function writeEmployeeRisksSection($handle, array $highlights): void
    {
        if ($highlights === []) {
            return;
        }

        fputcsv($handle, []);
        fputcsv($handle, ['SOROTAN RISIKO BEBAN KERJA PEGAWAI']);
        fputcsv($handle, [
            'Kode Pegawai', 'Nama Pegawai', 'Departemen', 'Jabatan', 'Minggu',
            'Skor Risiko', 'Kategori', 'Override PP 35', 'Arah Tindak Lanjut',
        ]);

        foreach ($highlights as $row) {
            fputcsv($handle, $this->mapRiskHighlightCsvRow($row));
        }
    }

    /**
     * @param  array<string, mixed>  $dept
     * @return array<int, mixed>
     */
    private function mapDepartmentCsvRow(array $dept): array
    {
        $columns = [
            ['code', true], ['name', true], ['active_employees_count', false],
            ['decent_work_score', false], ['status_category', true],
            ['dim_workload_score', false], ['dim_wlb_score', false],
            ['dim_compensation_score', false], ['dim_safety_score', false],
            ['dim_voice_score', false], ['dim_competency_score', false],
            ['avg_workload_risk', false], ['high_risk_count', false],
            ['overridden_count', false], ['issues_open', false],
            ['issues_resolved', false], ['safety_incidents_count', false],
            ['survey_responses_count', false], ['avg_wlb_score', false],
        ];

        $row = [];
        foreach ($columns as [$key, $sanitize]) {
            $value = $dept[$key] ?? ($sanitize ? '' : 0);
            $row[] = $sanitize ? $this->sanitizeCell((string) $value) : $value;
        }

        return $row;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<int, mixed>
     */
    private function mapRiskHighlightCsvRow(array $row): array
    {
        return [
            $this->sanitizeCell((string) ($row['employee_code'] ?? '')),
            $this->sanitizeCell((string) ($row['full_name'] ?? '')),
            $this->sanitizeCell((string) ($row['department_name'] ?? '')),
            $this->sanitizeCell((string) ($row['position_title'] ?? '')),
            $this->sanitizeCell((string) ($row['period_week'] ?? '')),
            $row['final_score'] ?? 0,
            $this->sanitizeCell((string) ($row['risk_category'] ?? '')),
            ! empty($row['is_overridden']) ? 'Ya' : 'Tidak',
            $this->sanitizeCell((string) ($row['recommendation_note'] ?? '')),
        ];
    }

    private function sanitizeCell(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
