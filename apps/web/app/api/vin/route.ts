import { NextResponse } from "next/server";
import { usuarioActual } from "@/lib/sesion";

/** Decodifica un VIN (NHTSA vPIC, público y gratuito) para llenar marca, modelo y año. */
export async function GET(req: Request) {
  if (!(await usuarioActual())) return NextResponse.json({ error: "no_autorizado" }, { status: 401 });
  const vin = new URL(req.url).searchParams.get("vin")?.trim().toUpperCase() ?? "";
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return NextResponse.json({ error: "vin_invalido" }, { status: 400 });
  try {
    const r = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    const d = (await r.json()) as { Results?: Record<string, string>[] };
    const x = d.Results?.[0] ?? {};
    const titulo = (s?: string) => (s ?? "").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).trim();
    const res = { vin, marca: titulo(x.Make), modelo: (x.Model ?? "").trim(), anio: Number(x.ModelYear) || null, version: (x.Trim ?? "").trim() };
    if (!res.marca) return NextResponse.json({ error: "vin_sin_datos", vin }, { status: 404 });
    return NextResponse.json(res);
  } catch {
    return NextResponse.json({ error: "vin_no_disponible" }, { status: 503 });
  }
}
