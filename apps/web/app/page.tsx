import type { Metadata } from "next";
import Link from "next/link";
import { pesos } from "@/components/app";
import { Icon } from "@/components/ui";
import { Empieza } from "@/components/empieza";
import { Logotipo } from "@/components/marca";
import { SitioFooter, SitioHeader } from "@/components/sitio";
import { db } from "@/lib/db";


export const metadata: Metadata = {
  title: "Tallerix · Mantenimiento vehicular con precio cerrado en CDMX",
  description:
    "Agenda el servicio de tu auto o de tu flota en talleres verificados de la Ciudad de México. Precio cerrado, pago protegido hasta que apruebas el trabajo y garantía de 15 días.",
  openGraph: {
    title: "Tallerix · Precio cerrado. Pagas cuando apruebas.",
    description: "Precio cerrado, pago protegido y garantía de 15 días en talleres verificados de CDMX.",
    url: "https://tallerix.mx",
    siteName: "Tallerix",
    locale: "es_MX",
    type: "website",
  },
  alternates: { canonical: "https://tallerix.mx" },
};

// Cortas y al punto (W-03b). El detalle vive en /ayuda.
const PREGUNTAS: [string, string][] = [
  ["¿Cuánto cuesta usar Tallerix?", "Nada para clientes y empresas: pagas el precio del servicio. La comisión la paga el taller."],
  ["¿Qué pasa con mi dinero?", "Queda retenido desde que agendas y el taller lo recibe cuando apruebas el trabajo."],
  ["¿Y si el trabajo no quedó bien?", "Abres un reporte con fotos o video antes de aprobar y el pago se detiene. Además tienes 15 días de garantía."],
  ["¿Puedo cambiar o cancelar?", "Sin costo hasta 24 horas antes. Con menos de 24 horas se cobra el 10% del servicio."],
  ["¿Necesito descargar una app?", "No. Funciona en el navegador y la puedes instalar en tu pantalla de inicio."],
  ["Tengo una flota, ¿cómo pago?", "Con saldo en cuenta corriente (SPEI) o tarjeta corporativa. Tú apruebas cada cita."],
  ["Tengo un taller, ¿cómo me sumo?", "Te registras con RFC, constancia, ubicación y fotos. Te activamos en 1 a 2 días y los primeros 30 días no pagas comisión."],
];

