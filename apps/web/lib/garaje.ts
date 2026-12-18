/** Calendario de verificación vehicular CDMX por último dígito de la placa (dos periodos al año). */
const PERIODOS: Record<string, [number, number]> = {
  "5": [1, 2], "6": [1, 2], "7": [2, 3], "8": [2, 3], "3": [3, 4], "4": [3, 4], "1": [4, 5], "2": [4, 5], "9": [5, 6], "0": [5, 6],
};

/** Próxima ventana de verificación: [inicio, fin] (meses 1-12; el segundo semestre suma 6). */
export function proximaVerificacion(placa: string | null, hoy = new Date()) {
  const digito = (placa ?? "").replace(/\D/g, "").slice(-1);
  const p = PERIODOS[digito];
  if (!p) return null;
  const ventanas: { inicio: Date; fin: Date }[] = [];
  for (const anio of [hoy.getFullYear(), hoy.getFullYear() + 1]) {
    for (const off of [0, 6]) ventanas.push({ inicio: new Date(anio, p[0] - 1 + off, 1), fin: new Date(anio, p[1] - 1 + off + 1, 0) });
  }
  const v = ventanas.find((w) => w.fin >= hoy)!;
  return { ...v, enCurso: v.inicio <= hoy, digito };
}

/** Fecha corta en español. Acepta Date, "AAAA-MM-DD" o un timestamp completo; si no hay fecha, devuelve "—". */
export const fechaCorta = (d: Date | string | null | undefined) => {
  if (!d) return "—";
  const f = typeof d === "string" ? new Date(d.length <= 10 ? d + "T12:00:00" : d) : d;
  if (Number.isNaN(f.getTime())) return "—";
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(f);
};
