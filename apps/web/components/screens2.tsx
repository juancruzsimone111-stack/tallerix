import type { ReactNode } from "react";
import { AiTag, Body, Button, Card, Footer, H1, Icon, Screen, Tag, TopBar } from "./ui";

const mxn = (n: number) => `$${n.toLocaleString("es-MX")}`;

/* Foto de ejemplo dibujada (sin imágenes externas) */
function Foto({ label, tone = 0, ok }: { label: string; tone?: number; ok?: boolean }) {
  const fondos = ["#CBD5E1", "#A5B4FC", "#94A3B8", "#C7D2FE"];
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-xl" style={{ background: fondos[tone % 4] }}>
      <svg viewBox="0 0 120 90" className="absolute inset-0 h-full w-full opacity-60" aria-hidden="true">
        <circle cx="60" cy="50" r="24" fill="#475569" />
        <circle cx="60" cy="50" r="11" fill="#CBD5E1" />
        <rect x="18" y="12" width="30" height="8" rx="3" fill="#64748B" />
      </svg>
      <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-white">{label}</span>
      {ok && (
        <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-vio text-white">
          <Icon name="check" size={14} />
        </span>
      )}
    </div>
  );
}

function Pasos({ actual, total }: { actual: number; total: number }) {
  return (
    <div className="flex gap-1.5 px-5 pb-1">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-1.5 flex-1 rounded-full ${i < actual ? "bg-ind" : "bg-line"}`} />
      ))}
    </div>
  );
}

function Campo({ label, value, check }: { label: string; value: string; check?: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[13px] font-bold text-muted">{label}</div>
      <div className="flex h-12 items-center justify-between rounded-xl border-2 border-line bg-card px-4 text-[16px]">
        <span>{value}</span>
        {check}
      </div>
    </div>
  );
}

/* T02 · Alta del taller: datos fiscales */
export function TallerAltaFiscal() {
  return (
    <Screen>
      <TopBar title="Alta de taller" right={<span className="text-[13px] font-bold text-muted">2 de 6</span>} />
      <Pasos actual={2} total={6} />
      <Body className="pt-4">
        <H1>Datos de tu negocio</H1>
        <p className="mt-1 text-[14px] text-muted">Los validamos con el SAT en segundos. Sin visitas ni papeles.</p>
        <div className="mt-5 space-y-4">
          <Campo label="RFC" value="FSN150312AB7" check={<Tag tone="ok"><Icon name="check" size={13} /> Validado SAT</Tag>} />
          <Campo label="Razón social" value="Frenos y Suspensión Narvarte" />
          <Campo label="Dirección del taller" value="Av. Universidad 1180, Narvarte" />
          <div>
            <div className="mb-1 text-[13px] font-bold text-muted">Tipo de taller</div>
            <div className="flex flex-wrap gap-2">
              {["Mecánica general", "Frenos", "Suspensión", "Eléctrico", "Llantas"].map((t, i) => (
                <span key={t} className={`rounded-full border-2 px-3 py-1.5 text-[13px] font-bold ${i === 1 || i === 2 ? "border-ind bg-ind-l text-link" : "border-line text-muted"}`}>{t}</span>
              ))}
            </div>
          </div>
        </div>
      </Body>
      <Footer>
        <Button>Continuar</Button>
      </Footer>
    </Screen>
  );
}

/* T03 · Fotos del local validadas por IA */
export function TallerAltaFotos() {
  return (
    <Screen>
      <TopBar title="Alta de taller" right={<span className="text-[13px] font-bold text-muted">3 de 6</span>} />
      <Pasos actual={3} total={6} />
      <Body className="pt-4">
        <H1>Fotos de tu local</H1>
        <p className="mt-1 text-[14px] text-muted">Una de la fachada y dos del área de trabajo. La IA las revisa al momento.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Foto label="Fachada" tone={0} ok />
          <Foto label="Área de trabajo" tone={1} ok />
          <Foto label="Herramienta" tone={2} ok />
          <div className="grid aspect-[4/3] place-items-center rounded-xl border-2 border-dashed border-ind-b bg-ind-l text-link">
            <div className="flex flex-col items-center gap-1 text-[13px] font-bold">
              <Icon name="camera" size={22} /> Agregar
            </div>
          </div>
        </div>
        <div className="mt-4 rounded-2xl border border-vio-b bg-vio-l p-4">
          <AiTag>Revisión IA · aprobada</AiTag>
          <p className="mt-2 text-[14px]">Se ve un taller real con elevador y área techada. Las fotos son originales (no aparecen en internet).</p>
        </div>
      </Body>
      <Footer>
        <Button>Continuar</Button>
      </Footer>
    </Screen>
  );
}

/* T04 · Catálogo sugerido con precio vs. mercado */
const sugeridos = [
  { n: "Cambio de balatas delanteras", p: 850, min: 650, max: 1400, on: true },
  { n: "Rectificado de discos delanteros", p: 600, min: 500, max: 900, on: true },
  { n: "Cambio de amortiguadores delanteros", p: 3200, min: 2200, max: 5000, on: true },
  { n: "Alineación y balanceo", p: 520, min: 450, max: 900, on: false },
];

export function TallerAltaCatalogo() {
  return (
    <Screen>
      <TopBar title="Alta de taller" right={<span className="text-[13px] font-bold text-muted">4 de 6</span>} />
      <Pasos actual={4} total={6} />
      <Body className="pt-4">
        <H1>Tus servicios y precios</H1>
        <p className="mt-1 text-[14px] text-muted">Te sugerimos estos por ser taller de frenos y suspensión. El precio que pongas es el precio final.</p>
        <div className="mt-4 flex flex-col gap-2.5">
          {sugeridos.map((s) => {
            const pos = ((s.p - s.min) / (s.max - s.min)) * 100;
            return (
              <Card key={s.n} className={s.on ? "" : "opacity-60"}>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[14px] font-bold">{s.n}</div>
                  <span className={`mt-0.5 h-6 w-10 shrink-0 rounded-full p-0.5 ${s.on ? "bg-ind" : "bg-line"}`}>
                    <span className={`block h-5 w-5 rounded-full bg-[#ffffff] ${s.on ? "translate-x-4" : ""}`} />
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <span className="text-[18px] font-bold text-link">{mxn(s.p)}</span>
                  <div className="flex-1">
                    <div className="relative h-1.5 rounded-full bg-line">
                      <span className="absolute -top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-card bg-ind" style={{ left: `${pos}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-faint">
                      <span>{mxn(s.min)}</span><span>Rango CDMX</span><span>{mxn(s.max)}</span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </Body>
      <Footer>
        <Button>Continuar</Button>
      </Footer>
    </Screen>
  );
}

/* T12 · Taller sube evidencia */
export function TallerEvidencia() {
  return (
    <Screen>
      <TopBar title="Cerrar servicio" />
      <Body>
        <Card className="flex items-center justify-between">
          <div>
            <div className="text-[13px] text-muted">María G. · Nissan Versa 2021</div>
            <div className="text-[15px] font-bold">Cambio de balatas delanteras</div>
          </div>
          <Tag tone="warn">En proceso</Tag>
        </Card>
        <h2 className="mt-5 text-[16px] font-bold">Fotos del trabajo terminado</h2>
        <p className="text-[13px] text-muted">Mínimo 2. Sin fotos no se puede cerrar ni cobrar.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Foto label="Balata izq." tone={1} ok />
          <Foto label="Balata der." tone={3} ok />
        </div>
        <div className="mt-3 rounded-2xl border border-vio-b bg-vio-l p-4">
          <AiTag>Evidencia verificada</AiTag>
          <p className="mt-2 text-[14px]">Se ven balatas nuevas en el eje delantero. Coincide con el servicio contratado.</p>
        </div>
        <div className="mt-4 space-y-2">
          {["Recepción del vehículo", "Trabajo realizado", "Prueba de frenado"].map((c) => (
            <div key={c} className="flex items-center gap-2 text-[14px]">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-ind text-white"><Icon name="check" size={13} /></span>
              {c}
            </div>
          ))}
        </div>
      </Body>
      <Footer>
        <Button>Marcar como terminado</Button>
      </Footer>
    </Screen>
  );
}

/* 14 · Cliente: trabajo terminado, 24 h para aprobar */
export function ClienteTerminado() {
  return (
    <Screen>
      <TopBar title="Tu servicio" />
      <Body>
        <div className="flex items-center gap-2">
          <Tag tone="ok"><Icon name="check" size={13} /> Trabajo terminado</Tag>
        </div>
        <H1>Revisa y aprueba</H1>
        <p className="mt-1 text-[14px] text-muted">Frenos y Suspensión Narvarte · Balatas delanteras</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Foto label="Balata izq." tone={1} ok />
          <Foto label="Balata der." tone={3} ok />
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-vio-l px-3 py-2.5 text-[13px] text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-vio" /> La IA verificó que las fotos corresponden al servicio.
        </div>
        <div className="mt-4 rounded-2xl bg-ind-l p-4">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-bold text-ind-d">Tienes 23 h 41 min para revisar</span>
            <Icon name="clock" className="text-link" />
          </div>
          <div className="mt-2 h-2 rounded-full bg-card">
            <div className="h-2 w-[98%] rounded-full bg-ind" />
          </div>
          <p className="mt-2 text-[13px] text-muted">Si no haces nada, el pago de $850 se libera al taller automáticamente.</p>
        </div>
      </Body>
      <Footer>
        <Button>Aprobar trabajo</Button>
        <p className="mt-3 text-center text-[14px] font-bold text-link">Algo no quedó bien</p>
      </Footer>
    </Screen>
  );
}

/* 15 · Calificación */
export function ClienteCalificacion() {
  return (
    <Screen>
      <TopBar title="Califica el servicio" />
      <Body className="flex flex-col items-center pt-4 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-ok-l text-ok-ink"><Icon name="shield" size={28} /></div>
        <H1>¡Listo, María!</H1>
        <p className="mt-1 text-[14px] text-muted">Pagaste $850 y tienes garantía hasta el 1 de enero.</p>
        <div className="mt-6 text-[15px] font-bold">¿Cómo te atendieron?</div>
        <div className="mt-3 flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <Icon key={n} name="star" size={38} className={n <= 5 ? "fill-amber-400 text-amber-400" : "text-line"} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {["Puntual", "Explicó todo", "Limpio", "Buen trato"].map((t, i) => (
            <span key={t} className={`rounded-full border-2 px-3 py-1.5 text-[13px] font-bold ${i < 2 ? "border-ind bg-ind-l text-link" : "border-line text-muted"}`}>{t}</span>
          ))}
        </div>
        <div className="mt-5 w-full rounded-xl border-2 border-line bg-card p-3 text-left text-[14px] text-faint">Cuéntanos más (opcional)</div>
      </Body>
      <Footer>
        <Button>Enviar calificación</Button>
      </Footer>
    </Screen>
  );
}

/* Conductor Keko · aviso por WhatsApp */
export function ConductorWhatsapp() {
  return (
    <div className="flex h-full flex-col bg-[#ECE5DD] text-[#111827]">
      <div className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
        <div className="grid h-9 w-9 place-items-center rounded-full bg-[#ffffff] text-[#4F46E5]"><Icon name="shield" size={18} /></div>
        <div>
          <div className="text-[15px] font-bold">Tallerix</div>
          <div className="text-[12px] opacity-80">Cuenta de empresa</div>
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-hidden p-3">
        <div className="max-w-[85%] rounded-xl rounded-tl-none bg-[#ffffff] p-3 text-[14px] shadow-sm">
          <p className="font-bold">Hola Luis, tu unidad 0412 tiene cita 🔧</p>
          <p className="mt-1">Cambio de aceite · mañana 17:00</p>
          <p>Frenos y Suspensión Narvarte, Av. Universidad 1180</p>
          <p className="mt-1">Muestra tu código al llegar: <b>2599BFE3</b></p>
          <p className="mt-1 text-[12px] text-[#6B7280]">Ya está pagado por Keko. No pagues nada en el taller.</p>
          <div className="mt-2 grid gap-1.5 border-t border-[#E5E7EB] pt-2 text-center text-[14px] font-bold text-[#0B7DD6]">
            <span>Ver mi cita y QR</span>
            <span>Cómo llegar</span>
          </div>
          <div className="mt-1 text-right text-[11px] text-[#9CA3AF]">Ayer 16:02</div>
        </div>
        <div className="max-w-[85%] rounded-xl rounded-tl-none bg-[#ffffff] p-3 text-[14px] shadow-sm">
          <p>⏰ Recordatorio: tu cita es en 1 hora.</p>
          <div className="mt-1 text-right text-[11px] text-[#9CA3AF]">16:00</div>
        </div>
        <div className="ml-auto max-w-[70%] rounded-xl rounded-tr-none bg-[#DCF8C6] p-3 text-[14px] shadow-sm">
          <p>Ok, ahí estaré</p>
          <div className="mt-1 text-right text-[11px] text-[#9CA3AF]">16:04 ✓✓</div>
        </div>
      </div>
    </div>
  );
}
