import Link from "next/link";
import { Logotipo } from "./marca";
import { Campana } from "./campana";
import type { ReactNode } from "react";
import { Icon } from "./ui";

/* ---------- Formato (México) ---------- */
export const pesos = (n: number | string) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(n));

const TZ = "America/Mexico_City";
export const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(/\.(?=\s|,|$)/g, "");
export const hora = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
export const hoyCdmx = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

/* ---------- Estados de cita ---------- */
const ESTADOS: Record<string, [string, "ind" | "ok" | "warn" | "err" | "gray"]> = {
  pendiente_pago: ["Falta pagar", "warn"],
  confirmada: ["Confirmada", "ind"],
  en_taller: ["En el taller", "ind"],
  en_proceso: ["En proceso", "warn"],
  terminada: ["Por aprobar", "warn"],
  aprobada: ["Aprobada", "ok"],
  en_disputa: ["En disputa", "err"],
  cancelada: ["Cancelada", "gray"],
  no_show: ["No se presentó", "err"],
};
export function Estado({ status }: { status: string }) {
  const [txt, tono] = ESTADOS[status] ?? [status, "gray"];
  const t = {
    ind: "bg-ind-l text-link border-ind-b",
    ok: "bg-ok-l text-ok-ink border-ok-b",
    warn: "bg-warn-l text-warn-ink border-warn-b",
    err: "bg-err-l text-err-ink border-err-b",
    gray: "bg-surf text-muted border-line",
  }[tono];
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[12px] font-bold ${t}`}>{txt}</span>;
}

/* ---------- Mensajes de error de la base, en español ---------- */
const ERRORES: Record<string, string> = {
  factura_cancelada: "El SAT reporta esa factura como cancelada. Sube una vigente.",
  factura_no_sat: "El SAT no encuentra esa factura. Revisa que esté timbrada y que el RFC y el total coincidan.",
  traslado_pin: "El PIN no coincide. Pídeselo a la persona que te entrega o recibe el auto.",
  traslado_ine: "Sube una foto de tu identificación para recoger el auto.",
  recepcion_incompleta: "Escribe el kilometraje y elige el nivel de gasolina.",
  recepcion_requerida: "Antes de terminar completa la recepción: 2 fotos del auto al llegar, kilometraje y gasolina.",
  falta_xml: "Sube el XML de tu factura.",
  xml_invalido: "Ese archivo no parece un CFDI timbrado. Sube el XML que te dio tu sistema de facturación.",
  factura_otro_rfc: "La factura no está a nombre de la empresa de esta orden. Revisa el RFC del receptor.",
  factura_otro_total: "El total de la factura no coincide con lo que se cobró en esta orden.",
  falta_csf: "Antes de tu primera recarga sube la constancia de situación fiscal de la empresa.",
  ya_pagado: "Ese cargo ya se te transfirió; para devolverlo escríbenos.",
  acepta_terminos: "Para crear tu cuenta acepta los términos y el aviso de privacidad.",
  sin_seleccion: "Selecciona al menos un pago.",
  rastreo_requerido: "Escribe la clave de rastreo de cada pago que marques.",
  no_atiende_vehiculo: "Ese taller no atiende tu auto. Elige otro de la lista.",
  no_show_temprano: "Podrás marcar que no llegó 30 minutos después de la hora de la cita.",
  clabe_invalida: "Esa CLABE no es válida: son 18 dígitos y el último es de verificación. Revísala en tu estado de cuenta.",
  campo_titular: "Escribe el nombre del titular de la cuenta.",
  campo_comprobante: "Sube la carátula del estado de cuenta.",
  precio_requerido: "Escribe el precio o marca \"No atiendo\".",
  traslado_no_disponible: "Esta cita ya no admite traslados.",
  traslado_faltan_datos: "Para un trasladista externo pon su nombre y su celular o correo.",
  traslado_falta_direccion: "Pon la dirección donde el taller recoge el vehículo.",
  traslado_error: "No pudimos guardar el traslado. Intenta de nuevo.",
  traslado_en_curso: "El traslado ya empezó: ya no se puede quitar.",
  traslado_paso_invalido: "Ese paso ya se registró. Actualiza la página.",
  traslado_foto_requerida: "Sube al menos una foto del vehículo.",
  vehicle_not_found: "Ese vehículo no existe o no es de tu empresa.",
  service_unavailable: "Ese servicio ya no está disponible.",
  booking_not_found: "No encontramos esa cita.",
  slot_too_soon: "El horario debe ser al menos 30 minutos en el futuro.",
  outside_schedule: "El taller no atiende en ese horario.",
  slot_taken: "Ese horario se acaba de ocupar. Elige otro.",
  insufficient_funds: "El saldo disponible de la cuenta corriente no alcanza. Carga saldo o registra una tarjeta corporativa para aprobar.",
  booking_not_cancellable: "Esta cita ya no se puede cancelar.",
  booking_not_completed: "La cita todavía no está terminada.",
  dispute_window_closed: "Ya pasaron las 24 horas para abrir una disputa.",
  invalid_state: "La cita no está en el estado correcto para esto.",
  evidence_required: "Sube al menos 2 fotos del trabajo terminado.",
  codigo_invalido: "El código no es válido o ya venció. Pide uno nuevo.",
  codigo_usado: "Ese código de invitación ya se usó. Pide uno nuevo a tu gestor de flota.",
  codigo_vencido: "Ese código venció (dura 24 horas). Pide uno nuevo a tu gestor de flota.",
  evidencia_requerida: "Agrega al menos una foto o un video que muestre el problema.",
  confirmar_borrado: "Para borrar tu cuenta escribe BORRAR en mayúsculas.",
  cuenta_con_citas: "Tienes citas abiertas. Termínalas o cancélalas antes de borrar tu cuenta.",
  archivo_invalido: "No pudimos leer el archivo. Usa la plantilla de Excel (.xlsx, máximo 2,000 filas).",
  extra_sin_servicio: "Elige el trabajo de tu catálogo. Si no lo tienes, agrégalo primero en Servicios y precios.",
  terminos_requeridos: "Para entrar, acepta los términos y el aviso de privacidad.",
  espera_reenvio: "Espera un minuto antes de pedir otro código.",
  rfc_requerido: "El RFC es obligatorio.",
  ubicacion_requerida: "Confirma la ubicación del taller en el mapa.",
  campo_csf: "Sube tu constancia de situación fiscal.",
  campo_fotos_exterior: "Sube al menos una foto de la fachada.",
  campo_fotos_interior: "Sube al menos una foto del área de trabajo.",
  campo_lat: "Confirma la ubicación del taller en el mapa.",
  reprogramar_tarde: "Ya no se puede reprogramar: faltan menos de 24 horas.",
  limite_correos: "Se alcanzó el límite de correos por hora. Intenta en una hora o entra desde el navegador donde ya iniciaste sesión.",
  enlace_invalido: "El enlace ya venció o se abrió en otro navegador. Pide uno nuevo desde aquí.",
  correo_invalido: "Escribe un correo válido.",
  envio_fallido: "No pudimos enviar el correo. Espera un minuto e intenta de nuevo.",
  datos_invalidos: "Revisa los datos del formulario.",
  campo_servicio_sin_precio: "Pon tu precio en cada servicio que marcaste. Puedes usar el sugerido como guía.",
  motivo_requerido: "Elige un motivo. Si eliges “Otro”, cuéntanos en pocas palabras qué pasó.",
  respuesta_corta: "Escribe tu versión con al menos 10 caracteres.",
  foto_invalida: "Sube fotos en JPG, PNG, WEBP o HEIC de hasta 10 MB.",
  monto_invalido: "El monto debe estar entre $500 y $5,000,000.",
  demasiadas_pendientes: "Ya tienes 5 recargas pendientes. Espera a que se acrediten o cancela alguna.",
  vehiculo_con_citas: "Ese vehículo tiene citas activas. Termínalas o cancélalas antes de archivarlo.",
  no_a_ti_mismo: "No puedes cambiar tu propio rol ni quitarte del equipo.",
  centro_en_uso: "Ese centro de costo tiene vehículos o citas. Reasígnalos antes de borrarlo.",
  rfc_invalido: "Revisa la razón social y el RFC (12 o 13 caracteres).",
  ya_calificada: "Esta cita ya tiene calificación.",
  garantia_vencida: "La garantía de 90 días ya venció.",
  recarga_no_encontrada: "No encontramos esa recarga.",
  sin_permiso: "No tienes permiso para hacer esto.",
  precio_fuera_de_rango: "Revisa el precio: debe ser mayor a cero.",
  ya_ofrecido: "Ese servicio ya está en tu catálogo.",
  resena_requiere_foto: "Para calificar con 1 o 2 estrellas, agrega una foto que muestre el problema.",
  ya_tienes_empresa: "Ya administras una empresa en Tallerix.",
  ya_tienes_taller: "Ya tienes un taller registrado.",
  sin_servicios: "Elige al menos un servicio con su precio.",
  registro_invalido: "Revisa los datos: nombre, dirección o razón social, y un teléfono de 10 dígitos.",
  descripcion_corta: "Cuéntanos un poco más: qué notas, cuándo pasa y desde cuándo.",
  ia_no_disponible: "El asistente no respondió. Elige el servicio de la lista mientras tanto.",
  pago_no_disponible: "El pago con tarjeta se activa muy pronto. Te avisaremos por correo.",
  extra_pendiente: "Hay un trabajo adicional esperando respuesta del cliente.",
  extra_no_encontrado: "Ese adicional ya no existe.",
  campo_nombre: "Escribe tu nombre (mínimo 2 letras).",
  campo_taller: "Escribe el nombre del taller.",
  campo_razon: "Escribe la razón social o el nombre de la empresa.",
  campo_direccion: "Escribe la dirección del taller.",
  campo_telefono: "Revisa el teléfono: deben ser 10 dígitos, por ejemplo 55 1234 5678.",
  campo_rfc: "Revisa el RFC.",
  campo_servicios: "Marca al menos un servicio y ponle precio.",
  campo_datos: "Revisa los datos marcados.",
  pago_fallido: "No pudimos abrir el pago. Intenta de nuevo en un momento.",
  pago_no_confirmado: "El pago no se completó. Tu horario sigue apartado unos minutos.",
  apartado_vencido: "Se venció el apartado antes de que se completara el pago. Te devolvimos el dinero; agenda de nuevo.",
  nota_requerida: "Escribe una nota que explique la decisión.",
  horario_invalido: "Revisa los horarios: abre antes de cerrar, de 1 a 20 lugares y al menos un día abierto.",
};
/* ---------- Mensajes de éxito ---------- */
const OKS: Record<string, string> = {
  recepcion: "Recepción guardada.",
  factura_subida: "Factura recibida. Ya programamos tu transferencia.",
  cargo_perdonado: "Perdonaste el cargo. Le devolvemos el 10% al cliente.",
  garantia_agendada: "Cita de garantía agendada. El cliente ya recibió el aviso.",
  reprogramada: "Listo, cambiamos el horario de tu cita.",
  propuesta_enviada: "Enviamos tu propuesta al cliente. Te avisamos cuando responda.",
  propuesta_rechazada: "Listo, mantienes tu horario original.",
  cuenta_verificada: "Cuenta verificada. Sus pagos en espera quedan programados.",
  cuenta_rechazada: "Cuenta rechazada. El taller recibe el motivo.",
  transferidos: "Pagos marcados como transferidos. El taller recibe el aviso con su clave de rastreo.",
  pago_fallido: "Pago marcado como fallido.",
  cuenta_enviada: "Recibimos tu cuenta. La revisamos y te avisamos en cuanto esté lista.",
  precio_auto: "Precio por auto guardado.",
  no_llego: "Registramos que el cliente no llegó. Se le cobró el 10% y la mitad es para ti.",
  reporte_enviado: "Recibimos tu reporte. El equipo de Tallerix lo revisa y te contacta.",
  avisos_guardados: "Guardamos cómo quieres recibir tus avisos.",
  recarga_cancelada: "Cancelamos la solicitud de recarga.",
  vehiculo_creado: "Agregamos el vehículo.",
  vehiculo_editado: "Guardamos los cambios del vehículo.",
  vehiculo_archivado: "Archivamos el vehículo. Ya no aparece para agendar.",
  miembro_agregado: "Agregamos a la persona al equipo.",
  invitacion_enviada: "Invitación guardada. Cuando esa persona entre con su correo, quedará en el equipo.",
  rol_cambiado: "Cambiamos el rol.",
  miembro_quitado: "Quitamos a la persona del equipo.",
  invitacion_cancelada: "Cancelamos la invitación.",
  centro_creado: "Creamos el centro de costo.",
  centro_editado: "Renombramos el centro de costo.",
  centro_borrado: "Borramos el centro de costo.",
  empresa_guardada: "Guardamos los datos de la empresa.",
  guardado: "Guardamos los cambios.",
  pagada: "Pago recibido. Tu cita quedó confirmada y el dinero protegido hasta que apruebes.",
  servicio_agregado: "Agregamos el servicio a tu catálogo.",
  respuesta: "Publicamos tu respuesta.",
  acreditada: "Recarga acreditada al saldo de la empresa.",
  rechazada: "Recarga rechazada.",
  resuelta: "Disputa resuelta y dinero movido.",
  cita_aprobada: "Aprobaste la cita. Ya está confirmada y el conductor recibió el aviso.",
  cita_rechazada: "Rechazaste la cita. El conductor verá tu nota.",
  por_aprobar: "Listo. Tu cita espera la aprobación de tu gestor de flota.",
  reenviado: "Te mandamos un código nuevo. El anterior ya no sirve.",
};
export const mensajeOk = (codigo?: string) => (codigo ? OKS[codigo] ?? null : null);

export const mensajeError = (codigo?: string) => (codigo ? ERRORES[codigo] ?? "Algo salió mal. Intenta de nuevo." : null);
export const codigoDeError = (m: string) => (m in ERRORES ? m : "desconocido");

export function Aviso({ error, ok }: { error?: string; ok?: string }) {
  const m = mensajeError(error);
  if (m) return <div role="alert" className="mb-4 rounded-xl border border-err-b bg-err-l px-4 py-3 text-[14px] font-bold text-err-ink">{m}</div>;
  const okTxt = ok ? mensajeOk(ok) ?? (ok.includes(" ") ? ok : null) : null;
  if (okTxt) return <div role="status" className="mb-4 rounded-xl border border-ok-b bg-ok-l px-4 py-3 text-[14px] font-bold text-ok-ink">{okTxt}</div>;
  return null;
}

/* ---------- Estructura ---------- */
type Nav = { href: string; label: string; icon: string };
export const navEmpresa: Nav[] = [
  { href: "/empresa", label: "Inicio", icon: "home" },
  { href: "/empresa/citas", label: "Citas", icon: "calendar" },
  { href: "/empresa/vehiculos", label: "Vehículos", icon: "car" },
  { href: "/perfil", label: "Perfil", icon: "user" },
];
/** Gestor de flota en el celular: lo urgente primero (pendientes). Lo pesado queda en /flota (computadora). */
export const navGestor: Nav[] = [
  { href: "/empresa", label: "Inicio", icon: "home" },
  { href: "/empresa/pendientes", label: "Pendientes", icon: "campana" },
  { href: "/empresa/citas", label: "Citas", icon: "calendar" },
  { href: "/empresa/vehiculos", label: "Vehículos", icon: "car" },
  { href: "/perfil", label: "Perfil", icon: "user" },
];
export const navDe = (rol: string) => (rol === "admin" ? navGestor : navEmpresa);
export const navParticular: Nav[] = [
  { href: "/mi", label: "Inicio", icon: "home" },
  { href: "/mi/citas", label: "Citas", icon: "calendar" },
  { href: "/mi/autos", label: "Vehículos", icon: "car" },
  { href: "/perfil", label: "Perfil", icon: "user" },
];
export const navTaller: Nav[] = [
  { href: "/taller", label: "Agenda", icon: "calendar" },
  { href: "/taller/cobros", label: "Cobros", icon: "wallet" },
  { href: "/perfil", label: "Perfil", icon: "user" },
];

/** Pantalla de la app: banda índigo arriba (modo claro B / índigo profundo en oscuro C) y menú abajo. */
type ItemMenu = { href: string; label: string };
/** Menú de cuenta según el espacio (particular, empresa o taller). */
function menuDe(nav?: Nav[]): ItemMenu[] {
  const base = nav?.[0]?.href ?? "";
  const comunes = [{ href: "/perfil", label: "Mi perfil y avisos" }, { href: "/ayuda", label: "Ayuda e instructivos" }, { href: "/inicio", label: "Menú principal" }];
  if (base.startsWith("/mi")) return [{ href: "/mi/autos", label: "Mis vehículos" }, { href: "/mi/autos?nuevo=1", label: "Agregar otro vehículo" }, { href: "/mi/citas?ver=todas", label: "Historial de citas" }, ...comunes];
  if (base.startsWith("/empresa")) return [{ href: "/empresa/pendientes", label: "Pendientes de aprobar" }, { href: "/empresa/vehiculos", label: "Vehículos de la flota" }, { href: "/flota", label: "Back office (computadora)" }, ...comunes];
  if (base.startsWith("/taller")) return [{ href: "/taller/cobros", label: "Cobros" }, { href: "/portal", label: "Back office (computadora)" }, ...comunes];
  return comunes;
}

export function Pantalla({ titulo, sub, nav, activo, atras, alertas, children }: {
  titulo: string; sub?: string; nav?: Nav[]; activo?: string; atras?: string; alertas?: { n: number; href: string }; children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-surf text-ink md:my-4 md:min-h-[calc(100dvh-2rem)] md:overflow-hidden md:rounded-3xl md:border md:border-line">
      <header className="bg-band px-5 pb-5 pt-4 text-band-ink">
        <div className="flex items-center gap-2">
          {atras && (
            <Link href={atras} aria-label="Atrás" className="-ml-2 grid h-9 w-9 place-items-center rounded-full">
              <Icon name="back" size={22} />
            </Link>
          )}
          <Logotipo alto={20} />
          <span className="flex-1" />
          {nav && <Campana />}
          {alertas && (
            <Link href={alertas.href} aria-label={`${alertas.n} pendientes de aprobar`} className="relative grid h-9 w-9 place-items-center rounded-full">
              <Icon name="lista" size={22} />
              {alertas.n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-senal px-1 text-[11px] font-bold text-white">{alertas.n}</span>}
            </Link>
          )}
          {nav && (
            <details className="relative">
              <summary aria-label="Menú" className="grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden">
                <Icon name="menu" size={22} />
              </summary>
              <div className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-card py-1 text-ink shadow-lg">
                {menuDe(nav).map((m) => <Link key={m.href} href={m.href} className="block px-4 py-2.5 text-[15px] hover:bg-surf">{m.label}</Link>)}
                <form action="/salir" method="post" className="border-t border-line"><button className="w-full px-4 py-2.5 text-left text-[15px] text-err-ink hover:bg-surf">Cerrar sesión</button></form>
              </div>
            </details>
          )}
        </div>
        <h1 className="mt-4 text-[28px] font-semibold leading-[1.1] tracking-[-0.02em]">{titulo}</h1>
        {sub && <p className="mt-1 text-[14px] text-band-muted">{sub}</p>}
      </header>
      <main className="flex-1 px-5 pb-8 pt-5">{children}</main>
      {nav && (
        <nav className="sticky bottom-0 grid border-t border-line bg-card pb-[max(env(safe-area-inset-bottom),12px)] pt-2" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-0.5 text-[11px] font-bold ${n.href === activo ? "text-link" : "text-faint"}`}>
              <Icon name={n.icon} size={22} />
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}

