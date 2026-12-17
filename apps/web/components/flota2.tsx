import { AiTag, Icon, Logo, Tag } from "./ui";

const filas = [
  { u: "0733", m: "VW Crafter 2023", s: "Servicio 30,000 km", t: "AutoServicio Iztapalapa", h: "Lun 8:00", p: 3900 },
  { u: "0741", m: "VW Crafter 2023", s: "Servicio 30,000 km", t: "AutoServicio Iztapalapa", h: "Lun 8:00", p: 3900 },
  { u: "0219", m: "Nissan NV350 2022", s: "Servicio 30,000 km", t: "Taller Central Iztapalapa", h: "Lun 9:30", p: 3400 },
  { u: "0256", m: "Nissan NV350 2022", s: "Servicio 30,000 km", t: "Taller Central Iztapalapa", h: "Lun 9:30", p: 3400 },
  { u: "0301", m: "Nissan NV350 2021", s: "Servicio 30,000 km", t: "Mecánica Ermita", h: "Lun 11:00", p: 3350 },
];

export function FlotaSolicitudMasiva() {
  const total = 34 * 3580;
  return (
    <div className="flex h-[760px] w-[1180px] overflow-hidden rounded-2xl border border-line bg-surf text-ink shadow-xl">
      <aside className="flex w-56 shrink-0 flex-col gap-1 border-r border-line bg-card p-5">
        <div className="mb-6"><Logo /></div>
        {["Flota", "Solicitudes", "Downtime", "Presupuesto", "Conductores", "Facturas"].map((m, i) => (
          <div key={m} className={`rounded-lg px-3 py-2 text-[14px] font-bold ${i === 1 ? "bg-ind-l text-link" : "text-muted"}`}>{m}</div>
        ))}
      </aside>
      <main className="flex flex-1 flex-col overflow-hidden p-7">
        <div className="text-[13px] text-muted">Solicitudes › Nueva solicitud masiva</div>
        <h1 className="tracking-[-0.02em] text-[30px] font-semibold text-ind-d">Servicio de 30,000 km · 34 unidades</h1>

        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-vio-b bg-vio-l p-4">
          <AiTag>Plan propuesto por IA</AiTag>
          <p className="flex-1 text-[14px]">
            Agrupé las unidades en 3 talleres de Iztapalapa cerca del CEDIS, en turnos de lunes a miércoles antes de las 12:00.
            Downtime estimado: <b>2.1 h por unidad</b> (18% menos que agendarlas una por una).
          </p>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-4">
          {[["Unidades", "34"], ["Talleres", "3"], ["Días", "Lun–Mié"], ["Total congelado", `$${total.toLocaleString("es-MX")}`]].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-line bg-card p-4">
              <div className="text-[13px] text-muted">{k}</div>
              <div className="mt-1 text-[24px] font-bold">{v}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex-1 overflow-hidden rounded-2xl border border-line bg-card">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-ind-l text-[13px] text-ind-d">
              <tr>{["Unidad", "Modelo", "Taller", "Turno", "Precio cerrado", ""].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.u} className="border-t border-line">
                  <td className="px-4 py-3 font-bold">{f.u}</td>
                  <td className="px-4 py-3">{f.m}</td>
                  <td className="px-4 py-3">{f.t}</td>
                  <td className="px-4 py-3">{f.h}</td>
                  <td className="px-4 py-3 font-bold">${f.p.toLocaleString("es-MX")}</td>
                  <td className="px-4 py-3 text-right"><Tag tone="ok"><Icon name="check" size={13} /> Libre</Tag></td>
                </tr>
              ))}
              <tr className="border-t border-line"><td colSpan={6} className="px-4 py-3 text-[13px] text-muted">+ 29 unidades más</td></tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-line bg-card p-4">
          <div className="text-[14px] text-muted">
            Saldo disponible después: <b className="text-ink">$58,280</b> · Los conductores reciben su cita y QR por WhatsApp.
          </div>
          <button className="flex h-11 items-center gap-2 rounded-xl bg-ind px-5 text-[15px] font-bold text-white">
            <Icon name="calendar" size={18} /> Confirmar 34 citas
          </button>
        </div>
      </main>
    </div>
  );
}
