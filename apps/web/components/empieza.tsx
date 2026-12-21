"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./ui";

type Guia = { id: string; etiqueta: string; titulo: string; pasos: [string, string, string][]; cta: [string, string]; iconos?: boolean; nota: string };

// [número/dato en mono, título corto, detalle de una línea]
const GUIAS: Guia[] = [
  {
    id: "auto", etiqueta: "Tengo un auto", titulo: "Tu primer servicio en 4 pasos",
    pasos: [
      ["01", "Entra con tu correo", "Te mandamos un código de 6 dígitos. Sin contraseñas."],
      ["02", "Registra tu auto", "Marca, modelo y año. Con el VIN se llenan solos."],
      ["03", "Elige servicio y taller", "Comparas precio cerrado y score. Agendas día y hora."],
      ["04", "Apruebas y listo", "Ves fotos del trabajo. Al aprobar, el taller cobra."],
    ],
    cta: ["/registro/particular", "Registrar mi auto"], nota: "Toma menos de 3 minutos.",
  },
  {
    id: "flota", etiqueta: "Tengo una flota", titulo: "Tu flota operando en una tarde",
    pasos: [
      ["01", "Da de alta tu empresa", "RFC y constancia fiscal. Quedas como gestor de flota."],
      ["02", "Sube unidades e invita", "Cada conductor entra con un código y ve solo sus unidades."],
      ["03", "Activa el pago", "Antes de aprobar la primera cita: saldo por SPEI o tarjeta corporativa."],
      ["04", "Apruebas cada cita", "Sin tu aprobación no se agenda nada. Todo queda en el tablero."],
    ],
    cta: ["/registro/empresa", "Registrar mi empresa"], nota: "El alta toma 5 minutos. El saldo se carga hasta la primera cita.",
  },
  {
    id: "taller", etiqueta: "Tengo un taller", titulo: "De alta y recibiendo autos",
    pasos: [
      ["01", "Da de alta tu taller", "RFC, constancia fiscal, ubicación en el mapa y fotos del lugar."],
      ["02", "Te revisamos", "En 1 a 2 días hábiles validamos el lugar y te activamos."],
      ["03", "Carga tus servicios", "Precio, duración, cupo diario y horario de cada servicio. 30 días sin comisión."],
      ["04", "Recibe y cobra", "Escaneas el QR, subes fotos y cobras al aprobar el cliente."],
    ],
    cta: ["/registro/taller", "Registrar mi taller"], nota: "El alta toma 10 minutos con las fotos a la mano.",
  },
  {
    id: "conocer", etiqueta: "Solo quiero conocer", titulo: "Qué pasa en cada cita",
    pasos: [
      ["boleta", "Precio y tiempo cerrados", "Lo que ves al agendar es lo que pagas y lo que tarda."],
      ["shield", "Pago protegido", "El taller cobra cuando apruebas el trabajo terminado."],
      ["camera", "Nada extra sin tu OK", "Si aparece algo más, te llega con foto y precio. Tú decides."],
      ["verificacion", "Garantía de 15 días", "Si algo falla, lo resolvemos con el taller."],
    ],
    cta: ["/#como-funciona", "Ver cómo funciona"], iconos: true, nota: "Sin costo para clientes: la comisión la paga el taller.",
  },
];

/** "Empieza aquí": guía de alta según quién eres. */
export function Empieza() {
  const [activa, setActiva] = useState("auto");
  const g = GUIAS.find((x) => x.id === activa)!;
  return (
    <div>
      <div role="tablist" aria-label="¿Quién eres?" className="flex flex-wrap gap-2 pb-1">
        {GUIAS.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === activa} onClick={() => setActiva(x.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-[15px] font-semibold transition-colors ${x.id === activa ? "border-ink bg-ind text-white" : "border-line bg-card text-ink hover:border-ink"}`}>
            {x.etiqueta}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-6 border border-line bg-card">
        <p className="border-b border-line px-6 py-4 text-[20px] font-semibold tracking-[-0.02em]">{g.titulo}</p>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
          {g.pasos.map(([n, t, d], i) => (
            <li key={t} className={`p-6 ${i ? "border-t border-line sm:border-t-0 sm:border-l" : ""} ${i === 2 ? "sm:border-l-0 sm:border-t lg:border-t-0 lg:border-l" : ""} ${i === 3 ? "sm:border-t lg:border-t-0" : ""}`}>
              {g.iconos ? <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-ink"><Icon name={n} size={22} /></span> : <span className="cifra text-[28px] font-medium text-senal-ink">{n}</span>}
              <h3 className="mt-3 text-[17px] font-semibold">{t}</h3>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line px-6 py-4">
          <span className="text-[14px] text-muted">{g.nota}</span>
          <Link href={g.cta[0]} className="rounded-full bg-ind px-5 py-2.5 text-[15px] font-semibold text-white">{g.cta[1]}</Link>
        </div>
      </div>
    </div>
  );
}
