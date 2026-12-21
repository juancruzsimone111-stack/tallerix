"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LMapa, Marker } from "leaflet";

const CDMX: [number, number] = [19.4326, -99.1332];

/** Elegir ubicación con OpenStreetMap: busca la dirección y confirma moviendo el punto. Deja lat/lng en inputs. */
export function ElegirUbicacion({ direccionInicial = "", lat, lng }: { direccionInicial?: string; lat?: number; lng?: number }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<LMapa | null>(null);
  const punto = useRef<Marker | null>(null);
  const [pos, setPos] = useState<[number, number] | null>(lat && lng ? [lat, lng] : null);
  const [dir, setDir] = useState(direccionInicial);
  const [estado, setEstado] = useState("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!vivo || !caja.current || mapa.current) return;
      const m = L.map(caja.current, { scrollWheelZoom: false }).setView(pos ?? CDMX, pos ? 17 : 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
      const icono = L.divIcon({ className: "", html: '<div style="width:22px;height:22px;border-radius:50%;background:#FF5A1F;border:3px solid #0E1726"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
      const mk = L.marker(pos ?? CDMX, { draggable: true, icon: icono }).addTo(m);
      mk.on("dragend", () => { const p = mk.getLatLng(); setPos([p.lat, p.lng]); });
      m.on("click", (e) => { mk.setLatLng(e.latlng); setPos([e.latlng.lat, e.latlng.lng]); });
      mapa.current = m;
      punto.current = mk;
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function buscar() {
    if (dir.trim().length < 5) return;
    setEstado("Buscando…");
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(dir)}`, { headers: { "Accept-Language": "es" } });
      const l = (await r.json()) as { lat: string; lon: string }[];
      if (!l.length) { setEstado("No encontramos esa dirección. Mueve el punto a mano."); return; }
      const p: [number, number] = [Number(l[0].lat), Number(l[0].lon)];
      setPos(p);
      punto.current?.setLatLng(p);
      mapa.current?.setView(p, 17);
      setEstado("Revisa que el punto esté en la entrada de tu taller. Si no, muévelo.");
    } catch {
      setEstado("No pudimos buscar. Mueve el punto a mano.");
    }
  }

  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-[14px] font-bold text-ink-2">Dirección completa *</span>
      <div className="flex gap-2">
        <input name="direccion" value={dir} onChange={(e) => setDir(e.target.value)} required minLength={10} autoComplete="street-address"
          className="h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none focus:border-ink" placeholder="Calle, número, colonia, alcaldía" />
        <button type="button" onClick={buscar} className="h-12 shrink-0 rounded-full border-2 border-ind bg-card px-4 text-[14px] font-semibold text-link">Ubicar</button>
      </div>
      <div ref={caja} className="mt-3 h-64 w-full overflow-hidden rounded-xl border border-line" />
      <p className="mt-1 text-[13px] text-muted">{estado || "Toca el mapa o arrastra el punto hasta la entrada del taller."}</p>
      <input name="lat" value={pos ? String(pos[0]) : ""} onChange={() => {}} required className="pointer-events-none h-0 w-full opacity-0" tabIndex={-1} aria-hidden="true" />
      <input name="lng" value={pos ? String(pos[1]) : ""} onChange={() => {}} required className="pointer-events-none h-0 w-full opacity-0" tabIndex={-1} aria-hidden="true" />
    </div>
  );
}

