import { requiereAdminTallerix } from "@/lib/sesion";
export const dynamic = "force-dynamic";
import { FlotaSolicitudMasiva } from "@/components/flota2";
import { ClienteCalificacion, ClienteTerminado, ConductorWhatsapp, TallerAltaCatalogo, TallerAltaFiscal, TallerAltaFotos, TallerEvidencia } from "@/components/screens2";
import { Logo, Phone } from "@/components/ui";

const pantallas = [
  { code: "Taller · T02", label: "Alta: datos fiscales", el: <TallerAltaFiscal /> },
  { code: "Taller · T03", label: "Alta: fotos del local", el: <TallerAltaFotos /> },
  { code: "Taller · T04", label: "Alta: servicios y precios", el: <TallerAltaCatalogo /> },
  { code: "Taller · T12", label: "Subir evidencia y cerrar", el: <TallerEvidencia /> },
  { code: "Cliente · 14", label: "Trabajo terminado: 24 h para aprobar", el: <ClienteTerminado /> },
  { code: "Cliente · 15", label: "Calificación", el: <ClienteCalificacion /> },
];

export default async function Tanda2() {
  await requiereAdminTallerix(); // Galería interna de diseño: solo equipo Tallerix

  return (
    <main className="mx-auto max-w-[1300px] px-6 py-10" data-theme="light">
      <Logo />
      <h1 className="mt-4 tracking-[-0.02em] text-[36px] font-semibold leading-tight text-ind-d">Revisión visual · segunda tanda</h1>
      <p className="mt-1 max-w-[680px] text-[16px] text-muted">
        Alta del taller, cierre con evidencia, aprobación del cliente, aviso al conductor por WhatsApp y solicitud masiva de flota. Datos de ejemplo.
      </p>

      {pantallas.map((s) => (
        <section key={s.code} className="mt-14">
          <div className="mb-4 text-center">
            <div className="text-[12px] font-bold text-[#4F46E5]">{s.code}</div>
            <div className="text-[18px] font-bold text-[#111827]">{s.label}</div>
          </div>
          <div className="flex flex-wrap justify-center gap-10">
            <div data-theme="light"><Phone code="Modo claro" label="Opción B">{s.el}</Phone></div>
            <div data-theme="dark"><Phone code="Modo oscuro" label="Opción C">{s.el}</Phone></div>
          </div>
        </section>
      ))}

      <section className="mt-14">
        <div className="mb-4 text-center">
          <div className="text-[12px] font-bold text-[#4F46E5]">Conductor Keko</div>
          <div className="text-[18px] font-bold text-[#111827]">Aviso por WhatsApp (respeta el diseño de WhatsApp)</div>
        </div>
        <div className="flex justify-center">
          <Phone code="WhatsApp" label="Cita, QR y recordatorio" top="#075E54"><ConductorWhatsapp /></Phone>
        </div>
      </section>

      <section className="mt-16">
        <div className="mb-4 text-center">
          <div className="text-[12px] font-bold text-[#4F46E5]">Back office · BB4</div>
          <div className="text-[18px] font-bold text-[#111827]">Solicitud masiva de flota</div>
        </div>
        <div className="flex flex-col gap-10 overflow-x-auto pb-4">
          <div className="mx-auto w-fit" data-theme="light"><FlotaSolicitudMasiva /></div>
          <div className="mx-auto w-fit" data-theme="dark"><FlotaSolicitudMasiva /></div>
        </div>
      </section>
    </main>
  );
}
