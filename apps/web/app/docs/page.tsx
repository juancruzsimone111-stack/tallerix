import type { ReactNode } from "react";
import { Logo } from "@/components/ui";
import { openapi } from "@/lib/openapi";

export const metadata = { title: "Manual de integración · Tallerix" };

const BASE = openapi.servers[0].url;

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl bg-[#1E1B4B] p-4 text-[13px] leading-relaxed text-[#E0E7FF]">
      <code>{children}</code>
    </pre>
  );
}

function Sec({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-b border-line py-10">
      <h2 className="font-serif text-[28px] font-bold text-ind-d">{title}</h2>
      <div className="mt-4 space-y-4 text-[16px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

const metodoColor: Record<string, string> = { get: "bg-ind-l text-link", post: "bg-ok-l text-ok-ink" };

const pasos = [
  ["Registra la unidad", `curl -X POST ${BASE}/vehicles \\
  -H "Authorization: Bearer tlx_test_TU_LLAVE" -H "Content-Type: application/json" \\
  -d '{"fleet_code":"0412","brand":"Nissan","model":"NV350","year":2022,"plate":"ABC-123"}'`],
  ["Diagnostica (opcional) o elige del catálogo", `curl -X POST ${BASE}/diagnoses \\
  -H "Authorization: Bearer tlx_test_TU_LLAVE" -H "Content-Type: application/json" \\
  -d '{"vehicle_id":"<id>","description":"Rechina al frenar desde hace una semana"}'

# → { "service": { "code": "FRE-DEL", ... }, "confidence": 0.94, "decision": "directo" }`],
  ["Busca talleres y horarios libres", `curl "${BASE}/offers?service_code=FRE-DEL&date=2027-01-15&lat=19.39&lng=-99.15" \\
  -H "Authorization: Bearer tlx_test_TU_LLAVE"`],
  ["Agenda la cita", `curl -X POST ${BASE}/bookings \\
  -H "Authorization: Bearer tlx_test_TU_LLAVE" -H "Content-Type: application/json" \\
  -H "Idempotency-Key: OT-2027-00123" \\
  -d '{"vehicle_id":"<id>","workshop_service_id":"<oferta>","scheduled_at":"2027-01-15T10:00:00-06:00","external_ref":"OT-2027-00123"}'

# → 201 { "status": "confirmada", "qr_code": "2599BFE3", "price": 850, ... }`],
  ["Recibe los avisos y aprueba", `# Tallerix te envía booking.completed con la evidencia lista.
curl -X POST ${BASE}/bookings/<id>/approve -H "Authorization: Bearer tlx_test_TU_LLAVE"
# Si no apruebas ni disputas en 24 h, el pago se libera solo.`],
];

const verificarNode = `import { createHmac, timingSafeEqual } from "node:crypto";

export function verificarFirma(cuerpo: string, cabecera: string, secreto: string) {
  const partes = Object.fromEntries(cabecera.split(",").map((p) => p.split("=")));
  const esperada = createHmac("sha256", secreto).update(\`\${partes.t}.\${cuerpo}\`).digest("hex");
  const vigente = Math.abs(Date.now() / 1000 - Number(partes.t)) < 300; // 5 minutos
  return vigente && timingSafeEqual(Buffer.from(esperada), Buffer.from(partes.v1));
}`;

const verificarPy = `import hmac, hashlib, time

def verificar_firma(cuerpo: bytes, cabecera: str, secreto: str) -> bool:
    partes = dict(p.split("=") for p in cabecera.split(","))
    esperada = hmac.new(secreto.encode(), f"{partes['t']}.".encode() + cuerpo, hashlib.sha256).hexdigest()
    vigente = abs(time.time() - int(partes["t"])) < 300
    return vigente and hmac.compare_digest(esperada, partes["v1"])`;

const errores = [
  ["400", "invalid_json", "El cuerpo no es JSON válido."],
  ["401", "unauthorized", "Falta la llave, es inválida o fue revocada."],
  ["402", "insufficient_funds", "No alcanza el saldo disponible de la cuenta corriente."],
  ["403", "forbidden", "La llave no tiene el permiso necesario."],
  ["404", "*_not_found", "El recurso no existe o no es de tu empresa."],
  ["409", "slot_taken · outside_schedule · slot_too_soon", "El horario no se puede reservar. Vuelve a consultar /offers."],
  ["409", "dispute_window_closed · booking_not_completed", "La cita no está en el estado correcto."],
  ["422", "validation_error", "Algún campo falta o no cumple el formato; ver details."],
  ["503", "ai_unavailable", "El diagnóstico con IA no respondió. Usa el catálogo."],
];

const estados = [
  ["confirmada", "Pagada y agendada. El monto está congelado."],
  ["en_proceso", "El taller escaneó el QR y empezó."],
  ["terminada", "Hay evidencia. Corren 24 h para aprobar o disputar."],
  ["aprobada", "Pago liberado al taller. Garantía de 15 días activa."],
  ["en_disputa", "Pago congelado hasta que resuelva el árbitro (< 48 h)."],
  ["cancelada", "Saldo liberado. Con menos de 24 h: si cancela el cliente se cobra el 10% (5% al taller, 5% a Tallerix); si cancela el taller se devuelve todo y el cliente recibe 5% de saldo a favor, que se descuenta al taller de su siguiente pago."],
];

export default function Docs() {
  const rutas = Object.entries(openapi.paths) as [string, Record<string, { summary: string; description?: string; tags: readonly string[] }>][];
  const menu = [
    ["inicio", "Introducción"], ["llaves", "Llaves y ambientes"], ["flujo", "Flujo en 5 pasos"], ["estados", "Estados de una cita"],
    ["webhooks", "Webhooks"], ["errores", "Errores"], ["referencia", "Referencia"],
  ];
  return (
    <div className="min-h-screen bg-card" data-theme="light">
      <div className="mx-auto grid max-w-[1180px] gap-10 px-6 lg:grid-cols-[220px_1fr]">
        <aside className="top-0 hidden h-screen py-10 lg:sticky lg:block">
          <Logo />
          <nav className="mt-8 flex flex-col gap-1 text-[14px]">
            {menu.map(([id, t]) => (
              <a key={id} href={`#${id}`} className="rounded-lg px-3 py-1.5 text-muted hover:bg-ind-l hover:text-link">{t}</a>
            ))}
            <a href="/api/v1/openapi.json" className="mt-4 rounded-lg border border-line px-3 py-2 font-bold text-link">Descargar OpenAPI</a>
          </nav>
        </aside>

        <main className="pb-24">
          <Sec id="inicio" title="Manual de integración">
            <p>
              Con la API de Tallerix tu sistema puede registrar vehículos, diagnosticar problemas con IA, encontrar talleres con precio
              cerrado, agendar citas y recibir avisos de cada etapa. El dinero se mantiene protegido en tu cuenta corriente y solo se
              libera al taller cuando el trabajo está validado.
            </p>
            <ul className="list-disc space-y-1 pl-6">
              <li>URL base: <code className="rounded bg-ind-l px-1.5 py-0.5 text-[14px]">{BASE}</code></li>
              <li>Formato: JSON en UTF-8. Montos en MXN sin IVA. Fechas en ISO 8601 con zona horaria.</li>
              <li>Especificación completa: <a className="font-bold text-link" href="/api/v1/openapi.json">OpenAPI 3.1</a>. Se importa directo en Postman, Insomnia o cualquier generador de clientes.</li>
            </ul>
          </Sec>

          <Sec id="llaves" title="Llaves y ambientes">
            <p>Cada empresa recibe dos llaves. Envíalas en la cabecera <code>Authorization</code>:</p>
            <Code>{`Authorization: Bearer tlx_test_a1b2c3...   # pruebas: no mueve dinero real
Authorization: Bearer tlx_live_a1b2c3...   # producción`}</Code>
            <p>
              Guardamos solo una huella de tu llave, nunca la llave completa: si la pierdes, se emite una nueva y la anterior se revoca.
              Permisos disponibles: <code>vehicles:read</code>, <code>vehicles:write</code>, <code>bookings:read</code>, <code>bookings:write</code>.
            </p>
          </Sec>

          <Sec id="flujo" title="Flujo en 5 pasos">
            {pasos.map(([t, c], i) => (
              <div key={t}>
                <h3 className="mb-2 text-[17px] font-bold">{i + 1}. {t}</h3>
                <Code>{c}</Code>
              </div>
            ))}
            <p className="text-[15px] text-muted">
              Reintentos seguros: si una llamada a <code>POST /bookings</code> se corta, repítela con el mismo <code>Idempotency-Key</code> o
              <code> external_ref</code>; recibirás la misma cita, no una nueva.
            </p>
          </Sec>

          <Sec id="estados" title="Estados de una cita">
            <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
              {["confirmada", "en_proceso", "terminada", "aprobada"].map((e, i) => (
                <span key={e} className="flex items-center gap-2">
                  <span className="rounded-full bg-ind-l px-3 py-1 text-link">{e}</span>
                  {i < 3 && <span className="text-faint">→</span>}
                </span>
              ))}
            </div>
            <table className="w-full text-left text-[15px]">
              <tbody>
                {estados.map(([e, d]) => (
                  <tr key={e} className="border-t border-line">
                    <td className="py-2 pr-4 font-mono text-[14px] font-bold">{e}</td>
                    <td className="py-2 text-muted">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sec>

          <Sec id="webhooks" title="Webhooks">
            <p>
              Registra una URL <b>https</b> y elige los eventos. Te enviamos un <code>POST</code> con el evento y la cita completa.
              Responde con un código 2xx en menos de 10 segundos; si no, reintentamos hasta 8 veces con espera creciente.
            </p>
            <table className="w-full text-left text-[15px]">
              <tbody>
                {Object.entries(openapi.webhooks).map(([ev, w]) => (
                  <tr key={ev} className="border-t border-line">
                    <td className="py-2 pr-4 font-mono text-[14px] font-bold">{ev}</td>
                    <td className="py-2 text-muted">{w.post.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>Cada aviso viene firmado. Verifica la cabecera <code>Tallerix-Signature: t=&lt;unix&gt;,v1=&lt;hmac&gt;</code> antes de confiar en él:</p>
            <h3 className="text-[16px] font-bold">Node.js / TypeScript</h3>
            <Code>{verificarNode}</Code>
            <h3 className="text-[16px] font-bold">Python</h3>
            <Code>{verificarPy}</Code>
          </Sec>

          <Sec id="errores" title="Errores">
            <Code>{`{ "error": { "code": "slot_taken", "message": "Ese horario ya está ocupado. Consulta /offers para ver horarios libres." } }`}</Code>
            <table className="w-full text-left text-[15px]">
              <thead><tr className="text-[13px] text-muted"><th className="py-2">HTTP</th><th>code</th><th>Qué significa</th></tr></thead>
              <tbody>
                {errores.map(([h, c, d]) => (
                  <tr key={c} className="border-t border-line">
                    <td className="py-2 pr-4 font-bold">{h}</td>
                    <td className="py-2 pr-4 font-mono text-[13px]">{c}</td>
                    <td className="py-2 text-muted">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sec>

          <Sec id="referencia" title="Referencia">
            {rutas.map(([ruta, metodos]) =>
              Object.entries(metodos).map(([m, op]) => (
                <div key={m + ruta} className="rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-md px-2 py-0.5 font-mono text-[13px] font-bold uppercase ${metodoColor[m]}`}>{m}</span>
                    <code className="text-[15px] font-bold">{ruta}</code>
                    <span className="text-[13px] text-faint">{op.tags[0]}</span>
                  </div>
                  <p className="mt-2 font-bold">{op.summary}</p>
                  {op.description && <p className="mt-1 text-[15px] text-muted">{op.description}</p>}
                </div>
              )),
            )}
            <p className="text-[15px] text-muted">Campos, tipos y ejemplos completos en la especificación OpenAPI.</p>
          </Sec>
        </main>
      </div>
    </div>
  );
}
