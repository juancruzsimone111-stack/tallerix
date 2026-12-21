/** Abre la app de mapas del teléfono (Google Maps, Apple Maps o Waze según el equipo). */
export function enlaceComoLlegar(lat: number | null | undefined, lng: number | null | undefined, direccion: string) {
  const destino = lat && lng ? `${lat},${lng}` : encodeURIComponent(direccion);
  return `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
}

/** Distancia en km entre dos puntos. */
export function distanciaKm(a: [number, number], b: [number, number]) {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
