import type { Metadata } from "next";
import { SitioFooter, SitioHeader } from "@/components/sitio";

export const metadata: Metadata = { title: "Aviso de privacidad · Tallerix" };

// Aviso de privacidad integral, texto propio de Tallerix (Ley Federal de Protección de Datos Personales en Posesión de los Particulares).
// Versión para el MVP: pendiente de revisión del abogado (domicilio completo y razón social definitiva).
const SECCIONES: [string, (string | string[])[]][] = [
  ["1. Quién es responsable de tus datos", [
    "Tallerix (en adelante, “Tallerix”, “nosotros”), con domicilio en la Ciudad de México, es responsable del uso y protección de tus datos personales. Para cualquier tema de privacidad escríbenos a hola@tallerix.mx.",
  ]],
  ["2. Qué datos recabamos", [
    "Según cómo uses Tallerix, podemos tratar:",
    [
      "Identificación y contacto: nombre, correo electrónico y teléfono.",
      "Cuenta y uso: fecha de alta, aceptación de términos, preferencias de avisos y la actividad dentro de la plataforma (citas, aprobaciones, reportes, calificaciones).",
      "Vehículos: marca, modelo, año, placas, número de serie (VIN), kilometraje e historial de servicios.",
      "Ubicación: la dirección y el punto en el mapa del taller; y, solo si lo autorizas en tu teléfono, tu ubicación aproximada para mostrarte talleres cercanos. No guardamos tu ubicación en segundo plano.",
      "Fotos, videos y textos que subes en citas, reportes, disputas, garantías y reseñas.",
      "Datos fiscales: razón social, RFC, régimen, código postal fiscal y constancia de situación fiscal (empresas y talleres).",
      "Datos de pago: el estado y el monto de cada pago. Los números de tarjeta los recibe y guarda directamente nuestro procesador de pagos; Tallerix no los ve ni los almacena.",
      "Datos técnicos: tipo de dispositivo y navegador, dirección IP, páginas visitadas y errores de la aplicación.",
    ],
    "No pedimos datos personales sensibles. Te pedimos no incluir información de salud, creencias u otros datos sensibles en fotos, mensajes o reseñas.",
  ]],
  ["3. Para qué usamos tus datos", [
    "Finalidades necesarias para darte el servicio:",
    [
      "Crear y administrar tu cuenta y verificar tu identidad con un código enviado a tu correo.",
      "Agendar, reprogramar, cancelar y dar seguimiento a tus citas, y avisarte de cada cambio.",
      "Retener el pago y liberarlo al taller cuando apruebas el trabajo; procesar reembolsos y penalizaciones.",
      "Atender reportes, disputas y garantías, revisando las evidencias de ambas partes.",
      "Validar talleres y empresas (datos fiscales, ubicación y fotos del lugar) antes de activarlos.",
      "Emitir facturas de comisiones y penalizaciones, y cumplir obligaciones fiscales y legales.",
      "Prevenir fraude, abuso y uso indebido de la plataforma, y mantenerla segura.",
    ],
    "Finalidades adicionales (puedes negarte sin que afecte el servicio):",
    [
      "Enviarte novedades, encuestas de satisfacción y promociones de Tallerix.",
      "Generar estadísticas de uso para mejorar la plataforma, de forma agregada.",
    ],
    "Para negarte a las finalidades adicionales, escribe a hola@tallerix.mx o desactiva los avisos opcionales en tu Perfil.",
  ]],
  ["4. Con quién compartimos tus datos", [
    "Compartimos solo lo necesario para cada finalidad:",
    [
      "Con el taller que atiende tu cita: tu nombre, teléfono y los datos del vehículo y del servicio.",
      "Con tu empresa, si eres conductor de una flota: las citas, órdenes de trabajo y gastos de las unidades a tu cargo.",
      "Con el cliente o la empresa que contrata al taller: el nombre, dirección, teléfono y fotos públicas del taller.",
      "Con proveedores que nos ayudan a operar, bajo contrato y confidencialidad: procesamiento de pagos, alojamiento y base de datos, envío de correos, facturación electrónica, analítica y monitoreo de errores, y asistentes de inteligencia artificial que ayudan a sugerir diagnósticos y precios. Algunos de estos proveedores están fuera de México.",
      "Con autoridades, cuando una ley o una orden lo exija.",
    ],
    "Las transferencias a talleres, empresas y autoridades descritas aquí no requieren tu consentimiento porque son necesarias para cumplir el servicio que contratas o una obligación legal. No vendemos tus datos.",
  ]],
  ["5. Tus derechos (ARCO) y cómo ejercerlos", [
    "Tienes derecho a Acceder a tus datos, Rectificarlos si son incorrectos, Cancelarlos cuando ya no sean necesarios y Oponerte a su uso para fines específicos. También puedes revocar tu consentimiento.",
    "Envía tu solicitud a hola@tallerix.mx con: tu nombre y el correo de tu cuenta; una copia de tu identificación (o la de tu representante y el documento que lo acredite); el derecho que quieres ejercer y los datos a los que se refiere; y cualquier documento que ayude a ubicarlos.",
    "Te respondemos en un máximo de 20 días hábiles y, si procede, lo aplicamos en los 15 días hábiles siguientes. Puedes borrar tu cuenta tú mismo desde Perfil; algunos datos de citas y pagos se conservan bloqueados el tiempo que exige la ley fiscal.",
  ]],
  ["6. Cómo limitar el uso de tus datos", [
    "Puedes cambiar tus preferencias de avisos en Perfil y pedirnos que te incluyamos en nuestra lista de exclusión escribiendo a hola@tallerix.mx.",
  ]],
  ["7. Cookies y tecnologías similares", [
    "Usamos cookies necesarias para mantener tu sesión, recordar tu última pantalla, tu aceptación de términos y tu apariencia (claro u oscuro). También usamos analítica de uso y monitoreo de errores para mejorar la plataforma. No usamos cookies de publicidad. Puedes borrar las cookies desde tu navegador; si borras las de sesión, tendrás que volver a entrar.",
  ]],
  ["8. Cuánto tiempo guardamos tus datos", [
    "Mientras tengas una cuenta activa y, después, solo el tiempo necesario para atender garantías, aclaraciones y obligaciones legales (por ejemplo, 5 años para información fiscal).",
  ]],
  ["9. Seguridad", [
    "Protegemos tus datos con cifrado en tránsito, acceso restringido por rol, archivos privados con enlaces temporales y registros de quién hace cada acción. Ningún sistema es infalible: si detectamos una vulneración que te afecte, te avisaremos.",
  ]],
  ["10. Menores de edad", [
    "Tallerix es para mayores de 18 años. No recabamos a sabiendas datos de menores.",
  ]],
  ["11. Cambios a este aviso", [
    "Si cambiamos este aviso, lo publicaremos en esta página y, si el cambio es importante, te avisaremos por correo antes de que aplique.",
    "Si consideras que tu derecho a la protección de datos fue vulnerado, puedes acudir a la autoridad competente en materia de protección de datos personales.",
  ]],
];

export default function Privacidad() {
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-3xl px-5 py-14 text-[16px] leading-relaxed text-ink-2">
        <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ink">Aviso de privacidad integral</h1>
        <p className="mt-2 text-[14px] text-muted">Última actualización: 21 de diciembre de 2026</p>
        <nav className="mt-6 rounded-xl border border-line bg-card p-4 text-[14px]">
          <p className="mb-2 font-semibold text-ink">Contenido</p>
          <ol className="grid gap-1 sm:grid-cols-2">{SECCIONES.map(([t], i) => <li key={t}><a href={`#s${i}`} className="text-link hover:underline">{t}</a></li>)}</ol>
        </nav>
        {SECCIONES.map(([t, bloques], i) => (
          <section key={t} id={`s${i}`} className="scroll-mt-24">
            <h2 className="mt-10 tracking-[-0.02em] text-[22px] font-semibold text-ink">{t}</h2>
            {bloques.map((b, k) => Array.isArray(b)
              ? <ul key={k} className="mt-2 list-disc space-y-1 pl-6">{b.map((x) => <li key={x}>{x}</li>)}</ul>
              : <p key={k} className="mt-2">{b}</p>)}
          </section>
        ))}
      </main>
      <SitioFooter />
    </div>
  );
}
