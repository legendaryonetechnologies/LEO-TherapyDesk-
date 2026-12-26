import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Client, Invoice, PracticeSettings } from '@/types/domain';
import { formatCurrency, formatDateSafe, getInvoiceBalance, getInvoicePaid } from './utils';

export function exportToCsv(filename: string, rows: Record<string, string | number | null | undefined>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          return `"${String(val).replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, string | number | null | undefined>[]): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  settings: PracticeSettings,
  filename: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFillColor(116, 84, 181);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(`LEO TherapyDesk  |  ${title}`, 14, 11.5);
  doc.setFontSize(8);
  doc.text('DEMO REPORT — SYNTHETIC DATA ONLY', doc.internal.pageSize.getWidth() - 14, 11.5, { align: 'right' });

  doc.setTextColor(47, 63, 84);
  doc.setFontSize(9);
  doc.text(settings.businessName, 14, 26);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 14, 31.5);

  autoTable(doc, {
    startY: 36,
    head: [headers],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [95, 132, 176], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 246, 252] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120, 130, 145);
    const h = doc.internal.pageSize.getHeight();
    doc.text(
      `Powered by Legendary One · DEMO output — not a clinical or regulated record · Page ${i} of ${pageCount}`,
      14,
      h - 8
    );
  }
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function exportInvoiceReceiptPdf(invoice: Invoice, client: Client | undefined, settings: PracticeSettings): void {
  const doc = new jsPDF();
  const w = doc.internal.pageSize.getWidth();

  doc.setFillColor(116, 84, 181);
  doc.rect(0, 0, w, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('LEO TherapyDesk', 14, 11);
  doc.setFontSize(9);
  doc.text('DEMO RECEIPT / ADMINISTRATIVE SUMMARY', 14, 17.5);
  doc.setFontSize(12);
  doc.text(invoice.refCode, w - 14, 13, { align: 'right' });

  // Watermark
  doc.setTextColor(235, 230, 245);
  doc.setFontSize(46);
  doc.text('DEMO ONLY', w / 2, 145, { align: 'center', angle: 35 });

  doc.setTextColor(47, 63, 84);
  doc.setFontSize(10);
  doc.text(settings.businessName, 14, 34);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(settings.address, 14, 39.5);
  doc.text(`${settings.phone}  ·  ${settings.email}`, 14, 44.5);

  doc.setTextColor(47, 63, 84);
  doc.setFontSize(9);
  doc.text(`Client Alias: ${client?.clientAlias ?? 'Unknown'}`, w - 14, 34, { align: 'right' });
  doc.text(`Guardian Alias: ${client?.guardianAlias ?? '—'}`, w - 14, 39.5, { align: 'right' });
  doc.text(`Issue: ${formatDateSafe(invoice.issueDate, settings.dateFormat)}  |  Status: ${invoice.status}`, w - 14, 44.5, { align: 'right' });

  autoTable(doc, {
    startY: 54,
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: invoice.lineItems.map((li) => [
      li.description,
      String(li.qty),
      formatCurrency(li.unitPriceInr, invoice.currency),
      formatCurrency(li.amountInr, invoice.currency),
    ]),
    headStyles: { fillColor: [116, 84, 181] },
    styles: { fontSize: 9 },
  });

  const y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90) + 10;
  const paid = getInvoicePaid(invoice);
  const balance = getInvoiceBalance(invoice);

  doc.setFontSize(9.5);
  doc.setTextColor(47, 63, 84);
  doc.text(`Subtotal: ${formatCurrency(invoice.subtotalInr, invoice.currency)}`, w - 14, y, { align: 'right' });
  doc.text(`Discount: -${formatCurrency(invoice.discountInr, invoice.currency)}`, w - 14, y + 6, { align: 'right' });
  doc.text(`Demo Tax (${invoice.taxPercent}%): ${formatCurrency(invoice.taxInr, invoice.currency)}`, w - 14, y + 12, { align: 'right' });
  doc.setFontSize(11);
  doc.text(`Total: ${formatCurrency(invoice.totalInr, invoice.currency)}`, w - 14, y + 20, { align: 'right' });
  doc.setFontSize(9.5);
  doc.text(`Paid (Local Demo): ${formatCurrency(paid, invoice.currency)}`, w - 14, y + 27, { align: 'right' });
  doc.text(`Balance Due: ${formatCurrency(balance, invoice.currency)}`, w - 14, y + 33, { align: 'right' });

  doc.setFontSize(8);
  doc.setTextColor(110, 120, 135);
  doc.text(settings.invoiceFooter, 14, doc.internal.pageSize.getHeight() - 12, { maxWidth: w - 28 });
  doc.save(`${invoice.refCode}_DEMO_Receipt.pdf`);
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
