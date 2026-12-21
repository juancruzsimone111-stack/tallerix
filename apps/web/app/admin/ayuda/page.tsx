import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { borrarAyuda, guardarAyuda } from "../actions";
import { ShellAdmin } from "../shell";

export const AUDIENCIAS: Record<string, string> = { todos: "Todos", cliente: "Particulares", empresa: "Gestores de flota", conductor: "Conductores", taller: "Talleres", tallerix: "Equipo Tallerix" };

export default async function AyudaAdmin({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; editar?: string }> }) {
  await requiereStaff("ayuda");
  const q = await searchParams;
  const { data } = await db().from("help_articles").select("*").order("audience").order("kind").order("position");
  const editar = (data ?? []).find((a) => a.id === q.editar);
  return (
    <ShellAdmin activo="/admin/ayuda" titulo="Instructivos y preguntas frecuentes" sub="Lo que ve cada tipo de usuario en Ayuda, dentro de la app y del back office">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Tabla fija columnas={["Para", "Tipo", "Título", "Orden", ""]} vacio={!data?.length}>
          {(data ?? []).map((a) => (
            <tr key={a.id} className={a.active ? "" : "opacity-50"}>
              <td className={td}>{AUDIENCIAS[a.audience]}</td>
              <td className={td}>{a.kind === "guia" ? "Instructivo" : "Pregunta"}</td>
              <td className={td}><b>{a.title}</b></td>
              <td className={td}>{a.position}</td>
              <td className={td}><div className="flex gap-2"><a href={`/admin/ayuda?editar=${a.id}`} className={btn2}>Editar</a><form action={borrarAyuda}><input type="hidden" name="id" value={a.id} /><button className={btnPeligro}>Borrar</button></form></div></td>
            </tr>
          ))}
        </Tabla>
        <Panel titulo={editar ? "Editar" : "Nuevo"}>
          <form action={guardarAyuda} key={editar?.id ?? "nuevo"} className="space-y-3">
            <input type="hidden" name="id" value={editar?.id ?? ""} />
            <div className="grid grid-cols-2 gap-2">
              <select name="audiencia" defaultValue={editar?.audience ?? "todos"} className={campo}>{Object.entries(AUDIENCIAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              <select name="tipo" defaultValue={editar?.kind ?? "faq"} className={campo}><option value="faq">Pregunta frecuente</option><option value="guia">Instructivo paso a paso</option></select>
            </div>
            <input name="titulo" required defaultValue={editar?.title ?? ""} placeholder="Título o pregunta" className={campo} />
            <textarea name="cuerpo" required rows={10} defaultValue={editar?.body ?? ""} placeholder={"Respuesta o pasos. Para pasos usa una línea por paso empezando con 1., 2., 3."} className={`${campo} h-auto py-2`} />
            <div className="grid grid-cols-2 gap-2">
              <input name="orden" type="number" defaultValue={editar?.position ?? 0} className={campo} aria-label="Orden" />
              <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="activo" defaultChecked={editar?.active ?? true} className="h-5 w-5 accent-[#0E1726]" />Publicado</label>
            </div>
            <BotonEnvio enviando="Guardando…">Guardar</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellAdmin>
  );
}
