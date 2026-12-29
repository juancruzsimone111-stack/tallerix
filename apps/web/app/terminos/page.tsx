import type { Metadata } from "next";
import { SitioFooter, SitioHeader } from "@/components/sitio";

export const metadata: Metadata = { title: "Términos y condiciones · Tallerix" };

// Texto propio de Tallerix. Borrador pendiente de revisión legal antes del lanzamiento comercial.
const SECCIONES: [string, string[]][] = [
  ["Qué es Tallerix", ["Tallerix es una plataforma que conecta a personas, empresas con flota y talleres mecánicos para agendar mantenimiento con precio y tiempo cerrados. Tallerix no repara vehículos: el servicio lo presta el taller, que es responsable de su trabajo."]],
  ["Tu cuenta", ["Entras con tu correo y un código de un solo uso. Eres responsable de lo que se haga desde tu cuenta. Puedes pedir que la borremos desde Perfil.", "Cada tipo de cuenta (particular, empresa, conductor y taller) tiene su propio registro y sus propias pantallas."]],
  ["Precio cerrado", ["El precio y el tiempo que ves al agendar los pone el taller y no cambian. Si al revisar tu vehículo el taller encuentra un trabajo adicional, te lo propone con foto y precio; solo se hace si lo apruebas."]],
  ["Pago protegido", ["Al confirmar la cita, el pago queda retenido por Tallerix y se libera al taller cuando apruebas el trabajo, o 72 horas después de que el taller lo marca como terminado si no respondes. Las empresas pagan con su cuenta corriente o con una tarjeta corporativa autorizada; cada cita la aprueba el gestor de flota."]],
  ["Cancelaciones y cambios", ["Puedes reprogramar o cancelar sin costo hasta 24 horas antes. Con menos de 24 horas se cobra el 10% del servicio. Si no llegas, se cobra como cancelación tardía. Si el taller cancela, se te devuelve todo y el taller recibe una penalización en su calificación."]],
  ["Disputas y garantía", ["Si el trabajo no quedó bien, puedes abrir una disputa con fotos o video antes de aprobar. El taller tiene 72 horas para responder y Tallerix resuelve en las 72 horas siguientes. Si el taller no responde en ese plazo, la disputa se resuelve a favor del cliente y se le devuelve su dinero. Todo trabajo tiene 90 días de garantía desde que lo apruebas, como pide el artículo 77 de la Ley Federal de Protección al Consumidor. La garantía cubre la mano de obra y las refacciones que puso el taller; no cubre desgaste normal, golpes ni trabajos hechos después por otro taller."]],
  ["Talleres", ["El taller se registra con RFC, constancia de situación fiscal, ubicación y fotos del lugar, y Tallerix lo revisa antes de activarlo. Los primeros 30 días no paga comisión; después paga la comisión vigente sobre cada servicio cobrado. El taller factura sus servicios al cliente; Tallerix factura al taller su comisión y las penalizaciones."]],
  ["Uso correcto", ["No se permite usar Tallerix para fraude, suplantación, contenido falso en reseñas o evidencias, ni para contactar a la otra parte con el fin de cobrar fuera de la plataforma. Podemos suspender cuentas que incumplan estos términos."]],
  ["Responsabilidad", ["Tallerix responde por la operación de la plataforma y por el manejo del pago protegido. La calidad y seguridad del trabajo mecánico son responsabilidad del taller que lo realiza."]],
  ["Cambios y contacto", ["Si cambiamos estos términos, te avisaremos antes por correo. Dudas: hola@tallerix.mx. Estos términos se rigen por las leyes de México y los tribunales de la Ciudad de México."]],
];

export default function Terminos() {
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-14 text-[16px] leading-relaxed text-ink-2">
        <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ink">Términos y condiciones</h1>
        <p className="mt-2 text-[14px] text-muted">Última actualización: diciembre de 2026 · Versión preliminar en revisión legal</p>
        {SECCIONES.map(([t, ps]) => (
          <section key={t}>
            <h2 className="mt-8 tracking-[-0.02em] text-[22px] font-semibold text-ink">{t}</h2>
            {ps.map((p, i) => <p key={i} className="mt-2">{p}</p>)}
          </section>
        ))}
      </main>
      <SitioFooter />
    </div>
  );
}
