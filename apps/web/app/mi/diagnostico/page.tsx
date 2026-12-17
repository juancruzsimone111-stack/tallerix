import Link from "next/link";
import { Aviso, BotonLink, Campo, Pantalla, Tarjeta, Titulo, input, navParticular, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";
import { diagnosticar } from "../actions";

type Q = { auto?: string; codigo?: string; conf?: string; razon?: string; alt?: string; e?: string };

export default async function Diagnostico({ searchParams }: { searchParams: Promise<Q> }) {
  const u = await requiereParticular();
  const q = await searchParams;
  const [{ data: autos }, { data: catalogo }] = await Promise.all([
    db().from("vehicles").select("id, brand, model, year").eq("owner_profile_id", u.id).is("company_id", null).is("archived_at", null).order("created_at"),
    db().from("service_catalog").select("code, name, category, price_min, price_max").order("category").order("name"),
  ]);
  const auto = (autos ?? []).find((a) => a.id === q.auto) ?? autos?.[0];
  const porCodigo = new Map((catalogo ?? []).map((s) => [s.code, s]));
  const sugerido = q.codigo ? porCodigo.get(q.codigo) : undefined;
  const conf = Number(q.conf ?? 0);
  const alternativas = (q.alt ?? "").split(",").map((c) => porCodigo.get(c)).filter((s): s is NonNullable<typeof s> => !!s && s.code !== q.codigo);
  const link = (codigo: string) => `/mi/talleres?servicio=${codigo}&auto=${auto?.id ?? ""}`;
  const mostrarSugerencia = sugerido && conf >= 65;

  return (
    <Pantalla titulo="¿Qué le pasa a tu auto?" sub="Te ayudamos a encontrar el servicio correcto" nav={navParticular} activo="/mi" atras="/mi">
      <Aviso error={q.e} />

      {mostrarSugerencia ? (
        <div className="rounded-2xl border-2 border-vio-b bg-vio-l p-4">
          <span className="text-[12px] font-bold uppercase tracking-wide text-vio">Sugerencia del asistente · {conf}% de confianza</span>
          <b className="mt-1 block text-[18px]">{sugerido.name}</b>
          {q.razon && <p className="mt-1 text-[14px] text-ink-2">{q.razon}</p>}
          <p className="mt-2 text-[14px] text-muted">Desde {pesos(sugerido.price_min)} hasta {pesos(sugerido.price_max)}, según el taller.</p>
          <div className="mt-3"><BotonLink href={link(sugerido.code)}>Ver talleres y precios</BotonLink></div>
          {(conf < 85 || alternativas.length > 0) && alternativas.length > 0 && (
            <div className="mt-3 text-[14px]">
              <span className="text-muted">¿No es esto? Quizá:</span>
              {alternativas.map((a) => <Link key={a.code} href={link(a.code)} className="ml-2 font-bold text-link">{a.name}</Link>)}
            </div>
          )}
          <p className="mt-3 text-[12px] text-muted">El asistente orienta; el taller confirma al revisar tu auto. Si el trabajo cambia, nunca se cobra sin tu aprobación.</p>
        </div>
      ) : q.codigo ? (
        <Tarjeta className="border-warn-b"><p className="text-[14px] text-warn-ink">No estamos seguros de qué servicio es. Elige el más parecido de la lista o descríbelo con más detalle.</p></Tarjeta>
      ) : null}

      <form action={diagnosticar} className={mostrarSugerencia ? "mt-6" : ""}>
        {(autos ?? []).length > 1 ? (
          <Campo label="Auto">
            <select name="auto" defaultValue={auto?.id} className={input}>
              {(autos ?? []).map((a) => <option key={a.id} value={a.id}>{a.brand} {a.model} {a.year}</option>)}
            </select>
          </Campo>
        ) : <input type="hidden" name="auto" value={auto?.id ?? ""} />}
        <Campo label={mostrarSugerencia ? "¿Quieres describirlo de otra forma?" : "Descríbelo con tus palabras"} ayuda="Ejemplo: rechinan los frenos al detenerme y el pedal se siente suave.">
          <textarea name="descripcion" required minLength={8} maxLength={1000} rows={4} className={`${input} h-auto py-3`} />
        </Campo>
        <BotonEnvio enviando="Analizando…">Analizar con IA</BotonEnvio>
      </form>

      <Titulo>O elige de la lista</Titulo>
      <div className="space-y-2">
        {(catalogo ?? []).map((s) => (
          <Link key={s.code} href={link(s.code)} className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
            <span><b className="block text-[15px]">{s.name}</b><span className="text-[12px] text-muted">{s.category}</span></span>
            <span className="text-[13px] text-ink-2">desde {pesos(s.price_min)}</span>
          </Link>
        ))}
      </div>
    </Pantalla>
  );
}
