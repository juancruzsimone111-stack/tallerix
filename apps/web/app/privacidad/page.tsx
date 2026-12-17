import type { Metadata } from "next";
import { SitioFooter, SitioHeader } from "@/components/sitio";

export const metadata: Metadata = { title: "Aviso de privacidad · Tallerix" };

// Borrador de aviso de privacidad integral (LFPDPPP). Pendiente de revisión legal antes del lanzamiento comercial.
export default function Privacidad() {
  const h = "mt-8 tracking-[-0.02em] text-[22px] font-semibold text-ind-d";
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-14 text-[16px] leading-relaxed text-ink-2">
        <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ind-d">Aviso de privacidad</h1>
        <p className="mt-2 text-[14px] text-muted">Última actualización: diciembre de 2026</p>

        <h2 className={h}>Responsable</h2>
        <p>Tallerix, con domicilio en la Ciudad de México, es responsable del tratamiento de tus datos personales. Contacto: <a className="font-bold text-link" href="mailto:hola@tallerix.mx">hola@tallerix.mx</a>.</p>

        <h2 className={h}>Datos que recabamos</h2>
        <p>Nombre, correo electrónico, teléfono, datos de tu empresa o taller (razón social, RFC, dirección), datos de los vehículos (marca, modelo, placas, kilometraje), información de las citas y fotografías de los servicios. No recabamos datos personales sensibles.</p>

        <h2 className={h}>Para qué los usamos</h2>
        <p>Finalidades necesarias: crear y administrar tu cuenta; agendar, dar seguimiento y cobrar los servicios; proteger el pago hasta su aprobación; atender garantías, disputas y aclaraciones; emitir facturas; y enviarte avisos sobre tus citas. Finalidades secundarias: responder solicitudes de contacto y enviarte información comercial de Tallerix. Puedes negarte a las secundarias escribiendo a hola@tallerix.mx.</p>

        <h2 className={h}>Con quién los compartimos</h2>
        <p>Con el taller que realiza tu servicio (lo necesario para atenderte), con proveedores que nos dan servicios de infraestructura, cobro, correo y mensajería bajo obligaciones de confidencialidad, y con autoridades cuando la ley lo requiera.</p>

        <h2 className={h}>Tus derechos ARCO</h2>
        <p>Puedes acceder, rectificar, cancelar u oponerte al uso de tus datos, así como revocar tu consentimiento, enviando una solicitud a hola@tallerix.mx con tu nombre, el derecho que quieres ejercer y una identificación. Respondemos en un máximo de 20 días hábiles.</p>

        <h2 className={h}>Cookies</h2>
        <p>Usamos cookies necesarias para mantener tu sesión y tus preferencias de apariencia. No usamos cookies de publicidad.</p>

        <h2 className={h}>Cambios</h2>
        <p>Publicaremos cualquier cambio a este aviso en esta página.</p>
      </main>
      <SitioFooter />
    </div>
  );
}
