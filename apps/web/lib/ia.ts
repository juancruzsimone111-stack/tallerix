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
