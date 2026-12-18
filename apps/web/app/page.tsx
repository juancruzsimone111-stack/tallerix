import type { Metadata } from "next";
import Link from "next/link";
import { pesos } from "@/components/app";
import { Empieza } from "@/components/empieza";
import { Logotipo } from "@/components/marca";
import { SitioFooter, SitioHeader } from "@/components/sitio";
import { db } from "@/lib/db";

export const revalidate = 3600;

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

const PREGUNTAS: [string, string][] = [
  ["¿Cuánto cuesta usar Tallerix?", "Para clientes y empresas no hay costo de uso: pagas el precio del servicio que ves al agendar. La comisión la paga el taller, solo cuando el trabajo se aprueba."],
  ["¿Qué pasa con mi dinero mientras reparan el auto?", "Queda protegido. El pago se aparta al agendar y se libera al taller solo cuando apruebas el trabajo. Si no respondes en 24 horas después de que el taller termina, se aprueba solo."],
  ["¿Y si el trabajo no quedó bien?", "Puedes reportar un problema dentro de las 24 horas y el pago se detiene hasta que el equipo de Tallerix lo revise con las fotos del servicio. Además, cada servicio aprobado tiene 15 días de garantía."],
  ["¿Puedo cancelar una cita?", "Sí. Con 24 horas o más de anticipación no se cobra nada. Con menos, se cobra el 10% del servicio, que se reparte entre el taller afectado y Tallerix. Si el taller cancela tarde, te devolvemos todo y te compensamos."],
  ["¿Cómo elijo el taller?", "Ves el precio, el score del taller y la ubicación antes de agendar. Todos los talleres son verificados por nuestro equipo; los mejor calificados aparecen primero."],
  ["¿Necesito descargar una app?", "No. Tallerix funciona desde el navegador del celular o la computadora, y la puedes instalar en tu pantalla de inicio como una app."],
  ["Tengo una flota, ¿cómo pago?", "Cargas saldo a una cuenta corriente por transferencia SPEI y cada servicio se descuenta al aprobarlo. Recibes una sola factura mensual con todo lo consumido."],
  ["Tengo un taller, ¿qué necesito para sumarme?", "Registrarte con tus datos, los servicios que haces con tu precio y tus horarios. Revisamos tu taller y te activamos en 1 a 2 días hábiles. Los primeros 90 días no pagas comisión."],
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
          <p className="mt-6 max-w-md text-[18px] leading-relaxed text-ink-2">Mantenimiento en talleres verificados, con el dinero retenido hasta que el trabajo quedó bien.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/registro/particular" className="rounded-full bg-ind px-6 py-3.5 text-[16px] font-semibold text-white">Agendar un servicio</Link>
            <Link href="#empieza" className="rounded-full border border-ink px-6 py-3.5 text-[16px] font-semibold">Cómo empezar</Link>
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
              <div className="flex justify-between text-muted"><span>Taller Narvarte · Score 92</span><span className="cifra">LUN 21 · 08:00</span></div>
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
          {[["$0", "extra sin tu aprobación"], ["24 h", "para revisar y aprobar"], ["15 días", "de garantía en cada servicio"]].map(([n, t], i) => (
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
              {["Saldo por SPEI, descuento al aprobar", "Conductores ven solo sus unidades", "Una factura al mes", "API para tu sistema"].map((t) => (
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
      <section id="talleres" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-2 lg:items-center">
          <div className="order-2 border border-line bg-card lg:order-1">
            {[["Tu precio", "$850", "En rango"], ["Comisión primeros 90 días", "0%", ""], ["Cobro", "al aprobar", "asegurado"], ["Tu score", "92", "Élite · 6%"]].map(([k, v, n], i) => (
              <div key={k} className={`flex items-center justify-between px-6 py-5 ${i ? "border-t border-line" : ""}`}>
                <span className="text-[15px] text-muted">{k}</span>
                <span className="text-right"><span className="cifra text-[22px] font-medium">{v}</span>{n && <span className="ml-3 text-[13px] text-muted">{n}</span>}</span>
              </div>
            ))}
          </div>
          <div className="order-1 lg:order-2">
            <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Para talleres</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Más autos. Cobro asegurado.</h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink-2">Tú pones el precio. Nosotros traemos al cliente, retenemos el pago y te lo liberamos al aprobar.</p>
            <Link href="/registro/taller" className="mt-8 inline-block rounded-full bg-ind px-6 py-3.5 text-[16px] font-semibold text-white">Registrar mi taller</Link>
          </div>
        </div>
      </section>

      {/* Precios de referencia */}
      {catalogo.length > 0 && (
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Precios de referencia</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">Sabes cuánto antes de ir.</h2>
            <div className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {catalogo.map((c) => (
                <div key={c.name} className="flex items-center justify-between gap-4 bg-card px-6 py-5">
                  <span className="text-[15.5px]">{c.name}</span>
                  <span className="cifra shrink-0 text-[14px] text-ink-2">{rango(c.price_min, c.price_max)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[13px] text-muted">Cada taller pone su precio; al agendar ves el precio final, cerrado.</p>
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
