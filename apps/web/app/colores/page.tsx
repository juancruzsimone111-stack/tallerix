import { requiereAdminTallerix } from "@/lib/sesion";
export const dynamic = "force-dynamic";
import type { CSSProperties, ReactNode } from "react";
import { Icon, Phone } from "@/components/ui";

type T = {
  bg: string; // fondo de pantalla
  card: string; // tarjetas
  line: string; // bordes
  ink: string; // texto principal
  muted: string; // texto secundario
  title: string; // titulares
  act: string; // acción (botones, íconos activos)
  actInk: string; // texto sobre acción
  soft: string; // fondo suave de acción
  softInk: string;
  ai: string; // violeta IA
  aiSoft: string;
  warnSoft: string;
  warnInk: string;
  nav: string;
  navOff: string;
  header?: { bg: string; ink: string; muted: string; card: string; cardInk: string };
};

const variantes: { id: string; nombre: string; idea: string; pros: string; contras: string; t: T }[] = [
  {
    id: "A",
    nombre: "Claro sobrio",
    idea: "La versión aprobada. Fondo lavanda muy suave, tarjetas blancas, índigo solo en acciones.",
    pros: "Máxima legibilidad. Transmite banco, no app de moda.",
    contras: "La marca se percibe poco hasta que aparece un botón.",
    t: { bg: "#F4F4FF", card: "#FFFFFF", line: "#E0E0FF", ink: "#111827", muted: "#6B7280", title: "#1E1B4B", act: "#4F46E5", actInk: "#FFFFFF", soft: "#EEF2FF", softInk: "#4F46E5", ai: "#7C3AED", aiSoft: "#F5F3FF", warnSoft: "#FFFBEB", warnInk: "#A16207", nav: "#4F46E5", navOff: "#9CA3AF" },
  },
  {
    id: "B",
    nombre: "Banda índigo",
    idea: "Cabecera en índigo con el auto y el saludo. Debajo, el mismo cuerpo claro.",
    pros: "La marca se reconoce al instante. Separa bien \"tu auto\" de \"qué hacer\".",
    contras: "Más índigo en pantalla: hay que cuidar que no compita con los botones.",
    t: {
      bg: "#F4F4FF", card: "#FFFFFF", line: "#E0E0FF", ink: "#111827", muted: "#6B7280", title: "#1E1B4B", act: "#4F46E5", actInk: "#FFFFFF", soft: "#EEF2FF", softInk: "#4F46E5", ai: "#7C3AED", aiSoft: "#F5F3FF", warnSoft: "#FFFBEB", warnInk: "#A16207", nav: "#4F46E5", navOff: "#9CA3AF",
      header: { bg: "#4F46E5", ink: "#FFFFFF", muted: "#C7D2FE", card: "#6366F1", cardInk: "#FFFFFF" },
    },
  },
  {
    id: "C",
    nombre: "Índigo profundo",
    idea: "Modo oscuro sobre el índigo de títulos (#1E1B4B). Acción en índigo medio.",
    pros: "Premium y distinto a cualquier taller. Cansa menos de noche.",
    contras: "Menos legible al sol, dentro del taller o en la calle. Fotos de evidencia lucen distinto.",
    t: { bg: "#1E1B4B", card: "#2B2770", line: "#3A3590", ink: "#FFFFFF", muted: "#C7D2FE", title: "#FFFFFF", act: "#6366F1", actInk: "#FFFFFF", soft: "#312C85", softInk: "#E0E7FF", ai: "#C4B5FD", aiSoft: "#3B2A86", warnSoft: "#3B3320", warnInk: "#FDE68A", nav: "#A5B4FC", navOff: "#6B6BA8" },
  },
  {
    id: "D",
    nombre: "Blanco y acento",
    idea: "Fondo blanco puro, opciones en índigo claro y un botón índigo grande para pedir servicio.",
    pros: "La más limpia y moderna. Una acción obvia desde el primer segundo.",
    contras: "Con fondo blanco, las tarjetas se distinguen menos entre sí.",
    t: { bg: "#FFFFFF", card: "#EEF2FF", line: "#EEF2FF", ink: "#111827", muted: "#6B7280", title: "#1E1B4B", act: "#4F46E5", actInk: "#FFFFFF", soft: "#EEF2FF", softInk: "#4F46E5", ai: "#7C3AED", aiSoft: "#F5F3FF", warnSoft: "#FFFBEB", warnInk: "#A16207", nav: "#4F46E5", navOff: "#9CA3AF" },
  },
];

