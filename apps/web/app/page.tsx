import { FlotaDashboard } from "@/components/flota";
import { ClienteCita, ClienteDiagnostico, ClienteInicio, ClientePago, ClienteTalleres, TallerHoy } from "@/components/screens";
import { Logo, Phone } from "@/components/ui";

const cliente = [
  { code: "Cliente · 05", label: "Inicio", el: <ClienteInicio /> },
  { code: "Cliente · 06", label: "Diagnóstico con IA", el: <ClienteDiagnostico /> },
  { code: "Cliente · 09", label: "Talleres disponibles", el: <ClienteTalleres /> },
  { code: "Cliente · 11", label: "Pago protegido", el: <ClientePago /> },
  { code: "Cliente · 12", label: "Cita confirmada", el: <ClienteCita /> },
  { code: "Taller · T09", label: "Tablero del día", el: <TallerHoy /> },
];

export default function Revision() {
  return (
    <main className="mx-auto max-w-[1300px] px-6 py-10">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Logo />
          <h1 className="mt-4 font-serif text-[36px] font-bold leading-tight text-ind-d">Revisión visual · primera tanda</h1>
          <p className="mt-1 max-w-[640px] text-[16px] text-gray-600">
            6 pantallas móviles y el tablero de flota. Datos de ejemplo. Una sola acción principal por pantalla; violeta solo para resultados de IA.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-gray-600">
          Tipografía: <b>Caladea</b> (títulos, equivalente libre de Cambria) y <b>Carlito</b> (texto, equivalente de Calibri)
        </div>
      </header>

      <section className="grid justify-items-center gap-x-8 gap-y-12" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))" }}>
        {cliente.map((s) => (
          <Phone key={s.code} code={s.code} label={s.label}>
            {s.el}
          </Phone>
        ))}
      </section>

      <section className="mt-16">
        <div className="mb-4 text-center">
          <div className="text-[12px] font-bold text-ind">Back office · BB1</div>
          <div className="text-[15px] font-bold text-gray-800">Tablero de flota (web)</div>
        </div>
        <div className="overflow-x-auto pb-4">
          <div className="mx-auto w-fit">
            <FlotaDashboard />
          </div>
        </div>
      </section>
    </main>
  );
}
