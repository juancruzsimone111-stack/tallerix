/** Validación estructural del RFC mexicano (persona moral 12, física 13) con fecha real.
 *  La validación ante el SAT (existencia y situación) se hace con un proveedor cuando esté conectado. */
export function rfcValido(rfc: string) {
  const r = rfc.trim().toUpperCase();
  const m = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2})([A\d])$/.exec(r);
  if (!m) return false;
  const [, , aa, mm, dd] = m;
  const mes = Number(mm), dia = Number(dd);
  if (mes < 1 || mes > 12 || dia < 1) return false;
  const anio = Number(aa) + (Number(aa) > Number(String(new Date().getFullYear()).slice(2)) ? 1900 : 2000);
  return dia <= new Date(anio, mes, 0).getDate();
}

/** Referencia de precio vs mercado: barato / en rango / caro. */
export function referenciaPrecio(precio: number, ref: { talleres: number; p25: number | null; p75: number | null; min_catalogo: number; max_catalogo: number }) {
  const bajo = ref.talleres >= 3 && ref.p25 != null ? Number(ref.p25) : Number(ref.min_catalogo) + (Number(ref.max_catalogo) - Number(ref.min_catalogo)) / 3;
  const alto = ref.talleres >= 3 && ref.p75 != null ? Number(ref.p75) : Number(ref.max_catalogo) - (Number(ref.max_catalogo) - Number(ref.min_catalogo)) / 3;
  return precio < bajo ? "barato" : precio > alto ? "caro" : "en_rango";
}
