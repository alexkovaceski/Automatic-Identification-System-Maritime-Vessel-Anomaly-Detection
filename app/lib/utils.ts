import { format } from 'date-fns';

export function formatTimestamp(ts: number, includeDate = true): string {
  const d = new Date(ts);
  if (includeDate) {
    return format(d, 'dd MMM HH:mm');
  }
  return format(d, 'HH:mm');
}

export function formatDuration(ms: number): string {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export function scoreToLabel(score: number): string {
  if (score > 0.72) return 'HIGH';
  if (score > 0.38) return 'MEDIUM';
  return 'LOW';
}

export function scoreToColor(score: number): string {
  if (score > 0.72) return '#ef4444';
  if (score > 0.38) return '#f59e0b';
  return '#22c55e';
}

export function nmToKm(nm: number): number {
  return nm * 1.852;
}

export function downloadJSON(data: any, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCSV(rows: any[], filename: string) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const v = r[h];
          if (v == null) return '';
          const str = typeof v === 'string' ? v : JSON.stringify(v);
          return str.includes(',') ? `"${str.replace(/"/g, '""')}"` : str;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
