/**
 * Shared RFC 4180 CSV serialization utilities with formula-injection neutralization
 * (prefixes cells starting with =, +, -, @, \t, or \r with a single apostrophe).
 */
export function escapeCsvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers: unknown[], rows: unknown[][], lineEnding = '\n'): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join(lineEnding);
}

export function downloadCsvFile(filename: string, headers: unknown[], rows: unknown[][]): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
