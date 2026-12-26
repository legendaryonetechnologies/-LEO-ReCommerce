import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessSettings } from '../domain/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(safe);
}

export function formatDate(dateStr?: string, pattern = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatDateTime(isoStr?: string): string {
  if (!isoStr) return '—';
  const parsed = parseISO(isoStr);
  if (!isValid(parsed)) return isoStr;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatSeqRef(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(4, '0')}`;
}

export function exportToCSV(filename: string, rows: Record<string, string | number | boolean | null | undefined>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const str = String(val).replace(/"/g, '""');
          return /[",\n]/.test(str) ? `"${str}"` : str;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  if (!rows.length) return;
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportToPDF(
  title: string,
  subtitle: string,
  columns: string[],
  rows: (string | number)[][],
  settings: BusinessSettings,
  filename: string
) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  doc.setFillColor(24, 26, 34);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('LEO ReCommerce', 14, 11);
  doc.setFontSize(8.5);
  doc.setTextColor(203, 192, 237);
  doc.text(`${settings.companyName} · ${settings.tagline}`, 14, 18);

  doc.setTextColor(24, 26, 34);
  doc.setFontSize(13);
  doc.text(title, 14, 34);
  doc.setFontSize(9);
  doc.setTextColor(88, 92, 112);
  doc.text(`${subtitle} | Generated: ${format(new Date(), 'dd MMM yyyy, hh:mm a')}`, 14, 40);

  autoTable(doc, {
    startY: 46,
    head: [columns],
    body: rows,
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [24, 26, 34], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [247, 245, 253] },
    margin: { left: 14, right: 14 },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const h = doc.internal.pageSize.getHeight();
    const w = doc.internal.pageSize.getWidth();
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 130);
    doc.text(
      `DEMO DATA — Powered by Legendary One · ${settings.printFooterNote}`,
      14,
      h - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, w - 28, h - 8);
  }

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportToJSON(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
