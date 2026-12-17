import type { Metadata } from "next";
import Link from "next/link";
import { pesos } from "@/components/app";
import { Beneficio, Paso, Seccion, SitioFooter, SitioHeader } from "@/components/sitio";
import { db } from "@/lib/db";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Tallerix · Mantenimiento vehicular con precio cerrado en CDMX",
  description:
    "Agenda el servicio de tu auto o de tu flota en talleres verificados de la Ciudad de México. Precio cerrado, pago protegido hasta que apruebas el trabajo y garantía de 15 días.",
  openGraph: {
    title: "Tallerix · El mantenimiento de tu auto. Sin sorpresas.",
    description: "Precio cerrado, pago protegido y garantía de 15 días en talleres verificados de CDMX.",
    url: "https://tallerix.mx",
    siteName: "Tallerix",
    locale: "es_MX",
    type: "website",
  },
  alternates: { canonical: "https://tallerix.mx" },
};

const PREGUNTAS: [string, string][] = [
  ["¿Cuánto cuesta usar Tallerix?", "Para clientes y empresas no hay costo de uso: pagas el precio del servicio que ves al agendar. La comisión la paga el taller, solo cuando el trabajo se aprueba."],
  ["¿Qué pasa con mi dinero mientras reparan el auto?", "Queda protegido. El pago se aparta al agendar y se libera al taller solo cuando apruebas el trabajo. Si no respondes en 24 horas después de que el taller termina, se aprueba solo."],
  ["¿Y si el trabajo no quedó bien?", "Puedes reportar un problema dentro de las 24 horas y el pago se detiene hasta que el equipo de Tallerix lo revise con las fotos del servicio. Además, cada servicio aprobado tiene 15 días de garantía."],
  ["¿Puedo cancelar una cita?", "Sí. Con 24 horas o más de anticipación no se cobra nada. Con menos, se cobra el 10% del servicio, que se reparte entre el taller afectado y Tallerix. Si el taller cancela tarde, a ti te devolvemos todo y te damos saldo a favor."],
  ["¿Cómo elijo el taller?", "Ves el precio, la calificación de otros clientes y la ubicación antes de agendar. Solo aparecen talleres verificados por nuestro equipo."],
  ["¿Necesito descargar una app?", "No. Tallerix funciona desde el navegador del celular o la computadora, y la puedes instalar en tu pantalla de inicio como una app."],
  ["Tengo una flota, ¿cómo pago?", "Cargas saldo a una cuenta corriente por transferencia SPEI y cada servicio se descuenta al aprobarlo. Recibes una sola factura mensual con todo lo consumido."],
  ["Tengo un taller, ¿qué necesito para sumarme?", "Registrarte con tus datos, tu catálogo de servicios con precio y tus horarios. Nuestro equipo revisa tu taller y te activa. Los primeros 90 días no pagas comisión."],
];

