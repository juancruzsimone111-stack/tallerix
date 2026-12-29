import { rangosPorCodigo, textoRango } from "@/lib/rangos";
import { conPrecioDelAuto, preciosParaAuto } from "@/lib/precios";
import Link from "next/link";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Titulo, Vacio, hora, hoyCdmx, input, navDe, pesos } from "@/components/app";
import { diaLargo, libres, proximoDiaLibre } from "@/lib/agenda";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { agendar } from "../actions";

type Q = { vehiculo?: string; catalogo?: string; servicio?: string; fecha?: string; e?: string; b?: string; orden?: string };
type Taller = { id: string; price: number; duration_min: number; workshops: { id: string; name: string; address: string; score: number | null } };
const duracion = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

/** Mismo flujo que el particular (servicio → comparar talleres → horario) + aprobación del gestor de flota. */
export default async function Agendar({ searchParams }: { searchParams: Promise<Q> }) {
  const { u, empresa } = await requiereEmpresa();
  const q = await searchParams;
  const visibles = await vehiculosVisibles(empresa, u.id);
  const hoy = hoyCdmx();
  const { data: vehiculos } = await db().from("vehicles").select("id, fleet_code, brand, model, plate").eq("company_id", empresa.id).is("archived_at", null).order("fleet_code");
  const misVehiculos = (vehiculos ?? []).filter((v) => !visibles || visibles.includes(v.id));
  const vehiculo = misVehiculos.find((v) => v.id === q.vehiculo) ?? (misVehiculos.length === 1 ? misVehiculos[0] : undefined);
  const nombreV = (v: (typeof misVehiculos)[number]) => `${v.fleet_code ? `Unidad ${v.fleet_code} · ` : ""}${v.brand} ${v.model}${v.plate ? ` · ${v.plate}` : ""}`;
  const url = (extra: Record<string, string>) => `/empresa/agendar?${new URLSearchParams({ ...(vehiculo ? { vehiculo: vehiculo.id } : {}), ...extra })}`;
  const esAdmin = empresa.rol === "admin";

  if (!misVehiculos.length) {
    return (
      <Pantalla titulo="Pedir servicio" nav={navDe(empresa.rol)} activo="/empresa" atras="/empresa">
        <Vacio>{visibles ? "No tienes vehículos asignados. Pídele a tu gestor de flota que te asigne uno." : "Primero agrega un vehículo en Vehículos."}</Vacio>
      </Pantalla>
    );
  }

  // Paso 3: horario
  if (q.servicio && vehiculo) {
    const { data: s } = await db().from("workshop_services").select("id, price, duration_min, workshops!inner(name, address, status), service_catalog(name, code)").eq("id", q.servicio).eq("active", true).maybeSingle();
    const serv = s as unknown as { id: string; price: number; duration_min: number; workshops: { name: string; address: string; status: string }; service_catalog: { name: string; code: string } } | null;
    if (!serv || serv.workshops.status !== "activo") return <Pantalla titulo="Pedir servicio" nav={navDe(empresa.rol)} activo="/empresa" atras="/empresa"><Vacio>Ese servicio ya no está disponible.</Vacio></Pantalla>;
    const pa = (await preciosParaAuto([serv.id], vehiculo.id)).get(serv.id);
    if (pa && !pa.atiende) return <Pantalla titulo="Pedir servicio" nav={navDe(empresa.rol)} activo="/empresa" atras="/empresa"><Vacio>Ese taller no atiende esta unidad. Elige otro taller.</Vacio></Pantalla>;
    if (pa) serv.price = pa.precio;
    const pedida = q.fecha && /^\d{4}-\d{2}-\d{2}$/.test(q.fecha) && q.fecha >= hoy ? q.fecha : null;
    let fecha = pedida ?? hoy;
    let horarios = pedida ? await libres(serv.id, pedida) : [];
    const proximo = !horarios.length ? await proximoDiaLibre(serv.id, fecha) : null;
    if (!pedida && proximo) { fecha = proximo.fecha; horarios = proximo.horarios; }
    const { data: emp } = await db().from("companies").select("requires_approval").eq("id", empresa.id).maybeSingle();
    const requiere = !esAdmin && (emp?.requires_approval ?? true);
    return (
      <Pantalla titulo="Elige el horario" sub={serv.workshops.name} nav={navDe(empresa.rol)} activo="/empresa" atras={url({ catalogo: serv.service_catalog.code })}>
        <Aviso error={q.e} />
        <Tarjeta className="mb-4">
          <b className="block text-[16px]">{serv.service_catalog.name}</b>
          <span className="block text-[14px] text-ink-2">{serv.workshops.name} · {serv.workshops.address}</span>
          <span className="mt-2 block cifra text-[26px] font-medium">{pesos(serv.price)}</span>
          <span className="text-[13px] text-muted">Precio y tiempo cerrados · tarda {duracion(serv.duration_min)} · {nombreV(vehiculo)}</span>
        </Tarjeta>
        <form method="get">
          <input type="hidden" name="vehiculo" value={vehiculo.id} />
          <input type="hidden" name="servicio" value={serv.id} />
          <Campo label="Día"><input type="date" name="fecha" min={hoy} defaultValue={fecha} required className={input} /></Campo>
          <Boton type="submit" variante="secundario">Ver horarios de ese día</Boton>
        </form>
        <form action={agendar} className="mt-6">
          <input type="hidden" name="vehiculo" value={vehiculo.id} />
          <input type="hidden" name="servicio" value={serv.id} />
          {horarios.length === 0 ? (
            <Vacio>No hay lugar ese día.{proximo ? <> El día más próximo con lugar es el <Link className="font-semibold text-link underline" href={url({ servicio: serv.id, fecha: proximo.fecha })}>{diaLargo(proximo.fecha)}</Link>.</> : " Prueba con otro taller."}</Vacio>
          ) : (
            <fieldset>
              <legend className="mb-2 text-[14px] font-bold text-ink-2">Horarios libres · {diaLargo(fecha)}</legend>
              <div className="mb-5 grid grid-cols-4 gap-2">
                {horarios.map((h, i) => (
                  <label key={h.inicio} className="cursor-pointer rounded-xl border border-line bg-card py-2.5 text-center text-[15px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind has-[:checked]:text-white">
                    <input type="radio" name="inicio" value={h.inicio} required defaultChecked={i === 0} className="sr-only" />{hora(h.inicio)}
                  </label>
                ))}
              </div>
              <Boton type="submit">{requiere ? "Enviar a aprobación" : `Confirmar cita · ${pesos(serv.price)}`}</Boton>
              <p className="mt-2 text-center text-[13px] text-muted">
                {requiere ? "Tu gestor de flota recibe el aviso. La cita se confirma cuando la aprueba." : "Se aparta del saldo de la cuenta corriente. Cancelar con menos de 24 h cuesta el 10%."}
              </p>
            </fieldset>
          )}
        </form>
      </Pantalla>
    );
  }

  // Paso 2: comparar talleres
  if (q.catalogo && vehiculo) {
    const { data: cat } = await db().from("service_catalog").select("id, name, description").eq("code", q.catalogo).maybeSingle();
    const { data } = cat ? await db().from("workshop_services").select("id, price, duration_min, workshops!inner(id, name, address, score, status)").eq("catalog_id", cat.id).eq("active", true).eq("workshops.status", "activo") : { data: [] };
    const base = await conPrecioDelAuto((data ?? []) as unknown as Taller[], vehiculo.id);
    const [prox, { data: fotosRaw }] = await Promise.all([
      Promise.all(base.map((f) => proximoDiaLibre(f.id, hoy, 14))),
      db().from("workshop_photos").select("workshop_id, path").eq("kind", "exterior").in("workshop_id", base.map((f) => f.workshops.id).concat("00000000-0000-0000-0000-000000000000")),
    ]);
    const firmadas = await urlsFirmadas("medios", (fotosRaw ?? []).map((p) => p.path.replace(/^medios\//, "")));
    const foto = (id: string) => { const p = (fotosRaw ?? []).find((x) => x.workshop_id === id); return p ? firmadas[p.path.replace(/^medios\//, "")] : null; };
    const orden = q.orden === "precio" ? "precio" : q.orden === "proxima" ? "proxima" : "recomendados";
    const filas = base.map((f, i) => ({ ...f, proximo: prox[i]?.horarios[0]?.inicio ?? null })).sort((a, b) =>
      orden === "precio" ? a.price - b.price : orden === "proxima" ? (a.proximo ?? "9").localeCompare(b.proximo ?? "9") : Number(b.workshops.score ?? 0) - Number(a.workshops.score ?? 0));
    const cuando = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(/\./g, "");
    return (
      <Pantalla titulo={cat?.name ?? "Talleres"} sub={nombreV(vehiculo)} nav={navDe(empresa.rol)} activo="/empresa" atras={url({})}>
        <div className="mb-3 flex flex-wrap gap-2 text-[13px] font-bold">
          {[["recomendados", "Recomendados"], ["proxima", "Fecha más próxima"], ["precio", "Menor precio"]].map(([k, t]) => (
            <Link key={k} href={url({ catalogo: q.catalogo!, orden: k })} className={`rounded-full px-3 py-1.5 ${orden === k ? "bg-ind text-white" : "border border-line bg-card text-ink-2"}`}>{t}</Link>
          ))}
        </div>
        {!filas.length ? <Vacio>Todavía no hay talleres con este servicio.</Vacio> : (
          <div className="space-y-2">
            {filas.map((f) => {
              const ft = foto(f.workshops.id);
              return (
                <Link key={f.id} href={url({ servicio: f.id, ...(f.proximo ? { fecha: f.proximo.slice(0, 10) } : {}) })} className="block">
                  <Tarjeta>
                    <div className="flex gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {ft ? <img src={ft} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-line object-cover" /> : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-surf text-[11px] text-muted">Sin foto</span>}
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2"><b className="text-[15px]">{f.workshops.name}</b><b className="cifra whitespace-nowrap text-[18px]">{pesos(f.price)}</b></div>
                        <span className="block truncate text-[13px] text-muted">{f.workshops.address}</span>
                        <span className="text-[13px] text-ink-2">{f.workshops.score ? `★ ${(Number(f.workshops.score) / 20).toFixed(1)}` : "Nuevo"} · {duracion(f.duration_min)} · {f.proximo ? `lugar ${cuando(f.proximo)}` : "sin lugar pronto"}</span>
                      </div>
                    </div>
                  </Tarjeta>
                </Link>
              );
            })}
          </div>
        )}
      </Pantalla>
    );
  }

  // Paso 1: vehículo y servicio
  const [{ data: catalogo }, rangos] = await Promise.all([db().from("service_catalog").select("code, name, category, price_min").is("workshop_id", null).order("category").order("name"), rangosPorCodigo()]);
  const quita = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const lista = (catalogo ?? []).filter((s) => !q.b || quita(`${s.name} ${s.category}`).includes(quita(q.b)));
  const cats = [...new Set(lista.map((s) => s.category))];
  return (
    <Pantalla titulo="Pedir servicio" sub={esAdmin ? "Igual que tus conductores: servicio, taller y horario" : "Tu gestor de flota aprueba la cita"} nav={navDe(empresa.rol)} activo="/empresa" atras="/empresa">
      <Aviso error={q.e} />
      <form method="get">
        <Campo label="Vehículo">
          <select name="vehiculo" defaultValue={vehiculo?.id ?? ""} required className={input}>
            <option value="" disabled>Elige un vehículo</option>
            {misVehiculos.map((v) => <option key={v.id} value={v.id}>{nombreV(v)}</option>)}
          </select>
        </Campo>
        <div className="flex gap-2">
          <input name="b" defaultValue={q.b ?? ""} placeholder="Buscar servicio: frenos, aceite…" className={input} />
          <button className="h-12 shrink-0 rounded-full bg-ind px-5 text-[15px] font-semibold text-white">Buscar</button>
        </div>
      </form>
      {!vehiculo && <p className="mt-3 text-[13px] text-muted">Elige el vehículo y toca Buscar para ver los servicios.</p>}
      {vehiculo && cats.map((c) => (
        <div key={c}>
          <Titulo>{c}</Titulo>
          <div className="space-y-2">
            {lista.filter((s) => s.category === c).map((s) => (
              <Link key={s.code} href={url({ catalogo: s.code })} className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
                <b className="text-[15px]">{s.name}</b><span className="whitespace-nowrap text-[13px] text-ink-2">{textoRango(rangos[s.code])}</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </Pantalla>
  );
}
