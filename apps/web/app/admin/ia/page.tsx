import { fechaHora } from "@/components/app";
import { Kpi, Panel, Tabla, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

const AGENTES: Record<string, string> = { clasificador: "Diagnóstico (qué servicio necesita)", precios: "Referencia de precios", fotos: "Revisión de fotos", disputas: "Apoyo en disputas", soporte: "Respuestas de soporte" };

/** Qué decidió cada agente de IA, con qué confianza y cuándo pasó a una persona. */
export default async function MonitorIA() {
  await requiereStaff("ia");
  const hace30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data } = await db().from("ai_decisions").select("id, agent, outcome, confidence, escalated, model, created_at, input").gte("created_at", hace30).order("created_at", { ascending: false }).limit(300);
  const lista = data ?? [];
  const prom = lista.length ? Math.round((lista.reduce((s, d) => s + Number(d.confidence ?? 0), 0) / lista.length) * 100) : 0;
  const esc = lista.filter((d) => d.escalated).length;
  const conectada = !!process.env.AI_GATEWAY_API_KEY || !!process.env.VERCEL_OIDC_TOKEN;
  return (
    <ShellAdmin activo="/admin/ia" titulo="Monitor de IA" sub="Últimos 30 días · la IA solo recomienda; nunca cobra ni decide disputas">
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Decisiones" valor={lista.length} />
        <Kpi label="Confianza promedio" valor={`${prom}%`} tono={prom >= 75 ? "ok" : "warn"} />
        <Kpi label="Pasaron a una persona" valor={esc} nota={lista.length ? `${Math.round((esc / lista.length) * 100)}%` : ""} tono={esc ? "warn" : "ok"} />
        <Kpi label="Estado" valor={conectada ? "Conectada" : "Sin conectar"} nota="Claude vía Vercel AI Gateway" tono={conectada ? "ok" : "warn"} />
      </div>
      <Panel titulo="Agentes">
        <ul className="grid gap-2 text-[14px] sm:grid-cols-2">{Object.entries(AGENTES).map(([k, t]) => <li key={k} className="rounded-lg bg-surf px-3 py-2"><b>{t}</b><span className="block text-[12.5px] text-muted">{lista.filter((d) => d.agent === k).length} decisiones</span></li>)}</ul>
      </Panel>
      <div className="mt-4">
        <Tabla columnas={["Fecha", "Agente", "Resultado", "Confianza", "Modelo", "Persona"]} vacio={!lista.length} mensajeVacio="Todavía no hay decisiones de IA. Se registran aquí cuando la IA está conectada.">
          {lista.map((d) => (
            <tr key={d.id}>
              <td className={`${td} whitespace-nowrap`}>{fechaHora(d.created_at)}</td>
              <td className={td}>{AGENTES[d.agent] ?? d.agent}</td>
              <td className={td}>{d.outcome}</td>
              <td className={`${td} cifra`}>{Math.round(Number(d.confidence ?? 0) * 100)}%</td>
              <td className={`${td} text-[12.5px] text-muted`}>{d.model}</td>
              <td className={td}>{d.escalated ? "Sí" : "No"}</td>
            </tr>
          ))}
        </Tabla>
      </div>
    </ShellAdmin>
  );
}
