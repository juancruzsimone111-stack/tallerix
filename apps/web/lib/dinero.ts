/** Días hábiles (lun–vie) después de una fecha. */
export function masDiasHabiles(iso: string | Date, dias: number) {
  const d = new Date(iso);
  let n = 0;
  while (n < dias) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w !== 0 && w !== 6) n++; }
  return d;
}

/** Cuándo llega el dinero al taller: se libera al aprobar y se deposita 2 días hábiles después. */
export const DIAS_DEPOSITO = 2;

export const neto = (precio: number, tasa: number | null | undefined) => Math.round(precio * (1 - Number(tasa ?? 0)) * 100) / 100;
