import api from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

function extractFilenameFromDisposition(disposition = '', fallbackPeriod = 'periode') {
  const match = String(disposition).match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
  if (match?.[1]) {
    return match[1].trim();
  }
  return `workbalance-laporan-kondisi-kerja-${fallbackPeriod}.csv`;
}

export const reportService = {
  async getWorkConditionReport(params = {}) {
    const response = await api.get('/reports/work-condition', {
      params: cleanParams(params),
    });
    return response.data.data;
  },

  async generateWorkConditionReport(payload = {}) {
    const response = await api.post('/reports/work-condition', cleanParams(payload));
    return response.data.data;
  },

  async downloadWorkConditionCsv(payload = {}) {
    const cleaned = cleanParams(payload);
    const response = await api.post(
      '/reports/work-condition',
      { ...cleaned, format: 'csv' },
      { responseType: 'blob' }
    );

    const disposition = response.headers?.['content-disposition'] || '';
    const filename = extractFilenameFromDisposition(
      disposition,
      cleaned.period_month || 'periode'
    );

    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.setAttribute('download', filename);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);

    return filename;
  },
};
