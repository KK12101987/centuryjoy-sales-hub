/**
 * CSV / Excel Export Utility for Century Joy Complete Dashboard
 * Formats row data with UTF-8 BOM so Microsoft Excel cleanly renders currency symbols and commas,
 * and neutralizes CSV formula injection (CWE-1236).
 */

function neutralizeFormulaCell(raw) {
  if (/^\s*[=+\-@\t\r]/.test(raw) && !/^-\d+(\.\d+)?$/.test(raw.trim())) {
    return `'${raw}`;
  }
  return raw;
}

export function buildCsvContent(headers, rows) {
  let resolvedHeaders = headers;
  let resolvedRows = rows;
  if (resolvedRows === undefined && Array.isArray(resolvedHeaders)) {
    resolvedRows = resolvedHeaders;
    resolvedHeaders = resolvedRows.length > 0 ? Object.keys(resolvedRows[0]) : [];
  }

  const safeHeaders = Array.isArray(resolvedHeaders) ? resolvedHeaders : [];
  const safeRows = Array.isArray(resolvedRows) ? resolvedRows : [];

  const headerKeys = safeHeaders.map((h) => (typeof h === 'string' ? h : h.key));
  const headerLabels = safeHeaders.map((h) => (typeof h === 'string' ? h : h.label));

  const escapeCell = (val) => {
    if (val === null || val === undefined) return '""';
    const safeStr = neutralizeFormulaCell(String(val));
    return `"${safeStr.replace(/"/g, '""')}"`;
  };

  const csvRows = [];
  if (headerLabels.length > 0) {
    csvRows.push(headerLabels.map(escapeCell).join(','));
  }

  for (const row of safeRows) {
    const rowValues = headerKeys.map((key) => escapeCell(row?.[key]));
    csvRows.push(rowValues.join(','));
  }

  // Prepend UTF-8 BOM (\uFEFF) and use CRLF line endings for Microsoft Excel compatibility
  return '\uFEFF' + csvRows.join('\r\n');
}

export function exportToCsv(filename, headers, rows) {
  // Support 2-argument signature: exportToCsv(filename, rows)
  let resolvedHeaders = headers;
  let resolvedRows = rows;
  if (resolvedRows === undefined && Array.isArray(resolvedHeaders)) {
    resolvedRows = resolvedHeaders;
    resolvedHeaders = resolvedRows.length > 0 ? Object.keys(resolvedRows[0]) : [];
  }

  if (!resolvedRows || !resolvedRows.length) {
    alert("No records available to export.");
    return;
  }

  const csvString = buildCsvContent(resolvedHeaders, resolvedRows);
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
