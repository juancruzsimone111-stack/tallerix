/** Especificación OpenAPI 3.1 de la API pública de Tallerix. Fuente única para /docs y /api/v1/openapi.json. */

const err = (desc: string) => ({ description: desc, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });
const json = (ref: string, desc = "OK") => ({ description: desc, content: { "application/json": { schema: { $ref: `#/components/schemas/${ref}` } } } });
const lista = (ref: string) => ({
  description: "OK",
  content: { "application/json": { schema: { type: "object", properties: { data: { type: "array", items: { $ref: `#/components/schemas/${ref}` } }, has_more: { type: "boolean" } } } } },
});
const idPath = { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } };

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "API de Tallerix",
    version: "1.0.0",
    description:
      "Agenda, paga y controla el mantenimiento de tu flota con precio cerrado y pago protegido. " +
      "Todos los montos son en MXN sin IVA. Las fechas van en ISO 8601 con zona horaria.",
    contact: { name: "Tallerix" },
  },
  servers: [{ url: "https://tallerix.mx/api/v1", description: "Ambiente actual (privado)" }],
  security: [{ llave: [] }],
  tags: [
    { name: "Catálogo" },
    { name: "Vehículos" },
    { name: "Diagnóstico IA" },
    { name: "Ofertas" },
    { name: "Citas" },
    { name: "Cuenta corriente" },
  ],
  paths: {
    "/catalog": {
      get: { tags: ["Catálogo"], summary: "Lista el catálogo de servicios", security: [], responses: { 200: lista("Servicio") } },
    },
    "/vehicles": {
      get: {
        tags: ["Vehículos"], summary: "Lista los vehículos de tu flota",
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", default: 50, maximum: 200 } },
          { name: "starting_after", in: "query", description: "Paginación: id del último vehículo recibido", schema: { type: "string", format: "uuid" } },
        ],
        responses: { 200: lista("Vehiculo"), 401: err("Llave inválida") },
      },
      post: {
        tags: ["Vehículos"], summary: "Registra un vehículo",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehiculoNuevo" } } } },
        responses: { 201: json("Vehiculo", "Creado"), 422: err("Datos inválidos") },
      },
    },
    "/vehicles/{id}": {
      get: { tags: ["Vehículos"], summary: "Consulta un vehículo", parameters: [idPath], responses: { 200: json("Vehiculo"), 404: err("No encontrado") } },
    },
    "/diagnoses": {
      post: {
        tags: ["Diagnóstico IA"],
        summary: "Diagnostica un problema descrito en texto o fotos",
        description:
          "El agente clasificador devuelve el servicio del catálogo y su confianza. decision = directo (≥ 0.85), " +
          "confirmar (0.65–0.84: muestra el resultado con opción de cambiarlo) o catalogo (< 0.65: el usuario elige del catálogo).",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["vehicle_id", "description"], properties: {
            vehicle_id: { type: "string", format: "uuid" },
            description: { type: "string", minLength: 5, maxLength: 1000, example: "Rechina cuando freno, sobre todo despacio" },
            image_urls: { type: "array", maxItems: 3, items: { type: "string", format: "uri" } },
          } } } },
        },
        responses: { 200: json("Diagnostico"), 503: err("IA no disponible: usar el catálogo") },
      },
    },
    "/offers": {
      get: {
        tags: ["Ofertas"],
        summary: "Talleres disponibles para un servicio en una fecha",
        description: "Ordenados por score de calidad verificada y luego por distancia. Solo aparecen talleres con score ≥ 70.",
        parameters: [
          { name: "service_code", in: "query", required: true, schema: { type: "string", example: "FRE-DEL" } },
          { name: "date", in: "query", required: true, schema: { type: "string", format: "date", example: "2027-01-15" } },
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "vehicle_id", in: "query", description: "Unidad de tu flota: el precio sale de las reglas del taller por marca, modelo y versión, y se omiten los talleres que no la atienden.", schema: { type: "string", format: "uuid" } },
        ],
        responses: { 200: lista("Oferta") },
      },
    },
    "/bookings": {
      get: {
        tags: ["Citas"], summary: "Lista tus citas",
        parameters: [
          { name: "status", in: "query", schema: { $ref: "#/components/schemas/EstadoCita" } },
          { name: "vehicle_id", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "limit", in: "query", schema: { type: "integer", default: 50, maximum: 200 } },
        ],
        responses: { 200: lista("Cita") },
      },
      post: {
        tags: ["Citas"],
        summary: "Agenda una cita",
        description:
          "Congela el precio en tu cuenta corriente. Se cobra solo cuando apruebas el trabajo o pasan 24 h sin disputa. " +
          "Envía `external_ref` (tu número de orden) o la cabecera `Idempotency-Key` para evitar duplicados si reintentas.",
        parameters: [{ name: "Idempotency-Key", in: "header", schema: { type: "string" } }],
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CitaNueva" } } } },
        responses: {
          201: json("Cita", "Cita confirmada"),
          402: err("Saldo insuficiente"),
          409: err("Horario ocupado, fuera de horario o muy próximo"),
        },
      },
    },
    "/bookings/{id}": {
      get: { tags: ["Citas"], summary: "Consulta una cita con evidencia y checklist", parameters: [idPath], responses: { 200: json("CitaDetalle"), 404: err("No encontrada") } },
    },
    "/bookings/{id}/cancel": {
      post: {
        tags: ["Citas"], summary: "Cancela una cita",
        description: "Con 24 h o más de anticipación, el saldo se libera completo. Con menos, se cobra una penalización del 10% del servicio (late = true, penalty = monto) y se devuelve el 90%. La penalización se reparte 5% para el taller afectado y 5% para Tallerix.",
        parameters: [idPath], responses: { 200: json("Cita"), 409: err("La cita ya inició o no es cancelable") },
      },
    },
    "/bookings/{id}/approve": {
      post: {
        tags: ["Citas"], summary: "Aprueba el trabajo y libera el pago",
        description: "Solo para citas en estado terminada. Activa la garantía de 90 días.",
        parameters: [idPath], responses: { 200: json("Cita"), 409: err("La cita no está terminada") },
      },
    },
    "/bookings/{id}/dispute": {
      post: {
        tags: ["Citas"], summary: "Abre una disputa",
        description: "Dentro de las 24 h posteriores al cierre. El pago queda congelado y el árbitro resuelve en menos de 48 h.",
        parameters: [idPath],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["reason"], properties: { reason: { type: "string", minLength: 10 } } } } } },
        responses: { 201: json("Cita"), 409: err("Ventana de disputa cerrada") },
      },
    },
    "/wallet": {
      get: {
        tags: ["Cuenta corriente"], summary: "Saldo de la cuenta corriente",
        responses: { 200: { description: "OK", content: { "application/json": { schema: { type: "object", properties: {
          balance: { type: "number" }, frozen: { type: "number", description: "Congelado en citas en curso" }, available: { type: "number" }, currency: { type: "string" },
        } } } } } },
      },
    },
  },
  webhooks: Object.fromEntries(
    [
      ["booking.confirmed", "Se creó una cita y el monto quedó congelado."],
      ["booking.checked_in", "El taller escaneó el QR: el vehículo está en servicio."],
      ["booking.completed", "El taller terminó y subió evidencia. Empiezan las 24 h para aprobar o disputar."],
      ["booking.approved", "El trabajo se aprobó (por ti o automático a las 24 h) y el pago se liberó."],
      ["booking.disputed", "Se abrió una disputa; el pago sigue congelado."],
      ["booking.cancelled", "La cita se canceló. cancelled_by indica quién canceló (customer o workshop). Con menos de 24 h: si cancela el cliente, penalty = 10% del servicio; si cancela el taller, se devuelve el 100% y credit = 5% del servicio como saldo a favor."],
    ].map(([ev, desc]) => [
      ev,
      { post: { summary: ev, description: desc, requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/Evento" } } } }, responses: { 200: { description: "Responde 2xx para confirmar la recepción" } } } },
    ]),
  ),
  components: {
    securitySchemes: {
      llave: { type: "http", scheme: "bearer", description: "Llave de API: tlx_test_… (pruebas) o tlx_live_… (producción)" },
    },
    schemas: {
      Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, details: {} } } } },
      EstadoCita: { type: "string", enum: ["confirmada", "en_proceso", "terminada", "aprobada", "en_disputa", "cancelada", "no_show"] },
      Servicio: { type: "object", properties: {
        code: { type: "string", example: "FRE-DEL" }, name: { type: "string" }, category: { type: "string" }, description: { type: "string" },
        base_duration_min: { type: "integer" }, price_min: { type: "number" }, price_max: { type: "number" },
        fixed_price_eligible: { type: "boolean", description: "false = diagnóstico y presupuesto aparte" },
      } },
      VehiculoNuevo: { type: "object", required: ["brand", "model", "year"], properties: {
        fleet_code: { type: "string", description: "Tu número interno de unidad" }, brand: { type: "string" }, model: { type: "string" },
        year: { type: "integer" }, version: { type: "string" }, plate: { type: "string" }, vin: { type: "string", minLength: 17, maxLength: 17 },
        mileage_km: { type: "integer" }, cost_center_id: { type: "string", format: "uuid" },
      } },
      Vehiculo: { allOf: [{ $ref: "#/components/schemas/VehiculoNuevo" }, { type: "object", properties: { id: { type: "string", format: "uuid" }, created_at: { type: "string", format: "date-time" } } }] },
      Diagnostico: { type: "object", properties: {
        id: { type: "string", format: "uuid" }, service: { $ref: "#/components/schemas/Servicio" },
        confidence: { type: "number" }, decision: { type: "string", enum: ["directo", "confirmar", "catalogo"] },
        reason: { type: "string" }, alternatives: { type: "array", items: { type: "string" } },
      } },
      Oferta: { type: "object", properties: {
        workshop_service_id: { type: "string", format: "uuid" },
        workshop: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, address: { type: "string" }, lat: { type: "number" }, lng: { type: "number" }, score: { type: "number" }, tier: { type: "string" } } },
        price: { type: "number" }, currency: { type: "string" }, duration_min: { type: "integer" }, distance_km: { type: ["number", "null"] },
        available_slots: { type: "array", items: { type: "string", format: "date-time" } },
      } },
      CitaNueva: { type: "object", required: ["vehicle_id", "workshop_service_id", "scheduled_at"], properties: {
        vehicle_id: { type: "string", format: "uuid" }, workshop_service_id: { type: "string", format: "uuid" },
        scheduled_at: { type: "string", format: "date-time", example: "2027-01-15T10:00:00-06:00" },
        external_ref: { type: "string", description: "Tu número de orden. Evita duplicados." }, cost_center_id: { type: "string", format: "uuid" },
      } },
      Cita: { type: "object", properties: {
        id: { type: "string", format: "uuid" }, status: { $ref: "#/components/schemas/EstadoCita" }, external_ref: { type: ["string", "null"] },
        vehicle_id: { type: "string" }, workshop: { type: "object" }, service: { type: "object" }, price: { type: "number" }, currency: { type: "string" },
        scheduled_at: { type: "string", format: "date-time" }, qr_code: { type: "string", description: "Código que el conductor muestra en el taller" },
        checkin_at: { type: ["string", "null"] }, completed_at: { type: ["string", "null"] }, approval_deadline: { type: ["string", "null"] },
        approved_at: { type: ["string", "null"] }, late: { type: "boolean" }, penalty: { type: "number", description: "Penalización cobrada al cliente por cancelar con menos de 24 h (10%)" }, credit: { type: "number", description: "Saldo a favor abonado al cliente cuando el taller cancela con menos de 24 h (5%)" }, cancelled_by: { type: "string", enum: ["customer", "workshop"] },
      } },
      CitaDetalle: { allOf: [{ $ref: "#/components/schemas/Cita" }, { type: "object", properties: {
        evidence: { type: "array", items: { type: "object", properties: { kind: { type: "string" }, url: { type: "string" }, ai_validated: { type: ["boolean", "null"] } } } },
        checklist: { type: "array", items: { type: "object", properties: { position: { type: "integer" }, label: { type: "string" }, done_at: { type: ["string", "null"] } } } },
      } }] },
      Evento: { type: "object", properties: {
        id: { type: "integer" }, event: { type: "string" }, created_at: { type: "string", format: "date-time" }, data: { $ref: "#/components/schemas/Cita" },
      } },
    },
  },
} as const;
