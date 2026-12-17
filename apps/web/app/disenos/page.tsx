import { requiereAdminTallerix } from "@/lib/sesion";
export const dynamic = "force-dynamic";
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

export default async function Revision() {
  await requiereAdminTallerix(); // Galería interna de diseño: solo equipo Tallerix

  return (
    <main className="mx-auto max-w-[1300px] px-6 py-10" data-theme="light">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Logo />
          <h1 className="mt-4 tracking-[-0.02em] text-[36px] font-semibold leading-tight text-ind-d">Revisión visual · modo claro y oscuro</h1>
          <p className="mt-1 max-w-[640px] text-[16px] text-gray-600">
            Cada pantalla en modo claro (Opción B, banda índigo) y modo oscuro (Opción C, índigo profundo). La app sigue el modo del celular y se puede cambiar en Perfil. Datos de ejemplo.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-gray-600">
          Tipografía: <b>Caladea</b> (títulos, equivalente libre de Cambria) y <b>Carlito</b> (texto, equivalente de Calibri)
        </div>
      </header>

      {cliente.map((s) => (
        <section key={s.code} className="mb-14">
          <div className="mb-4 text-center">
            <div className="text-[12px] font-bold text-[#4F46E5]">{s.code}</div>
            <div className="text-[18px] font-bold text-[#111827]">{s.label}</div>
          </div>
          <div className="flex flex-wrap justify-center gap-10">
            <div data-theme="light">
              <Phone code="Modo claro" label="Opción B" top={s.code === "Cliente · 05" ? "var(--color-band)" : undefined}>
                {s.el}
              </Phone>
            </div>
            <div data-theme="dark">
              <Phone code="Modo oscuro" label="Opción C" top={s.code === "Cliente · 05" ? "var(--color-band)" : undefined}>
                {s.el}
              </Phone>
            </div>
          </div>
        </section>
      ))}

      <section className="mt-16">
        <div className="mb-4 text-center">
          <div className="text-[12px] font-bold text-ind">Back office · BB1</div>
          <div className="text-[15px] font-bold text-gray-800">Tablero de flota (web)</div>
        </div>
        <div className="flex flex-col gap-10 overflow-x-auto pb-4">
          <div className="mx-auto w-fit" data-theme="light">
            <FlotaDashboard />
          </div>
          <div className="mx-auto w-fit" data-theme="dark">
            <FlotaDashboard />
          </div>
        </div>
      </section>
    </main>
  );
}