export default async function Home() {
  // Precios de referencia reales del catálogo
  let catalogo: { name: string; price_min: number; price_max: number }[] = [];
  try {
    const { data } = await db().from("service_catalog").select("name, price_min, price_max").in("code", ["ACE-SINT", "FRE-DEL", "ALI-BAL", "SRV-10K", "AFI-MAY", "VER-CDMX"]);
    catalogo = data ?? [];
  } catch {
    // Sin base disponible (por ejemplo, al compilar): la página sale sin precios
  }
  const rango = (a: number, b: number) => `${pesos(a).replace(".00", "")}–${pesos(b).replace(".00", "")}`;

  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />

      {/* Portada: la promesa + la boleta */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:pt-20 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Ciudad de México</p>
          <h1 className="mt-4 text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-[68px]">
            Precio cerrado.<br />Pagas cuando<br />apruebas.
          </h1>
          <p className="mt-6 max-w-md text-[18px] leading-relaxed text-ink-2">Mantenimiento en talleres verificados. Precio y tiempo a la vista antes de ir, y el dinero retenido hasta que el trabajo quedó bien.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/registro/particular" className="rounded-full bg-ind px-6 py-3.5 text-[16px] font-semibold text-white">Agendar un servicio</Link>
            <Link href="/videos" className="inline-flex items-center gap-2 rounded-full border border-ink px-6 py-3.5 text-[16px] font-semibold"><span aria-hidden>▶</span> Ver cómo funciona</Link>
          </div>
          <p className="mt-5 text-[14px] text-muted">
            ¿Flota o taller? <Link href="/registro/empresa" className="font-semibold text-ink underline underline-offset-4">Empresas</Link> · <Link href="/registro/taller" className="font-semibold text-ink underline underline-offset-4">Talleres</Link>
          </p>
        </div>

        {/* La boleta: elemento firma */}
        <div className="relative mx-auto w-full max-w-[400px]">
          <div className="absolute -right-3 -top-3 hidden h-full w-full border border-line bg-card sm:block" aria-hidden />
          <div className="relative border border-line bg-card">
            <div className="flex items-center justify-between px-6 py-4"><Logotipo alto={18} /><span className="cifra text-[12px] text-muted">TLX-000231</span></div>
            <div className="perforado" />
            <div className="space-y-3 px-6 py-5 text-[15px]">
              <div className="flex justify-between"><span>Balatas delanteras</span><span className="cifra">$520.00</span></div>
              <div className="flex justify-between"><span>Mano de obra</span><span className="cifra">$330.00</span></div>
              <div className="flex justify-between text-muted"><span>Revisión de discos</span><span className="cifra">incluida</span></div>
              <div className="flex justify-between gap-3 text-muted"><span className="whitespace-nowrap">Taller Narvarte · 4.8 ★</span><span className="cifra whitespace-nowrap">LUN 21 · 08:00</span></div>
            </div>
            <div className="perforado" />
            <div className="flex items-end justify-between px-6 py-5"><span className="font-semibold">Precio cerrado</span><span className="cifra text-[34px] font-medium leading-none">$850.00</span></div>
            <div className="flex items-center gap-2.5 bg-tinta px-6 py-3.5"><span className="h-2 w-2 rounded-full bg-senal" /><span className="cifra text-[12px] text-white">Pago retenido hasta que apruebes</span></div>
          </div>
        </div>
      </section>

      {/* Tres sellos */}
      <section className="border-y border-line">
        <div className="mx-auto grid max-w-6xl sm:grid-cols-3">
          {[["$0", "extra sin tu aprobación"], ["360°", "fotos, tiempos y estado en vivo"], ["15 días", "de garantía en cada servicio"]].map(([n, t], i) => (
            <div key={t} className={`px-5 py-8 ${i ? "border-t border-line sm:border-l sm:border-t-0" : ""}`}>
              <p className="cifra text-[36px] font-medium leading-none">{n}</p>
              <p className="mt-2 text-[15px] text-muted">{t}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Cómo funciona</p>
          <h2 className="mt-3 max-w-xl text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Del diagnóstico a la garantía, sin perseguir a nadie.</h2>
          <ol className="mt-12 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Elige", "Servicio y taller con precio y score a la vista.", "Balatas · $850"],
              ["Agenda", "Día y hora. Recibes tu QR de llegada.", "QR · 1E54 DD8F"],
              ["Sigue en vivo", "Ves cada paso. Nada extra sin tu OK.", "✓ Recepción  ✓ Trabajo"],
              ["Aprueba", "Revisas fotos, apruebas y el taller cobra.", "Garantía 15 días"],
            ].map(([t, d, chip], i) => (
              <li key={t} className="bg-surf p-6">
                <span className="cifra text-[13px] text-muted">0{i + 1}</span>
                <h3 className="mt-6 text-[22px] font-semibold tracking-[-0.02em]">{t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{d}</p>
                <span className="cifra mt-6 inline-block border border-line bg-card px-3 py-1.5 text-[12px]">{chip}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Empieza aquí: guías por perfil */}
      <section id="empieza" className="scroll-mt-20 border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Empieza aquí</p>
          <h2 className="mt-3 mb-8 max-w-xl text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">¿Quién eres?</h2>
          <Empieza />
        </div>
      </section>

      {/* Flotas */}
      <section id="flotas" className="scroll-mt-20 bg-tinta text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="cifra text-[12px] uppercase tracking-[0.1em] text-tinta-muted">Para flotas</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Todas tus unidades. Un solo tablero.</h2>
            <ul className="mt-8 space-y-3 text-[16px]">
              {["Tú apruebas cada cita antes de que se agende", "Saldo por SPEI o tarjeta corporativa", "Conductores entran con código y ven solo sus unidades", "Órdenes de trabajo, Excel y API"].map((t) => (
                <li key={t} className="flex items-center gap-3"><span className="h-1.5 w-1.5 bg-senal" />{t}</li>
              ))}
            </ul>
            <Link href="/registro/empresa" className="mt-10 inline-block rounded-full bg-white px-6 py-3.5 text-[16px] font-semibold text-tinta">Registrar mi empresa</Link>
          </div>
          <div className="grid grid-cols-2 gap-px border border-white/15 bg-white/15">
            {[["Gasto del mes", "$48,320"], ["Servicios", "57"], ["Unidades al día", "94%"], ["Ahorro vs cotizar", "18%"]].map(([k, v]) => (
              <div key={k} className="bg-tinta p-6"><p className="cifra text-[11.5px] uppercase tracking-[0.08em] text-tinta-muted">{k}</p><p className="cifra mt-3 text-[32px] font-medium">{v}</p></div>
            ))}
            <p className="col-span-2 bg-tinta px-6 py-3 text-[12px] text-tinta-muted">Ejemplo ilustrativo del tablero.</p>
          </div>
        </div>
      </section>

      {/* Talleres */}
      <section id="talleres" className="scroll-mt-20 border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Para talleres</p>
              <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Más autos. Cobro asegurado. Agenda llena.</h2>
              <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-2">Tú pones el precio, la duración y el cupo de cada servicio. Tallerix trae clientes particulares y flotas, retiene el pago y te lo libera al aprobar.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/registro/taller" className="rounded-full bg-ind px-6 py-3.5 text-[16px] font-semibold text-white">Registrar mi taller</Link>
                <Link href="/contacto?tipo=taller" className="rounded-full border border-ink px-6 py-3.5 text-[16px] font-semibold">Tengo dudas</Link>
              </div>
            </div>
            <div className="border border-line bg-card">
              {[["Comisión los primeros 30 días", "0%", ""], ["Tu precio", "$850", "En rango"], ["Cobro", "al aprobar", "asegurado"], ["Tu calificación", "4.8", "★ en tu zona"]].map(([k, v, n], i) => (
                <div key={k} className={`flex items-center justify-between px-6 py-5 ${i ? "border-t border-line" : ""}`}>
                  <span className="text-[15px] text-muted">{k}</span>
                  <span className="text-right"><span className="cifra text-[22px] font-medium">{v}</span>{n && <span className="ml-3 text-[13px] text-muted">{n}</span>}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-12 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["calendar", "Agenda ordenada", "Turnos alineados a la duración de cada servicio, con cupo diario y días cerrados."],
              ["wallet", "Cobro sin perseguir", "El dinero ya está retenido. Ves cuándo se libera y cuándo llega a tu cuenta."],
              ["equipo", "Clientes y flotas", "Particulares y empresas con unidades que vuelven cada mes."],
              ["grafica", "Tu lugar en la zona", "Tu calificación, tu posición y consejos para subir."],
            ].map(([ic, t, d]) => (
              <div key={t} className="bg-card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-ink"><Icon name={ic} size={22} /></span>
                <h3 className="mt-4 text-[17px] font-semibold">{t}</h3>
                <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Precios de referencia */}
      {catalogo.length > 0 && (
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Precios de referencia</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Precio, tiempo y taller a la vista. Antes de salir de casa.</h2>
            <div className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {catalogo.map((c) => (
                <div key={c.name} className="flex items-center justify-between gap-4 bg-card px-6 py-5">
                  <span className="text-[15.5px]">{c.name}</span>
                  <span className="cifra shrink-0 text-[14px] text-ink-2">{rango(c.price_min, c.price_max)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted">Rangos de mercado en CDMX. Cada taller pone su precio; al agendar ves el precio final, cuánto tarda y las fotos del taller.</p>
          </div>
        </section>
      )}

      {/* Preguntas */}
      <section id="preguntas" className="scroll-mt-20 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Preguntas</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Lo que todos preguntan.</h2>
            <Link href="/contacto" className="mt-6 inline-block text-[15px] font-semibold underline underline-offset-4">¿Otra duda? Escríbenos</Link>
          </div>
          <div className="border-t border-line">
            {PREGUNTAS.map(([p, r]) => (
              <details key={p} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-semibold">
                  {p}<span className="cifra text-[20px] text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="-mt-1 pb-5 text-[15.5px] leading-relaxed text-ink-2">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Cierre */}
      <section className="bg-tinta text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8 px-5 py-20">
          <h2 className="max-w-xl text-[36px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">Tu próximo servicio, sin sorpresas.</h2>
          <Link href="/registro" className="rounded-full bg-white px-7 py-4 text-[16px] font-semibold text-tinta">Crear cuenta</Link>
        </div>
      </section>

      <SitioFooter />
    </div>
  );
}
