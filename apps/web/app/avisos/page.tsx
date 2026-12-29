import { Pantalla, Vacio, fechaHora, navEmpresa, navParticular, navTaller } from "@/components/app";
import { avisosDe } from "@/lib/avisos-envio";
import { requiereUsuario } from "@/lib/sesion";
import { abrirAviso, marcarTodosLeidos } from "./actions";

export default async function Avisos() {
  const u = await requiereUsuario();
  const lista = await avisosDe(u.id, 80).catch(() => []);
  const nav = u.talleres.length ? navTaller : u.empresas.length ? navEmpresa : u.autosPropios ? navParticular : undefined;
  const sinLeer = lista.filter((a) => !a.leido_at).length;
  return (
    <Pantalla titulo="Avisos" sub={sinLeer ? `${sinLeer} sin leer` : "Todo leído"} nav={nav} activo="/avisos" atras={nav?.[0]?.href}>
      {sinLeer > 0 && <form action={marcarTodosLeidos} className="mb-3 text-right"><button className="text-[14px] font-semibold text-link">Marcar todo como leído</button></form>}
      {!lista.length ? <Vacio>Aquí verás tus citas nuevas, cambios, pagos y reportes.</Vacio> : (
        <ul className="space-y-2">
          {lista.map((a) => (
            <li key={a.id}>
              <form action={abrirAviso}>
                <input type="hidden" name="id" value={a.id} />
                <button className={`w-full rounded-2xl border px-4 py-3 text-left ${a.leido_at ? "border-line bg-card" : "border-ink/20 bg-card shadow-[inset_3px_0_0_var(--color-senal)]"}`}>
                  <span className="flex items-start justify-between gap-3"><b className="text-[15px]">{a.titulo}</b><span className="shrink-0 text-[12px] text-muted">{fechaHora(a.created_at)}</span></span>
                  <span className="mt-0.5 block text-[14px] text-ink-2">{a.cuerpo}</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-center text-[13px] text-muted">¿Quieres recibirlos también por correo o WhatsApp? <a href="/perfil" className="font-semibold text-link">Elígelo en tu perfil</a>.</p>
    </Pantalla>
  );
}
