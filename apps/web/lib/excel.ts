import ExcelJS from "exceljs";

/** Libro de Excel con una hoja, encabezado con estilo y columnas ajustadas. */
export async function libroExcel(hoja: string, columnas: { titulo: string; ancho?: number; formato?: string }[], filas: unknown[][]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tallerix";
  const ws = wb.addWorksheet(hoja);
  ws.columns = columnas.map((c) => ({ header: c.titulo, width: c.ancho ?? 18, style: c.formato ? { numFmt: c.formato } : {} }));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E1726" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  for (const f of filas) ws.addRow(f.map((v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : v)));
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export const respuestaExcel = (buf: Buffer, nombre: string) =>
  new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${nombre}"` } });
