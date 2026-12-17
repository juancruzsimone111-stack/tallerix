import { AiTag, Icon, Logo, Tag } from "./ui";

const kpis = [
  { label: "Flota disponible", valor: "96.8%", nota: "+0.6 pts vs. noviembre" },
  { label: "En taller ahora", valor: "21", nota: "de 652 unidades" },
  { label: "Servicios del mes", valor: "418", nota: "precio cerrado" },
  { label: "Gasto del mes", valor: "$512,300", nota: "82% del presupuesto" },
];

const unidades = [
  { id: "0412", modelo: "Nissan NV350 2022", estado: "En taller", taller: "Frenos y Suspensión Narvarte", servicio: "Cambio de aceite", regreso: "Hoy 17:40" },
  { id: "0188", modelo: "Nissan NV350 2021", estado: "En taller", taller: "AutoServicio Del Valle", servicio: "Balatas traseras", regreso: "Hoy 18:15" },
  { id: "0733", modelo: "VW Crafter 2023", estado: "Vencido", taller: "—", servicio: "Servicio 30,000 km", regreso: "Agendar" },
  { id: "0221", modelo: "Nissan NV350 2022", estado: "En ruta", taller: "—", servicio: "Próximo en 1,200 km", regreso: "—" },
  { id: "0590", modelo: "Renault Kangoo 2022", estado: "En ruta", taller: "—", servicio: "Próximo en 3,400 km", regreso: "—" },
];

const tono: Record<string, "warn" | "ok" | "err"> = { "En taller": "warn", "En ruta": "ok", Vencido: "err" };

const menu = ["Flota", "Solicitudes", "Downtime", "Presupuesto", "Conductores", "Facturas"];

export function FlotaDashboard() {
  return (
    <div className="flex h-[760px] w-[1180px] overflow-hidden rounded-2xl border border-line bg-surf shadow-xl">
      <aside className="flex w-56 shrink-0 flex-col gap-1 border-r border-line bg-white p-5">
        <div className="mb-6">
          <Logo />
        </div>
        {menu.map((m, i) => (
          <div key={m} className={`rounded-lg px-3 py-2 text-[14px] font-bold ${i === 0 ? "bg-ind-l text-ind" : "text-gray-500"}`}>
            {m}
          </div>
        ))}
        <div className="mt-auto rounded-xl border border-line p-3 text-[12px] text-gray-500">
          <div className="font-bold text-gray-800">Keko Mobility</div>
          Cuenta corriente: <span className="font-bold text-gray-800">$180,000</span>
        </div>
      </aside>

      <main className="flex-1 overflow-hidden p-7">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[13px] text-gray-500">Jueves 17 de diciembre</div>
            <h1 className="font-serif text-[30px] font-bold text-ind-d">Tu flota hoy</h1>
          </div>
          <button className="flex h-11 items-center gap-2 rounded-xl bg-ind px-5 text-[15px] font-bold text-white">
            <Icon name="calendar" size={18} /> Agendar servicios
          </button>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-4">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-2xl border border-line bg-white p-4">
              <div className="text-[13px] text-gray-500">{k.label}</div>
              <div className="mt-1 text-[28px] font-bold text-gray-900">{k.valor}</div>
              <div className="text-[12px] text-gray-500">{k.nota}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-vio-b bg-vio-l p-4">
          <AiTag>Agente predictivo</AiTag>
          <p className="flex-1 text-[14px] text-gray-800">
            34 unidades llegan a su servicio de 30,000 km en las próximas 2 semanas. Agrupándolas en 3 talleres de Iztapalapa el downtime baja ~18%.
          </p>
          <span className="whitespace-nowrap text-[14px] font-bold text-ind">Ver propuesta</span>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-ind-l text-[13px] text-ind-d">
              <tr>
                {["Unidad", "Modelo", "Estado", "Servicio", "Taller", "Regreso"].map((h) => (
                  <th key={h} className="px-4 py-3 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {unidades.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-4 py-3 font-bold">{u.id}</td>
                  <td className="px-4 py-3">{u.modelo}</td>
                  <td className="px-4 py-3"><Tag tone={tono[u.estado]}>{u.estado}</Tag></td>
                  <td className="px-4 py-3">{u.servicio}</td>
                  <td className="px-4 py-3 text-gray-600">{u.taller}</td>
                  <td className={`px-4 py-3 font-bold ${u.regreso === "Agendar" ? "text-ind" : ""}`}>{u.regreso}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
