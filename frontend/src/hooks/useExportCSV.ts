import { useCallback } from 'react';

type CsvValue = string | number | boolean | null | undefined;
type CsvRow = Record<string, CsvValue>;

interface ExportColumn {
  key: string;
  header: string;
}

interface ExportOptions {
  filename: string;
  columns: ExportColumn[];
}

export function useExportCSV() {
  const exportCSV = useCallback((data: CsvRow[], options: ExportOptions): void => {
    const { filename, columns } = options;

    // Header row
    const header = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');

    // Data rows
    const rows = data.map((row) =>
      columns
        .map((c) => {
          const val = row[c.key];
          if (val === null || val === undefined) {
            return '';
          }
          const str = String(val);
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(',')
    );

    // BOM prefix for Excel UTF-8 compatibility
    const csvContent = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }, []);

  return { exportCSV };
}