export function Boton({ children, variante = "primario", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" | "peligro" }) {
  const v = {
    primario: "bg-ind text-white",
    secundario: "bg-card text-link border-2 border-ind",
    peligro: "bg-card text-err-ink border-2 border-err-b",
  }[variante];
  return <button {...p} className={`flex h-12 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold disabled:opacity-50 ${v} ${className}`}>{children}</button>;
}

export function BotonLink({ href, children, variante = "primario" }: { href: string; children: ReactNode; variante?: "primario" | "secundario" }) {
  const v = variante === "primario" ? "bg-ind text-white" : "bg-card text-link border-2 border-ind";
  return <Link href={href} className={`flex h-12 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold ${v}`}>{children}</Link>;
}

export function Campo({ label, children, ayuda }: { label: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-[14px] font-bold text-ink-2">{label}</span>
      {children}
      {ayuda && <span className="mt-1 block text-[13px] text-muted">{ayuda}</span>}
    </label>
  );
}
export const input = "h-12 w-full rounded-lg border border-line bg-card px-3.5 text-[16px] text-ink outline-none transition-colors placeholder:text-faint focus:border-ink focus:ring-2 focus:ring-ink/10";

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[14px] text-muted">{children}</p>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="cifra mb-3 mt-7 text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted first:mt-0">{children}</h2>;
}
