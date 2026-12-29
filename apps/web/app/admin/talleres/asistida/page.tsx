import { Aviso } from "@/components/app";
import { Panel, btn, campo } from "@/components/backoffice";
import { requiereStaff } from "@/lib/staff";
import { SITIO } from "@/lib/stripe";
import { altaAsistida } from "../../actions";
import { ShellAdmin } from "../../shell";

const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">{t}</span>{children}</label>;

/** T3 · Alta asistida: el equipo llena los datos en una llamada y el taller solo confirma, pone el pin y sube fotos. */
export default async function AltaAsistida({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; link?: string; tel?: string }> }) {
  await requiereStaff("talleres");
  const q = await searchParams;
  const link = q.link ? `${SITIO}/entrar?destino=${encodeURIComponent(q.link)}` : null;
  return (
    <ShellAdmin activo="/admin/talleres" titulo="Alta asistida de taller" sub="Llena los datos con el taller por teléfono o WhatsApp; el taller solo confirma">
      <Aviso error={q.e} ok={q.ok} />
      {link && (
        <Panel titulo="Link listo para el taller">
          <p className="break-all font-mono text-[13px]">{link}</p>
          <p className="mt-2 flex gap-3 text-[14px]">
            {q.tel && <a target="_blank" rel="noreferrer" className="font-semibold text-link" href={`https://wa.me/52${q.tel}?text=${encodeURIComponent(`Hola, ya dejamos listo el alta de tu taller en Tallerix. Entra con tu correo, revisa los datos, pon el punto en el mapa y sube las fotos: ${link}`)}`}>Mandar por WhatsApp</a>}
            <span className="text-muted">También se lo mandamos por correo.</span>
          </p>
        </Panel>
      )}
      <form action={altaAsistida} className="mt-4 grid max-w-3xl gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2">
        <L t="Correo del dueño *"><input name="correo" type="email" required className={campo} /></L>
        <L t="Teléfono o WhatsApp (10 dígitos) *"><input name="telefono" required inputMode="tel" className={campo} /></L>
        <L t="Nombre del responsable *"><input name="nombre" required className={campo} /></L>
        <L t="Nombre comercial del taller *"><input name="taller" required className={campo} /></L>
        <L t="Razón social"><input name="razon" className={campo} /></L>
        <L t="RFC *"><input name="rfc" required minLength={12} maxLength={13} className={`${campo} uppercase`} /></L>
        <div className="sm:col-span-2"><L t="Dirección *"><input name="direccion" required className={campo} /></L></div>
        <p className="text-[13px] text-muted sm:col-span-2">El taller entra con su correo y encuentra el formulario lleno. Solo confirma la ubicación en el mapa, sube la constancia fiscal y las fotos, y envía a revisión.</p>
        <div className="sm:col-span-2"><button className={btn}>Generar link y avisar al taller</button></div>
      </form>
    </ShellAdmin>
  );
}
