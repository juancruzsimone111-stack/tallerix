import { Aviso } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonEnvio } from "@/components/boton-envio";
import { SitioHeader } from "@/components/sitio";
import { requiereUsuario } from "@/lib/sesion";
import { registrarEmpresa } from "../actions";

export const metadata = { title: "Registrar empresa · Tallerix" };
const campo = "h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none placeholder:text-faint focus:border-ink focus:ring-2 focus:ring-ink/10";
const REGIMENES = ["601 · General de Ley Personas Morales", "603 · Personas Morales con Fines no Lucrativos", "612 · Personas Físicas con Actividades Empresariales", "626 · Régimen Simplificado de Confianza"];

export default async function RegistroEmpresa({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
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
      <main className="mx-auto max-w-2xl px-5 py-12">
        <p className="cifra text-[12px] uppercase tracking-[0.08em] text-muted">Alta de empresa · {u.email}</p>
        <h1 className="mt-1 tracking-[-0.02em] text-[34px] font-semibold text-ink">Registra tu empresa</h1>
        <p className="mt-2 text-ink-2">Quedas como gestor de flota. Después cargas tus unidades e invitas a tus conductores con un código.</p>
        <form action={registrarEmpresa} className="mt-8 space-y-6">
          <Aviso error={e} />
          <section className="grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
            <h2 className="text-[18px] font-bold sm:col-span-2">Tus datos</h2>
            <L t="Tu nombre *"><input name="nombre" required defaultValue={q.v_nombre ?? u.nombre ?? ""} autoComplete="name" className={`${campo}${marca("nombre")}`} /></L>
            <L t="Teléfono (10 dígitos) *"><input name="telefono" defaultValue={q.v_telefono} type="tel" inputMode="tel" required autoComplete="tel" className={`${campo}${marca("telefono")}`} placeholder="55 1234 5678" /></L>
          </section>
          <section className="grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
            <h2 className="text-[18px] font-bold sm:col-span-2">Datos fiscales de la empresa</h2>
            <L t="Razón social *" ancho><input name="razon" required defaultValue={q.v_razon} minLength={3} autoComplete="organization" className={`${campo}${marca("razon")}`} placeholder="Como aparece en tu constancia fiscal" /></L>
            <L t="RFC *"><input name="rfc" required defaultValue={q.v_rfc} minLength={12} maxLength={13} className={`${campo} uppercase${marca("rfc")}`} placeholder="12 o 13 caracteres" /></L>
            <L t="Código postal fiscal"><input name="cp" defaultValue={q.v_cp} inputMode="numeric" maxLength={5} className={campo} placeholder="5 dígitos" /></L>
            <L t="Régimen fiscal" ancho><select name="regimen" className={campo} defaultValue={q.v_regimen ?? ""}><option value="">Elegir…</option>{REGIMENES.map((r) => <option key={r}>{r}</option>)}</select></L>
            <div className="sm:col-span-2">
              <CampoArchivos name="csf" bucket="documentos" carpeta="csf" acepta="application/pdf,image/*" max={1} etiqueta="Constancia de situación fiscal (PDF) · puedes subirla después, antes de tu primera recarga" ayuda="Descárgala del SAT. La usamos para validar la empresa." />
              <CampoArchivos name="adjuntos" bucket="documentos" carpeta="empresa" acepta="application/pdf,image/*" max={4} etiqueta="Otros documentos (opcional)" ayuda="Acta constitutiva, poder del representante u otros." />
            </div>
            <L t="¿Cuántas unidades tiene tu flota?" ancho>
              <select name="flota" className={campo} defaultValue="1 a 10 unidades"><option>1 a 10 unidades</option><option>11 a 50 unidades</option><option>51 a 200 unidades</option><option>Más de 200 unidades</option></select>
            </L>
          </section>
          <p className="text-[13px] text-muted">Las citas de tus conductores esperan tu aprobación. Antes de aprobar la primera, carga saldo en la cuenta corriente o registra una tarjeta corporativa.</p>
          <BotonEnvio enviando="Creando cuenta…">Crear cuenta de empresa</BotonEnvio>
        </form>
      </main>
    </div>
  );
}
