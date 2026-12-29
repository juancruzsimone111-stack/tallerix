import { generateText, Output } from "ai";
import { z } from "zod";
import { db } from "./db";

/** Modelo del agente clasificador. Se cambia con la variable TALLERIX_MODELO_CLASIFICADOR. */
const MODELO = process.env.TALLERIX_MODELO_CLASIFICADOR ?? "anthropic/claude-haiku-5.5";

export const Diagnostico = z.object({
  codigo: z.string().describe("Código del catálogo, o NINGUNO si no aplica ninguno"),
  confianza: z.number().min(0).max(1),
  razon: z.string().describe("Una frase en español de México para el cliente"),
  alternativas: z.array(z.string()).max(2).describe("Otros códigos posibles"),
});
export type Diagnostico = z.infer<typeof Diagnostico>;

/**
 * Agente 1 · Clasificador. Traduce lo que describe el cliente a un servicio del catálogo.
 * Umbrales del producto: ≥ 0.85 directo; 0.65–0.84 con "¿No es esto?"; < 0.65 manda al catálogo.
 */
export async function clasificar(input: {
  descripcion: string;
  vehiculo: { brand: string; model: string; year: number; mileage_km?: number | null };
  imagenes?: string[];
}) {
  const { data: catalogo } = await db().from("service_catalog").select("code, name, description");
  const lista = (catalogo ?? []).map((s) => `${s.code}: ${s.name} — ${s.description ?? ""}`).join("\n");

  const contenido: Array<{ type: "text"; text: string } | { type: "image"; image: URL }> = [
    {
      type: "text",
      text: `Vehículo: ${input.vehiculo.brand} ${input.vehiculo.model} ${input.vehiculo.year}${
        input.vehiculo.mileage_km ? `, ${input.vehiculo.mileage_km} km` : ""
      }.\nDescripción del cliente: """${input.descripcion}"""`,
    },
    ...(input.imagenes ?? []).slice(0, 3).map((u) => ({ type: "image" as const, image: new URL(u) })),
  ];

  const { output } = await generateText({
    model: MODELO,
    output: Output.object({ schema: Diagnostico }),
    system:
      "Eres el clasificador de servicios de Tallerix, un marketplace de mantenimiento vehicular en México. " +
      "Elige el único servicio del catálogo que mejor resuelve el problema. Si nada aplica con seguridad, usa DIA-GEN " +
      "(diagnóstico general) o NINGUNO. Nunca inventes códigos. Sé conservador con la confianza: no adivines.\n\nCatálogo:\n" +
      lista,
    messages: [{ role: "user", content: contenido }],
  });

  const umbral = output.confianza >= 0.85 ? "directo" : output.confianza >= 0.65 ? "confirmar" : "catalogo";
  return { ...output, umbral, modelo: MODELO };
}

/** Si la IA no responde (sin saldo o caída), se orienta por palabras clave. Se activa la IA con TALLERIX_IA_ACTIVA=1. */
export const iaActiva = () => process.env.TALLERIX_IA_ACTIVA === "1";

const PALABRAS: [RegExp, string][] = [
  [/fren|balata|rechin|chill/i, "FRE-DEL"],
  [/aceite|cambio de aceite|servicio menor/i, "ACE-SINT"],
  [/aline|balance|vibra|jala|se va de lado/i, "ALI-BAL"],
  [/afina|tironea|consume mucha gasolina|marcha/i, "AFI-MAY"],
  [/bater|no arranca|no prende/i, "BAT-CAM"],
  [/clima|aire acondicionado|no enfr/i, "AC-REC"],
  [/llanta|ponch/i, "LLA-CAM"],
  [/verifica/i, "VER-CDMX"],
  [/suspensi|amortig|golpeteo/i, "SUS-AMO"],
];

export async function clasificarPorPalabras(descripcion: string) {
  const { data } = await db().from("service_catalog").select("code").is("workshop_id", null);
  const existen = new Set((data ?? []).map((x) => x.code));
  const hit = PALABRAS.find(([r, c]) => r.test(descripcion) && existen.has(c));
  const codigo = hit?.[1] ?? (existen.has("DIA-GEN") ? "DIA-GEN" : "NINGUNO");
  return { codigo, confianza: hit ? 0.7 : 0.5, razon: hit ? "Por lo que describes, este es el servicio más probable. El taller lo confirma al revisar tu auto." : "Te recomendamos un diagnóstico general para encontrar la causa.", alternativas: [] as string[], umbral: "confirmar", modelo: "palabras-clave" };
}

/**
 * Agente 2 · Evidencia. Revisa que las fotos "después" muestren el trabajo del servicio. Sin saldo o sin respuesta,
 * no marca nada (la foto cuenta como válida) y lo revisa una persona si hay disputa.
 */
export async function validarEvidencia(input: { servicio: string; vehiculo: string; fotos: { id: string; url: string }[] }) {
  const Res = z.object({ fotos: z.array(z.object({ id: z.string(), valida: z.boolean(), razon: z.string() })) });
  const { output } = await generateText({
    model: MODELO,
    output: Output.object({ schema: Res }),
    system: "Revisas evidencias de talleres mecánicos en México. Para cada foto di si muestra plausiblemente el trabajo indicado en ese vehículo (pieza, zona o resultado). Marca no válida solo si es claramente otra cosa (pantalla, foto repetida, otro objeto). Responde en español de México.",
    messages: [{ role: "user", content: [
      { type: "text" as const, text: `Servicio: ${input.servicio}. Vehículo: ${input.vehiculo}. Fotos: ${input.fotos.map((f) => f.id).join(", ")}` },
      ...input.fotos.slice(0, 4).map((f) => ({ type: "image" as const, image: new URL(f.url) })),
    ] }],
  });
  return { ...output, modelo: MODELO };
}

/**
 * Agente 3 · Árbitro. Lee el reporte del cliente y la respuesta del taller y sugiere una decisión a Tallerix.
 * Nunca decide solo: la decisión final la toma una persona del equipo.
 */
export async function sugerirDisputa(input: { servicio: string; precio: number; reporte: string; respuesta: string | null }) {
  const Res = z.object({ decision: z.enum(["cliente", "taller", "parcial"]), reembolso_sugerido: z.number().min(0), razon: z.string(), confianza: z.number().min(0).max(1) });
  const { output } = await generateText({
    model: MODELO,
    output: Output.object({ schema: Res }),
    system: "Eres el árbitro de Tallerix (mantenimiento vehicular, México). Con el reporte del cliente y la respuesta del taller, sugiere: a favor del cliente (reembolso total), del taller (se libera el pago) o parcial (monto a devolver). Sé neutral y breve; explica en una o dos frases en español de México.",
    prompt: `Servicio: ${input.servicio} · precio ${input.precio} MXN.\nReporte del cliente: """${input.reporte}"""\nRespuesta del taller: """${input.respuesta ?? "Sin respuesta"}"""`,
  });
  return { ...output, modelo: MODELO };
}
