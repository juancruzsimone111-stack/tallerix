import { fechaHora } from "@/components/app";
import { Tabla, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { ShellAdmin } from "../shell";

const TIPO: Record<string, string> = { flota: "Flota", taller: "Taller", conductor: "Particular", prensa: "Prensa", otro: "Otro" };

export default async function Contactos() {
  await requiereAdminTallerix();
  const { data } = await db().from("contact_leads").select("*").order("created_at", { ascending: false }).limit(300);
  return (
    <ShellAdmin activo="/admin/contactos" titulo="Contactos de la web" sub={`${data?.length ?? 0} mensajes`}>
      <Tabla columnas={["Fecha", "Tipo", "Persona", "Empresa", "Mensaje"]} vacio={!data?.length}>
        {(data ?? []).map((c) => (
          <tr key={c.id}>
            <td className={td}>{fechaHora(c.created_at)}</td>
            <td className={td}>{TIPO[c.kind]}{c.fleet_size ? <span className="block text-[12px] text-muted">{c.fleet_size}</span> : null}</td>
            <td className={td}><b className="block">{c.name}</b><a href={`mailto:${c.email}`} className="text-[13px] text-link">{c.email}</a>{c.phone ? <span className="block text-[13px] text-muted">{c.phone}</span> : null}</td>
            <td className={td}>{c.company ?? "—"}</td>
            <td className={`${td} max-w-md whitespace-pre-wrap text-[13px]`}>{c.message}</td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
