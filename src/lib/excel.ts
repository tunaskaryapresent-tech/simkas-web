import * as XLSX from 'xlsx';

export interface ExcelSheetDef {
  name: string;
  headers: string[];
  rows: (string | number)[][];
  colWidths?: number[];
}

export function downloadExcelWorkbook(filename: string, sheets: ExcelSheetDef[]) {
  const wb = XLSX.utils.book_new();

  for (const sheet of sheets) {
    const aoa: (string | number)[][] = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Format numeric cells with Indonesian thousand separators
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    for (let R = 1; R <= range.e.r; R++) {
      for (let C = 0; C <= range.e.c; C++) {
        const cellAddr = XLSX.utils.encode_cell({ r: R, c: C });
        const cell = ws[cellAddr];
        if (cell && typeof cell.v === 'number') {
          cell.z = '#,##0';
        }
      }
    }

    // Auto column widths
    ws['!cols'] = sheet.headers.map((h, i) => {
      if (sheet.colWidths?.[i]) return { wch: sheet.colWidths[i] };
      let maxLen = h.length;
      for (const r of sheet.rows) {
        const valLen = String(r[i] ?? '').length;
        if (valLen > maxLen) maxLen = valLen;
      }
      return { wch: Math.min(48, Math.max(10, maxLen + 3)) };
    });

    const safeName = sheet.name.replace(/[\\/?*[\]]/g, '').slice(0, 31) || 'Sheet';
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }

  const outName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, outName);
}
