export type VideoFlujo = { slug: string; titulo: string; sub: string; para: string; duracion: string };

// Videos de los flujos (1080p, voz en español). Archivos en /public/videos/<slug>.mp4 y póster <slug>.jpg.
export const VIDEOS: VideoFlujo[] = [
  { slug: "registro", titulo: "Registro y entrada", sub: "Cómo entra cualquier persona a Tallerix, sin contraseñas.", para: "Todos", duracion: "0:35" },
  { slug: "cliente", titulo: "Cliente particular", sub: "Agendar, pagar protegido y aprobar el trabajo.", para: "Si tienes un auto", duracion: "0:41" },
  { slug: "empresa", titulo: "Empresas y gestor de flota", sub: "Los conductores piden, el gestor aprueba.", para: "Si administras una flota", duracion: "0:35" },
  { slug: "traslados", titulo: "Conductor y trasladista", sub: "Quién lleva el vehículo al taller y lo regresa.", para: "Flotas y trasladistas", duracion: "0:35" },
  { slug: "taller", titulo: "El taller en el celular", sub: "Recibir con QR, trabajar y cobrar.", para: "Si tienes un taller", duracion: "0:30" },
  { slug: "portal-taller", titulo: "Portal del taller", sub: "Tablero, precios y reglas claras desde la computadora.", para: "Si tienes un taller", duracion: "0:25" },
  { slug: "disputas", titulo: "Disputas y garantías", sub: "Qué pasa si algo no quedó bien.", para: "Todos", duracion: "0:30" },
  { slug: "back-office", titulo: "Back office Tallerix", sub: "Lo que ve el equipo de Tallerix.", para: "Equipo Tallerix", duracion: "0:28" },
];

export const videoPorSlug = (slug: string) => VIDEOS.find((v) => v.slug === slug);
