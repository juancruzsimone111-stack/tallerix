import { Aviso } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonEnvio } from "@/components/boton-envio";
import { ElegirUbicacion } from "@/components/mapa";
import { SitioHeader } from "@/components/sitio";
import { requiereUsuario } from "@/lib/sesion";
import { registrarTaller } from "../actions";

export const metadata = { title: "Registrar taller · Tallerix" };
const campo = "h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none placeholder:text-faint focus:border-ink focus:ring-2 focus:ring-ink/10";

export default async function RegistroTaller({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requiereUsuario();
  const q = await searchParams;
  const e = q.e;
  const marca = (k: string) => (e === `campo_${k}` ? " !border-err ring-2 ring-err/15" : "");
  const L = ({ t, children, ancho }: { t: string; children: React.ReactNode; ancho?: boolean }) => (
    <label className={`block${ancho ? " sm:col-span-2" : ""}`}><span className="mb-1.5 block text-[14px] font-bold text-ink-2">{t}</span>{children}</label>
  );
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <p className="cifra text-[12px] uppercase tracking-[0.08em] text-muted">Alta de taller · {u.email}</p>
        <h1 className="mt-1 tracking-[-0.02em] text-[34px] font-semibold text-ink">Registra tu taller</h1>
        <p className="mt-2 text-ink-2">Tallerix revisa tus datos, tu ubicación y las fotos del lugar en 1 a 2 días hábiles. Ya aprobado, cargas tus servicios, precios y horarios desde tu menú. Los primeros 30 días no pagas comisión.</p>
        <form action={registrarTaller} className="mt-8 space-y-6">
          <Aviso error={e} />
          <section className="grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
            <h2 className="text-[18px] font-bold sm:col-span-2">Responsable</h2>
            <L t="Tu nombre *"><input name="nombre" required defaultValue={q.v_nombre ?? u.nombre ?? ""} autoComplete="name" className={`${campo}${marca("nombre")}`} /></L>
            <L t="Teléfono o WhatsApp (10 dígitos) *"><input name="telefono" defaultValue={q.v_telefono} type="tel" inputMode="tel" required autoComplete="tel" className={`${campo}${marca("telefono")}`} /></L>
          </section>
          <section className="grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
            <h2 className="text-[18px] font-bold sm:col-span-2">Datos fiscales</h2>
            <L t="Nombre comercial del taller *"><input name="taller" required defaultValue={q.v_taller} minLength={3} className={`${campo}${marca("taller")}`} /></L>
            <L t="Razón social"><input name="razon" defaultValue={q.v_razon} className={campo} placeholder="Como aparece en tu constancia" /></L>
            <L t="RFC *"><input name="rfc" required minLength={12} maxLength={13} defaultValue={q.v_rfc} className={`${campo} uppercase${marca("rfc")}`} /></L>
            <div className="sm:col-span-2">
              <CampoArchivos name="csf" bucket="documentos" carpeta="csf" acepta="application/pdf,image/*" max={1} requerido etiqueta="Constancia de situación fiscal (PDF)" />
              <CampoArchivos name="adjuntos" bucket="documentos" carpeta="taller" acepta="application/pdf,image/*" max={4} etiqueta="Otros documentos (opcional)" ayuda="Comprobante de domicilio, identificación del representante u otros." />
            </div>
          </section>
          <section className="rounded-xl border border-line bg-card p-6 sm:p-8">
            <h2 className="text-[18px] font-bold">Ubicación</h2>
            <p className="mb-4 mt-1 text-[14px] text-muted">Es la que verán los clientes para llegar. Confírmala poniendo el punto en la entrada.</p>
            <ElegirUbicacion direccionInicial={q.v_direccion ?? ""} />
          </section>
          <section className="rounded-xl border border-line bg-card p-6 sm:p-8">
            <h2 className="text-[18px] font-bold">Horario y bahías</h2>
            <p className="mb-4 mt-1 text-[14px] text-muted">Con esto calculamos cuántas citas puedes recibir a la vez. Lo cambias cuando quieras en Horarios.</p>
            <div className="mb-3 flex flex-wrap gap-2">
              {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d, i) => (
                <label key={d} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[14px] has-[:checked]:border-ink has-[:checked]:bg-surf">
                  <input type="checkbox" name="dias" value={i} defaultChecked={i >= 1 && i <= 6} className="accent-[#0E1726]" />{d}
                </label>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <L t="Abre"><input name="abre" type="time" defaultValue="09:00" className={campo} /></L>
              <L t="Cierra"><input name="cierra" type="time" defaultValue="18:00" className={campo} /></L>
              <L t="Bahías (autos a la vez)"><input name="bahias" type="number" min={1} max={20} defaultValue={2} className={campo} /></L>
            </div>
          </section>
          <section className="rounded-xl border border-line bg-card p-6 sm:p-8">
            <h2 className="text-[18px] font-bold">Fotos del lugar</h2>
            <p className="mb-4 mt-1 text-[14px] text-muted">Revisamos que el taller cumpla condiciones básicas: espacio, limpieza y bahías para los servicios que ofreces. Si dices que haces 4 servicios a la vez, deben verse 4 lugares.</p>
            <CampoArchivos name="fotos_exterior" carpeta="taller-exterior" acepta="image/*" max={3} requerido etiqueta="Fachada y entrada" />
            <CampoArchivos name="fotos_interior" carpeta="taller-interior" acepta="image/*" max={6} requerido etiqueta="Área de trabajo y bahías" />
            <CampoArchivos name="fotos_equipo" carpeta="taller-equipo" acepta="image/*" max={4} etiqueta="Equipo (elevadores, alineadora, escáner)" />
          </section>
          <BotonEnvio enviando="Enviando…">Enviar mi taller a revisión</BotonEnvio>
        </form>
      </main>
    </div>
  );
}