function Box({ style, children, className = "" }: { style: CSSProperties; children: ReactNode; className?: string }) {
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

function Inicio({ t, cta }: { t: T; cta: boolean }) {
  const h = t.header;
  return (
    <div className="flex h-full flex-col" style={{ background: t.bg, color: t.ink }}>
      <Box style={{ background: h ? h.bg : "transparent" }} className={h ? "rounded-b-[28px] px-5 pb-5 pt-3" : "px-5 pb-2 pt-3"}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Box style={{ background: h ? "#FFFFFF" : t.act, color: h ? t.act : t.actInk }} className="grid h-8 w-8 place-items-center rounded-lg">
              <Icon name="shield" size={18} />
            </Box>
            <span className="tracking-[-0.02em] text-[20px] font-semibold" style={{ color: h ? h.ink : t.title }}>tallerix</span>
          </div>
          <Box style={{ background: h ? h.card : t.act, color: "#FFFFFF" }} className="grid h-9 w-9 place-items-center rounded-full text-[13px] font-bold">MG</Box>
        </div>
        {h && <div className="mt-4 text-[14px]" style={{ color: h.muted }}>Hola, María</div>}
        <Box
          style={{ background: h ? h.card : t.card, border: h ? "none" : `1px solid ${t.line}` }}
          className={`flex items-center gap-3 rounded-2xl p-4 ${h ? "mt-2" : "mt-3"}`}
        >
          <Box style={{ background: h ? "rgba(255,255,255,.18)" : t.soft, color: h ? "#FFFFFF" : t.softInk }} className="grid h-10 w-10 place-items-center rounded-xl">
            <Icon name="car" size={22} />
          </Box>
          <div className="flex-1">
            <div className="text-[12px]" style={{ color: h ? h.muted : t.muted }}>Tu auto</div>
            <div className="text-[15px] font-bold" style={{ color: h ? h.cardInk : t.ink }}>Nissan Versa 2021</div>
          </div>
          <span className="text-[13px] font-bold" style={{ color: h ? "#FFFFFF" : t.softInk }}>Cambiar</span>
        </Box>
      </Box>

      <div className="flex-1 overflow-hidden px-5 pt-4">
        <h2 className="mb-3 tracking-[-0.02em] text-[24px] font-semibold leading-tight" style={{ color: t.title }}>¿Qué necesita tu auto?</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { i: "pencil", a: "Descríbelo", b: "Escribe qué le pasa" },
            { i: "camera", a: "Toma una foto", b: "La IA lo identifica" },
          ].map((o) => (
            <Box key={o.a} style={{ background: t.card, border: `1px solid ${t.line}` }} className="flex flex-col gap-3 rounded-2xl p-4">
              <Box style={{ background: t.bg === "#FFFFFF" ? "#FFFFFF" : t.soft, color: t.softInk }} className="grid h-10 w-10 place-items-center rounded-xl">
                <Icon name={o.i} />
              </Box>
              <div>
                <div className="text-[15px] font-bold">{o.a}</div>
                <div className="text-[13px]" style={{ color: t.muted }}>{o.b}</div>
              </div>
            </Box>
          ))}
        </div>

        {cta ? (
          <Box style={{ background: t.act, color: t.actInk }} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl text-[16px] font-bold">
            Ver catálogo de servicios
          </Box>
        ) : (
          <Box style={{ background: t.soft, color: t.softInk }} className="mt-3 flex items-center justify-between rounded-2xl px-4 py-3.5 text-[14px] font-bold">
            Ver catálogo completo <Icon name="chevron" size={18} />
          </Box>
        )}

        <Box style={{ background: t.aiSoft, border: `1px solid ${t.ai}33` }} className="mt-4 rounded-2xl p-4">
          <Box style={{ color: t.ai }} className="flex items-center gap-1.5 text-[12px] font-bold">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.ai }} /> Predicción IA
          </Box>
          <div className="mt-1.5 text-[14px] font-bold">Cambio de aceite en ~600 km</div>
          <div className="text-[13px]" style={{ color: t.muted }}>Precio cerrado desde $690</div>
        </Box>
      </div>

      <nav className="grid grid-cols-4 pb-5 pt-2" style={{ background: t.bg === "#1E1B4B" ? "#191640" : "#FFFFFF", borderTop: `1px solid ${t.line}` }}>
        {[
          ["home", "Inicio"],
          ["calendar", "Citas"],
          ["history", "Historial"],
          ["user", "Perfil"],
        ].map(([i, l], k) => (
          <div key={l} className="flex flex-col items-center gap-0.5 text-[11px] font-bold" style={{ color: k === 0 ? t.nav : t.navOff }}>
            <Icon name={i} size={22} />
            {l}
          </div>
        ))}
      </nav>
    </div>
  );
}

export default async function Colores() {
  await requiereAdminTallerix(); // Galería interna de diseño: solo equipo Tallerix

  return (
    <main className="mx-auto max-w-[1600px] px-6 py-10">
      <h1 className="tracking-[-0.02em] text-[36px] font-semibold text-ind-d">Paleta · 4 formas de usarla</h1>
      <p className="mt-1 max-w-[720px] text-[16px] text-gray-600">
        Misma pantalla (Inicio del cliente), mismos colores Electric Indigo. Cambia cuánto pesa el índigo y dónde aparece. Violeta sigue siendo solo IA en las cuatro.
      </p>
      <section className="mt-10 grid justify-items-center gap-x-6 gap-y-12" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))" }}>
        {variantes.map((v) => (
          <div key={v.id} className="flex flex-col items-center gap-4">
            <Phone code={`Opción ${v.id}`} label={v.nombre} top={v.t.header ? v.t.header.bg : v.t.bg}>
              <Inicio t={v.t} cta={v.id === "D"} />
            </Phone>
            <div className="w-[360px] rounded-2xl border border-line bg-white p-4 text-[14px]">
              <p className="text-gray-800">{v.idea}</p>
              <p className="mt-2 text-green-700"><b>A favor:</b> {v.pros}</p>
              <p className="mt-1 text-red-600"><b>En contra:</b> {v.contras}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
