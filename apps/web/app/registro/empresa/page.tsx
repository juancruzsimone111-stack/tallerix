import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { SitioHeader } from "@/components/sitio";
import { requiereUsuario } from "@/lib/sesion";
import { registrarEmpresa } from "../actions";

export const metadata = { title: "Registrar empresa · Tallerix" };
const campo = "h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none placeholder:text-faint focus:border-ink focus:ring-2 focus:ring-ink/10";

export default async function RegistroEmpresa({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requiereUsuario();
  const q = await searchParams;
  const e = q.e;
  const marca = (k: string) => (e === `campo_${k}` ? " !border-err ring-2 ring-err/15" : "");
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-2xl px-5 py-12">
        <p className="cifra text-[12px] uppercase tracking-[0.08em] text-muted">Paso 2 de 2</p>
        <h1 className="mt-1 tracking-[-0.02em] text-[34px] font-semibold text-ind-d">Registra tu empresa</h1>
        <p className="mt-2 text-ink-2">Quedas como administrador. Después puedes invitar a tu equipo y a tus conductores.</p>
        <form action={registrarEmpresa} className="mt-8 grid gap-4 rounded-xl border border-line bg-card p-6 sm:grid-cols-2 sm:p-8">
          <div className="sm:col-span-2"><Aviso error={e} /></div>
          <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Tu nombre *</span><input name="nombre" required defaultValue={q.v_nombre ?? u.nombre ?? ""} autoComplete="name" className={`${campo}${marca("nombre")}`} /></label>
          <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Razón social *</span><input name="razon" required defaultValue={q.v_razon} minLength={3} autoComplete="organization" className={`${campo}${marca("razon")}`} placeholder="Mi Empresa S.A. de C.V." /></label>
          <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">RFC</span><input name="rfc" defaultValue={q.v_rfc} maxLength={13} className={`${campo} uppercase${marca("rfc")}`} placeholder="Opcional, para facturar" /></label>
          <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Teléfono (10 dígitos) *</span><input name="telefono" defaultValue={q.v_telefono} type="tel" inputMode="tel" required autoComplete="tel" className={`${campo}${marca("telefono")}`} placeholder="55 1234 5678" /></label>
          <label className="block sm:col-span-2"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">¿Cuántas unidades tiene tu flota?</span>
            <select name="flota" className={campo} defaultValue="1 a 10 unidades"><option>1 a 10 unidades</option><option>11 a 50 unidades</option><option>51 a 200 unidades</option><option>Más de 200 unidades</option></select></label>
          <p className="text-[13px] text-muted sm:col-span-2">Tu cuenta corriente empieza en $0. Para agendar, carga saldo desde el back office con una transferencia SPEI.</p>
          <div className="sm:col-span-2"><BotonEnvio enviando="Creando cuenta…">Crear cuenta de empresa</BotonEnvio></div>
        </form>
      </main>
    </div>
  );
}