export default async function Home() {
  // Precios de referencia reales del catálogo para la sección de servicios
  let catalogo: { name: string; price_min: number; price_max: number }[] = [];
  try {
    const { data } = await db().from("service_catalog").select("name, price_min, price_max").in("code", ["ACE-SINT", "FRE-DEL", "ALI-BAL", "SRV-10K", "AFI-MAY", "AA-REC"]);
    catalogo = data ?? [];
  } catch {
    // Sin base disponible (por ejemplo, al compilar): la página sale sin la tabla de precios
  }

  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />

      {/* Portada */}
      <section className="bg-tinta text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="mb-4 inline-block rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold">Ciudad de México</p>
            <h1 className="tracking-[-0.02em] text-[40px] font-semibold leading-[1.08] sm:text-[56px]">El mantenimiento de tu auto. Sin sorpresas.</h1>
            <p className="mt-5 max-w-xl text-[18px] leading-relaxed text-tinta-muted">
              Agenda en talleres verificados con <b className="text-white">precio cerrado</b>. Tu pago queda protegido hasta que apruebas el trabajo, y cada servicio tiene <b className="text-white">garantía de 15 días</b>.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/registro/empresa" className="rounded-xl bg-white px-6 py-3.5 text-[16px] font-bold text-ind">Soy empresa con flota</Link>
              <Link href="/registro/taller" className="rounded-xl border-2 border-white/60 px-6 py-3 text-[16px] font-bold text-white">Tengo un taller</Link>
            </div>
            <p className="mt-4 text-[14px] text-tinta-muted">¿Ya tienes cuenta? <Link href="/inicio" className="font-bold text-white underline">Entra aquí</Link></p>
          </div>
          <div className="rounded-3xl bg-band-card p-6 shadow-2xl">
            <p className="text-[13px] font-bold uppercase tracking-wide text-tinta-muted">Tu cita</p>
            <p className="mt-2 tracking-[-0.02em] text-[24px] font-semibold">Cambio de balatas delanteras</p>
            <p className="text-tinta-muted">Taller verificado · Narvarte · ★ 4.8</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-[14px]">
              <div className="rounded-2xl bg-white/10 p-3"><p className="text-tinta-muted">Precio cerrado</p><p className="tracking-[-0.02em] text-[22px] font-semibold">$850</p></div>
              <div className="rounded-2xl bg-white/10 p-3"><p className="text-tinta-muted">Garantía</p><p className="tracking-[-0.02em] text-[22px] font-semibold">15 días</p></div>
            </div>
            <ul className="mt-5 space-y-2 text-[14px]">
              {["Pago protegido hasta que apruebes", "Fotos del trabajo terminado", "Aviso cuando tu auto esté listo"].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[12px] font-bold text-ind">✓</span>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <Seccion titulo="Lo que cambia con Tallerix" sub="Llevar el auto al taller deja de ser una apuesta.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Beneficio icono="card" titulo="Precio cerrado">Ves el precio final antes de agendar. Sin “ya que estamos” ni cobros que aparecen al recoger el auto.</Beneficio>
          <Beneficio icono="shield" titulo="Pago protegido">Tu dinero se aparta y el taller lo recibe solo cuando apruebas el trabajo terminado.</Beneficio>
          <Beneficio icono="camera" titulo="Evidencia en fotos">El taller sube fotos del trabajo para que veas qué se hizo antes de aprobar.</Beneficio>
          <Beneficio icono="check" titulo="Garantía de 15 días">Si algo del servicio falla, lo reportas desde la app y lo resolvemos con el taller.</Beneficio>
        </div>
      </Seccion>

      {/* Cómo funciona */}
      <Seccion id="como-funciona" titulo="Cómo funciona" fondo>
        <ol className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <Paso n={1} titulo="Elige el servicio">Escoge el servicio y el taller con el precio y la calificación a la vista.</Paso>
          <Paso n={2} titulo="Agenda y aparta">Elige día y hora. El pago queda apartado y recibes un código de llegada.</Paso>
          <Paso n={3} titulo="El taller trabaja">Al llegar muestras tu código. Al terminar, el taller sube fotos del trabajo.</Paso>
          <Paso n={4} titulo="Apruebas y listo">Revisas, apruebas y se libera el pago. Arranca tu garantía de 15 días.</Paso>
        </ol>
      </Seccion>

      {/* Precios de referencia */}
      {catalogo.length > 0 && (
        <Seccion titulo="Precios de referencia" sub="Rango de precios cerrados en talleres de la red. Cada taller publica su precio dentro de este rango.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {catalogo.map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4">
                <span className="font-bold">{s.name}</span>
                <span className="shrink-0 text-[15px] text-ink-2">{pesos(s.price_min).replace(".00", "")} – {pesos(s.price_max).replace(".00", "")}</span>
              </div>
            ))}
          </div>
        </Seccion>
      )}

      {/* Flotas */}
      <Seccion id="flotas" titulo="Para empresas con flota" sub="Control total del mantenimiento de tus unidades, sin perseguir cotizaciones ni facturas." fondo>
        <div className="grid gap-4 md:grid-cols-3">
          <Beneficio icono="wallet" titulo="Cuenta corriente">Cargas saldo por SPEI y cada servicio se descuenta al aprobarlo. Una sola factura al mes.</Beneficio>
          <Beneficio icono="home" titulo="Tablero de gasto">Gasto por unidad, categoría y centro de costo, ahorro frente al mercado y alertas de lo que falta aprobar.</Beneficio>
          <Beneficio icono="user" titulo="Equipo y conductores">Tus administradores aprueban; cada conductor ve solo sus unidades y su código de llegada.</Beneficio>
          <Beneficio icono="pin" titulo="Centros de costo">Asigna unidades por área, sucursal o cliente y reparte el gasto como lo necesitas.</Beneficio>
          <Beneficio icono="qr" titulo="API abierta">Conecta tu sistema de flota para agendar y recibir avisos automáticos. <Link href="/docs" className="font-bold text-link">Ver manual</Link>.</Beneficio>
          <Beneficio icono="shield" titulo="Sin letras chiquitas">Cancelar con 24 h de anticipación es gratis. Si el taller cancela tarde, te damos saldo a favor.</Beneficio>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/registro/empresa" className="rounded-xl bg-ind px-6 py-3.5 text-[16px] font-bold text-white">Registrar mi empresa</Link>
          <Link href="/contacto?tipo=flota" className="rounded-xl border-2 border-ind px-6 py-3 text-[16px] font-bold text-link">Hablar con ventas</Link>
        </div>
      </Seccion>

      {/* Talleres */}
      <Seccion id="talleres" titulo="Para talleres" sub="Más vehículos en tu agenda, cobro asegurado y cero tiempo persiguiendo clientes.">
        <div className="grid gap-4 md:grid-cols-3">
          <Beneficio icono="calendar" titulo="Agenda llena">Clientes particulares y flotas de empresas agendan directo en tus horarios libres.</Beneficio>
          <Beneficio icono="wallet" titulo="Cobro asegurado">El pago ya está apartado antes de que llegue el vehículo. Lo recibes al aprobarse el trabajo.</Beneficio>
          <Beneficio icono="star" titulo="Tu reputación cuenta">Las buenas calificaciones te suben de nivel: tu comisión baja de 8% a 7% y hasta 6%.</Beneficio>
        </div>
        <div className="mt-8 rounded-2xl border-2 border-ind bg-ind-l p-6">
          <p className="tracking-[-0.02em] text-[22px] font-semibold text-ind-d">Los primeros 90 días, 0% de comisión.</p>
          <p className="mt-1 text-ink-2">Después, solo pagas comisión por servicio aprobado. Sin mensualidades ni costos de alta.</p>
          <Link href="/registro/taller" className="mt-4 inline-block rounded-xl bg-ind px-6 py-3.5 text-[16px] font-bold text-white">Registrar mi taller</Link>
        </div>
      </Seccion>

      {/* Preguntas */}
      <Seccion id="preguntas" titulo="Preguntas frecuentes" fondo>
        <div className="grid gap-3 lg:grid-cols-2">
          {PREGUNTAS.map(([p, r]) => (
            <details key={p} className="group rounded-2xl border border-line bg-surf p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold">
                {p}<span className="text-[22px] leading-none text-link transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{r}</p>
            </details>
          ))}
        </div>
      </Seccion>

      {/* Cierre */}
      <section className="bg-tinta text-white">
        <div className="mx-auto max-w-6xl px-5 py-16 text-center">
          <h2 className="tracking-[-0.02em] text-[34px] font-semibold">¿Tienes dudas o quieres una demostración?</h2>
          <p className="mx-auto mt-3 max-w-xl text-tinta-muted">Cuéntanos de tu flota o tu taller y te respondemos en menos de un día hábil.</p>
          <Link href="/contacto" className="mt-7 inline-block rounded-xl bg-white px-7 py-3.5 text-[16px] font-bold text-ind">Escríbenos</Link>
        </div>
      </section>

      <SitioFooter />
    </div>
  );
}
