import type { Metadata } from "next";
import { Recorrido, type Escena } from "@/components/recorrido";
import { SitioFooter, SitioHeader } from "@/components/sitio";
import Link from "next/link";
import { VIDEOS } from "@/lib/videos";

export const metadata: Metadata = { title: "Cómo funciona en video · Tallerix" };

const FLUJOS: { id: string; titulo: string; sub: string; escenas: Escena[] }[] = [
  {
    id: "cliente", titulo: "Si tienes un auto", sub: "De elegir el servicio a la garantía.",
    escenas: [
      { icono: "car", titulo: "Registras tu auto", texto: "Marca, modelo y año. Entras con tu correo, sin contraseñas.", pantalla: ["Nissan Versa 2021", "Placas MEX-123", "Guardar"] },
      { icono: "buscar", titulo: "Eliges servicio y taller", texto: "Ves precio cerrado, tiempo, distancia y calificación de cada taller.", pantalla: ["Balatas delanteras", "Taller Narvarte · 1.2 km", "$850 · 2 h", "Elegir"] },
      { icono: "calendar", titulo: "Agendas y pagas protegido", texto: "El dinero queda retenido. El taller todavía no lo recibe.", pantalla: ["Lun 21 · 08:00", "Pago retenido", "Confirmar"] },
      { icono: "qr", titulo: "Llegas con tu QR", texto: "El taller lo escanea y empieza el trabajo. Lo sigues en vivo.", pantalla: ["✓ Recepción", "✓ Diagnóstico", "… Trabajo", "Ver en vivo"] },
      { icono: "camera", titulo: "Algo extra, solo si apruebas", texto: "Si aparece otro trabajo, te llega con foto y precio. Tú decides.", pantalla: ["Rótula desgastada", "+$420", "Aprobar"] },
      { icono: "check", titulo: "Apruebas y el taller cobra", texto: "Revisas las fotos del trabajo. Tienes 15 días de garantía.", pantalla: ["Fotos del trabajo", "Garantía 15 días", "Aprobar trabajo"] },
    ],
  },
  {
    id: "empresa", titulo: "Si administras una flota", sub: "Tus conductores piden, tú apruebas.",
    escenas: [
      { icono: "truck", titulo: "Das de alta la empresa", texto: "RFC y constancia fiscal. Cargas tus unidades.", pantalla: ["Transportes Lago", "RFC TLA210101AB1", "Crear cuenta"] },
      { icono: "equipo", titulo: "Invitas a tus conductores", texto: "Cada uno entra con un código que vence en 24 horas.", pantalla: ["Juan Pérez", "Código 7F3A9C21", "Enviar"] },
      { icono: "calendar", titulo: "El conductor pide la cita", texto: "Elige taller y horario para su unidad.", pantalla: ["Unidad 14", "Afinación · $1,900", "Pedir aprobación"] },
      { icono: "bell", titulo: "Tú apruebas", texto: "Te llega el aviso. Con saldo o tarjeta corporativa, se confirma.", pantalla: ["1 pendiente", "OT-1042 · $1,900", "Aprobar"] },
      { icono: "grafica", titulo: "Controlas el gasto", texto: "Órdenes de trabajo, presupuesto por centro de costo y Excel.", pantalla: ["Gasto del mes $48,320", "57 servicios", "Exportar"] },
    ],
  },
  {
    id: "taller", titulo: "Si tienes un taller", sub: "Clientes nuevos y cobro asegurado.",
    escenas: [
      { icono: "pin", titulo: "Das de alta tu taller", texto: "Ubicación en el mapa, constancia fiscal y fotos del lugar.", pantalla: ["Taller Narvarte", "📍 Confirmado", "Enviar a revisión"] },
      { icono: "verificacion", titulo: "Tallerix te revisa", texto: "En 1 a 2 días hábiles. Los primeros 30 días sin comisión.", pantalla: ["Revisión", "✓ Aprobado", "Ir a mi taller"] },
      { icono: "lista", titulo: "Cargas tus servicios", texto: "Precio, duración, cupo por día y horario. Ves si tu precio está en rango.", pantalla: ["Balatas · $850", "2 h · 4 por día", "En rango", "Guardar"] },
      { icono: "escanear", titulo: "Recibes y trabajas", texto: "Escaneas el QR, marcas avances y subes fotos.", pantalla: ["Escanear QR", "✓ Recepción", "Subir fotos"] },
      { icono: "wallet", titulo: "Cobras al aprobar", texto: "Ves cuándo se libera el pago y cuándo llega a tu cuenta.", pantalla: ["Liberado $799", "Llega en 2 días", "Ver cobros"] },
    ],
  },
];

export default function Videos() {
  return (
    <div className="min-h-dvh bg-surf text-ink">
      <SitioHeader />
      <main className="mx-auto max-w-4xl px-5 py-14">
        <p className="cifra text-[12px] uppercase tracking-[0.1em] text-muted">Cómo funciona</p>
        <h1 className="mt-2 text-[40px] font-semibold leading-tight tracking-[-0.03em]">Tallerix en video</h1>
        <p className="mt-2 text-[17px] text-ink-2">Un video por cada flujo, con pantallas reales de la app.</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {VIDEOS.map((v) => (
            <Link key={v.slug} href={`/videos/${v.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-card hover:border-ink">
              <div className="relative aspect-video bg-surf">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/videos/${v.slug}.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-ink/90 text-[20px] text-white" aria-hidden>▶</span>
                <span className="cifra absolute bottom-2 right-2 rounded bg-ink/80 px-1.5 py-0.5 text-[12px] text-white">{v.duracion}</span>
              </div>
              <div className="p-4">
                <p className="cifra text-[11px] uppercase tracking-[0.08em] text-muted">{v.para}</p>
                <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.01em]">{v.titulo}</h2>
                <p className="mt-0.5 text-[15px] text-ink-2">{v.sub}</p>
              </div>
            </Link>
          ))}
        </div>
        <h2 className="mt-16 text-[26px] font-semibold tracking-[-0.02em]">Resumen en un minuto</h2>
        <p className="mt-1 text-[15px] text-muted">Elige tu caso y mira el recorrido.</p>
        <nav className="mt-4 flex flex-wrap gap-2">
          {FLUJOS.map((f) => <a key={f.id} href={`#${f.id}`} className="rounded-full border border-line bg-card px-4 py-2 text-[15px] font-semibold hover:border-ink">{f.titulo}</a>)}
        </nav>
        {FLUJOS.map((f) => (
          <section key={f.id} id={f.id} className="mt-12 scroll-mt-24">
            <h3 className="text-[22px] font-semibold tracking-[-0.02em]">{f.titulo}</h3>
            <p className="mb-4 text-[15px] text-muted">{f.sub}</p>
            <Recorrido escenas={f.escenas} />
          </section>
        ))}
      </main>
      <SitioFooter />
    </div>
  );
}
