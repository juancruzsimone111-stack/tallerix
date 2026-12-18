"use client";

import Link from "next/link";
import { useState } from "react";

type Guia = { id: string; etiqueta: string; titulo: string; pasos: [string, string, string][]; cta: [string, string] };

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
    cta: ["/registro/particular", "Registrar mi auto"],
  },
  {
    id: "flota", etiqueta: "Tengo una flota", titulo: "Tu flota operando en una tarde",
    pasos: [
      ["01", "Registra tu empresa", "Razón social y teléfono. Quedas como administrador."],
      ["02", "Carga saldo por SPEI", "La cuenta corriente paga cada servicio al aprobarlo."],
      ["03", "Sube tus unidades e invita", "Conductores ven solo sus unidades; tú apruebas los pagos."],
      ["04", "Agenda y controla", "Tablero de gasto, citas, facturas y exportación a Excel."],
    ],
    cta: ["/registro/empresa", "Registrar mi empresa"],
  },
  {
    id: "taller", etiqueta: "Tengo un taller", titulo: "De alta y recibiendo autos",
    pasos: [
      ["01", "Registra tu taller", "Datos, dirección y los servicios que haces."],
      ["02", "Pon tus precios", "Tú decides. Te mostramos si quedas barato, en rango o caro."],
      ["03", "Te activamos", "Revisamos tu taller en 1 a 2 días hábiles. 90 días sin comisión."],
      ["04", "Recibe y cobra", "Escaneas el QR, subes fotos y cobras al aprobar el cliente."],
    ],
    cta: ["/registro/taller", "Registrar mi taller"],
  },
  {
    id: "conocer", etiqueta: "Solo quiero conocer", titulo: "Qué pasa en cada cita",
    pasos: [
      ["$", "Precio cerrado", "El número que ves al agendar es el que pagas."],
      ["24h", "Pago retenido", "El taller cobra cuando apruebas. Si no respondes en 24 h, se aprueba solo."],
      ["+", "Nada extra sin tu OK", "Si el taller encuentra algo más, te lo propone y tú decides."],
      ["15d", "Garantía", "Si algo falla en 15 días, lo resolvemos con el taller."],
    ],
    cta: ["/contacto", "Hablar con el equipo"],
  },
];

/** "Empieza aquí": guía de alta según quién eres. */
export function Empieza() {
  const [activa, setActiva] = useState("auto");
  const g = GUIAS.find((x) => x.id === activa)!;
  return (
    <div>
      <div role="tablist" aria-label="¿Quién eres?" className="flex gap-2 overflow-x-auto pb-1">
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
              <span className="cifra text-[28px] font-medium text-senal-ink">{n}</span>
              <h3 className="mt-3 text-[17px] font-semibold">{t}</h3>
              <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line px-6 py-4">
          <span className="text-[14px] text-muted">Toma menos de 3 minutos.</span>
          <Link href={g.cta[0]} className="rounded-full bg-ind px-5 py-2.5 text-[15px] font-semibold text-white">{g.cta[1]}</Link>
        </div>
      </div>
    </div>
  );
}
