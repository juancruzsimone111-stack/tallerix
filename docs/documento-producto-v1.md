tallerix

Documento de Producto — Versión 1.0

Julio 2026

Marketplace B2B2C de mantenimiento vehicular con precio fijo, pago protegido e inteligencia artificial integrada. Este documento cubre la visión completa del producto: flujos, pantallas, IA, gobernanza y roadmap.

Preparado por: Juan Cruz Simone

CIFRAS DEL PROYECTO

750+ vehículos como primer cliente B2B (Keko Mobility) 5 agentes de IA integrados en el flujo

56 países potenciales vía RDA Mobility/Arval/Element 3 audiencias: cliente final, taller, empresa B2B

56% margen bruto por transacción 840x LTV/CAC ratio clientes B2B

CONTENIDO DEL DOCUMENTO

# Índice de secciones

Este documento cubre todo lo definido y trabajado para Tallerix desde el inicio del proyecto. Está organizado para que cualquiera entienda la visión completa antes de comenzar el desarrollo: qué se quiere construir, por qué cada decisión se tomó así, cómo funciona cada flujo, y qué está pendiente.

01 · EL PROBLEMA Y LA VISIÓN DEL PRODUCTO

› Por qué existe Tallerix y qué problema resuelve en detalle

› Los 4 pilares y cómo se refuerzan entre sí

› Las 3 audiencias y sus barreras de salida específicas

02 · IDENTIDAD VISUAL — ELECTRIC INDIGO

› Paleta completa con hexadecimales y reglas de uso por color

› Tipografía y filosofía de diseño

› Lo que se hace y lo que se evita explícitamente

03 · FLUJOS COMPLETOS PASO A PASO

› Flujo del cliente final (6 pasos con detalle de cada uno)

› Flujo del taller (6 pasos con detalle de cada uno)

› Flujo empresa B2B / gestión de flota (5 pasos)

04 · APP DEL CLIENTE — TODAS LAS PANTALLAS DESCRITAS

› Onboarding: bienvenida, email, OTP, vehículo (pantallas 01–04)

› Solicitud con IA: home, NLP, Vision IA, confirmación (05–08)

› Matching y pago: talleres, horario, escrow, QR (09–12)

› Ejecución y cierre: en curso, evidencia, calificación, cierre (13–16)

› Módulos adicionales: historial, pagos, preventivo, vehículos, perfil

05 · APP DEL TALLER — TODAS LAS PANTALLAS DESCRITAS

› Onboarding del taller: 8 pasos desde registro hasta activación (T01–T08)

› Operación diaria: dashboard, cita, ejecución, evidencia (T09–T12)

› Finanzas y métricas: cobros, score, agenda, negocio (T13–T16)

06 · BACK OFFICE — 3 ROLES WEB

› Admin Tallerix: visión global, reclamos, red, agentes IA

› Taller (web): dashboard, stock, reseñas, reclamos

› Empresa B2B: flota, downtime, presupuesto, solicitud masiva, OBD, permisos

› 8 módulos de gestión de flota descritos en detalle

07 · LOS 5 AGENTES DE INTELIGENCIA ARTIFICIAL

› Clasificador NLP, Vision IA, Árbitro, Motor de scoring, Agente predictivo

› Implementación técnica, umbrales de confianza y límites de cada agente

08 · DUE DILIGENCE — 12 CUESTIONAMIENTOS Y RESPUESTAS

› Precio fijo, fraude, regulación escrow, competencia, unit economics, y más

09 · GOBERNANZA LEGAL: TALLERIX × KEKO × RDA

› Análisis del ecosistema Tallerix

› 4 escenarios evaluados y el elegido (Escenario B — Warrants condicionales)

› 3 contratos pendientes

10 · ROADMAP DE LANZAMIENTO — 4 FASES

› Fase 0: cliente interno Keko + RDA

› Fase 1: CDMX mercado público

› Fase 2: expansión LATAM

› Fase 3: SaaS global vía Arval/Element

11 · STACK TECNOLÓGICO Y UNIT ECONOMICS

› Frontend, backend, IA, pagos — stack propuesto por el founder

› Flujo técnico del escrow paso a paso

› Unit economics: por transacción, break-even, y modelo de comisiones

12 · PENDIENTES Y PRÓXIMOS PASOS

› 3 sprints del MVP priorizados

› Pendientes de diseño, legales, y técnicos

01 · VISIÓN DEL PRODUCTO

# El problema que Tallerix resuelve

Llevar un vehículo al taller es, hoy, una de las experiencias más opacas del consumidor latinoamericano. No existe información confiable para elegir un taller, el precio final nunca es el precio que se cotizó, no hay mecanismo para reclamar si el trabajo estuvo mal hecho, y para las empresas con flotas, toda la gestión se hace con hojas de cálculo y WhatsApp.

El 67% de los servicios de mantenimiento tienen costos no comunicados antes de realizarse. El 42% de los reclamos post-servicio no se resuelven formalmente. Y no existe en ningún mercado de LATAM una plataforma que combine precio fijo + pago protegido + IA + gestión de flotas en un mismo sistema.

## Los 4 pilares de la solución

"El precio que ves en la app es el precio que pagás. Sin adicionales. El taller cobra solo cuando vos confirmás que el trabajo fue bien hecho."

### Pilar 1 — Precio cerrado siempre

El precio visible en la app es el precio final. El taller no puede cobrar adicionales sin una aprobación explícita del cliente dentro de la plataforma. Si detecta durante el servicio algo extra a resolver, debe solicitarlo a través de la app y el cliente decide si autoriza el gasto adicional. Si no autoriza, el taller completa el servicio original al precio acordado.

Esta regla es posible porque el pago ya está en custodia. El taller no puede presionar al cliente para pagar más porque el dinero ya está apartado por la cantidad acordada y no puede ser modificado unilateralmente.

### Pilar 2 — Escrow de pagos (Stripe Connect)

El cliente paga al reservar la cita. Ese dinero entra a una cuenta de custodia gestionada por Stripe Connect y no va al taller ni a Tallerix. Queda apartado esperando la validación del servicio. Cuando el cliente confirma el trabajo (o si no hace nada en 24 horas), el pago se libera automáticamente: 92% al taller en T+1 día hábil, 8% como comisión de Tallerix.

Este mecanismo resuelve simultáneamente el precio sorpresa (el taller sabe exactamente cuánto va a cobrar antes de empezar) y la garantía (el cliente tiene palanca real para reclamar porque el dinero todavía no se liberó). Sin el escrow, el precio fijo y la garantía serían solo promesas vacías.

### Pilar 3 — 5 Agentes de IA integrados

Cinco agentes de inteligencia artificial trabajan en simultáneo para hacer el sistema completamente automático. El Clasificador NLP identifica qué servicio necesita el vehículo a partir de texto libre. La Visión IA verifica las fotos de evidencia. El Árbitro resuelve disputas en menos de 48 horas. El Motor de Scoring calcula el score de cada taller en tiempo real. El Agente Predictivo proyecta el próximo servicio de cada vehículo. Los humanos sólo intervienen cuando un agente escala un caso porque su confianza es insuficiente.

### Pilar 4 — Garantía de 15 días verificable

Cada servicio completado viene con garantía de 15 días para el mismo problema. Si el problema reaparece, el taller lo resuelve sin costo. La garantía está registrada en la plataforma y es vinculante: si el taller se niega, el árbitro de IA activa el reembolso. Esto crea un incentivo muy concreto a hacer bien el trabajo la primera vez.

Los 4 pilares se refuerzan entre sí: el precio fijo funciona porque el escrow lo hace cumplible; el escrow funciona porque la IA verifica la evidencia; la garantía funciona porque el scoring castiga a los talleres que la activan con frecuencia; el scoring funciona porque determina quién aparece primero en los resultados.

## Las 3 audiencias y sus barreras de salida

### Cliente final — App móvil iOS + Android

Cualquier persona con un vehículo que necesite mantenimiento. No necesita saber de mecánica: describe el problema en texto libre o foto, y la IA identifica el servicio y propone el precio.

Barrera de salida: el historial completo de sus autos (servicios, fotos de evidencia, garantías activas, proyecciones) vive exclusivamente en Tallerix. Si el cliente se va, pierde acceso a esa historia que es completamente suya y que ningún otro sistema tiene.

### Taller mecánico — App móvil + Back office web

El proveedor del servicio. Propuesta de valor: más clientes sin esfuerzo de marketing, pago garantizado antes de empezar, sin gestión manual de citas, métricas del negocio que antes no existían.

Barrera de salida: el score de Tallerix es un activo real. Un taller con score 97 aparece primero en los resultados y accede a clientes que un taller nuevo nunca tendría. Ese score tarda meses en construirse y no es transferible. Salir de Tallerix es volver a cero.

### Empresa B2B / Flota corporativa — Back office web

Desde empresas con 5 vehículos hasta flotas de 1,000+. Primer cliente ancla: Keko Mobility México (750 vehículos para Mercado Libre y Walmart). Propuesta de valor: eliminar completamente la gestión manual del mantenimiento — sin llamadas, sin hojas de cálculo, sin sorpresas en la factura, con KPI de downtime en tiempo real.

Barrera de salida: el historial completo de la flota (costo total de propiedad por vehículo, historial de mantenimientos, reportes para seguros, proyecciones de gasto, datos de downtime) se acumula en Tallerix y es cada vez más valioso con el tiempo. Migrar significa perder años de datos.

02 · IDENTIDAD VISUAL

# Sistema de diseño — Electric Indigo

La paleta "Electric Indigo" fue seleccionada después de evaluar 6 propuestas distintas de identidad visual. La decisión fue tomada considerando tres criterios: asociación semántica con infraestructura financiera confiable (Stripe, Mercado Pago usan el mismo rango cromático), neutralidad cultural para expansión global (funciona en LATAM y en mercados europeos sin connotaciones negativas), y diferenciación total del mercado (ningún competidor en mantenimiento vehicular usa esta paleta en LATAM).

El nombre describe el tono de azul-violeta saturado (\#4F46E5) que domina la identidad. No es un azul corporativo genérico ni un violeta de IA — es un punto exacto en el espectro que comunica tecnología, confianza y precisión financiera al mismo tiempo. Cuando un cliente paga $1,450 MXN por adelantado sin conocer al taller, el color del botón de pago tiene que transmitir la misma seriedad que la app de su banco.

## Paleta de colores completa

### Colores principales — uso y reglas

| Hex | Nombre | Uso específico |
| :-: | :-: | :-: |
| \#4F46E5 | Indigo primario | Botones primarios, íconos de acción, CTA, elementos de decisión |
| \#1E1B4B | Indigo oscuro | Títulos H1, portadas, textos de mayor jerarquía visual |
| \#6366F1 | Indigo medio | Estados hover, variantes secundarias de acento |
| \#EEF2FF | Indigo claro | Fondos de tarjetas accent, estados seleccionados, highlights |
| \#C7D2FE | Indigo borde | Bordes en elementos accent, líneas divisoras en contexto indigo |
| \#7C3AED | Violeta IA | EXCLUSIVO para elementos y resultados de agentes de IA |
| \#F5F3FF | Fondo IA | Fondo de tarjetas y elementos relacionados con IA |

### Fondos y superficies

| Hex | Uso |
| :-: | :-: |
| \#FFFFFF | Fondo blanco base: pantallas de contenido, formularios, tarjetas sobre superficie |
| \#F4F4FF | Superficie de la app: fondo del contenedor principal de la app móvil |
| \#0A0A0A | Negro portada: slides de portada y cierre en presentaciones, nunca en la app |
| \#F9FAFB | Gris suave: fondos alternados en listas y tablas |
| \#E0E0FF | Borde neutro: bordes de tarjetas en contexto claro, sin énfasis |

### Colores semánticos — solo para estados

| Estado | Color | Hex fondo | Cuándo usarlo |
| :-: | :-: | :-: | :-: |
| Éxito | \#22C55E | \#F0FDF4 | Servicio completado, pago liberado, garantía activa, validación OK |
| Alerta | \#EAB308 | \#FFFBEB | Ventana de reclamo cerrándose, stock bajo mínimo, vencimiento próximo |
| Error | \#EF4444 | \#FEF2F2 | Disputas activas, errores de validación, estados críticos urgentes |

## Tipografía

### Cambria — titulares

Usada en H1, H2 de mayor jerarquía, el logotipo, y las portadas. Es una serif que comunica solidez y confianza, especialmente apropiada para una plataforma que maneja dinero. Tamaños: 52pt logotipo portada, 22pt H1, 16pt H2, 13pt H3 ocasional. Nunca se usa en body text ni en UI labels.

### Calibri — body y UI

Usada en todo el texto funcional: labels, descripciones, botones, navegación, formularios, subtítulos. Es limpia y extremadamente legible en pantallas pequeñas. Tamaños: 13pt subtítulos UI, 11pt body normal, 10pt texto secundario, 9pt captions y etiquetas pequeñas, 8pt eyebrows y tags.

## Reglas de diseño

### Filosofía central — una sola decisión por pantalla

El usuario nunca tiene que procesar más de una pregunta o acción a la vez. Si hay información adicional, se accede con "ver más" o "ver detalle" — no se vuelca todo en la pantalla principal. Esta filosofía viene de WhatsApp, Instagram y Mercado Libre: apps de consumo masivo que la gente aprende sin tutoriales. La diferencia con apps para profesionales o developers es que el usuario de Tallerix puede ser alguien de 60 años que usa WhatsApp y poco más.

### Reglas que se aplican siempre

✓ El indigo aparece SOLO donde hay acción o decisión. No se usa como decoración.

✓ El violeta (\#7C3AED) es EXCLUSIVO para la IA. El usuario aprende que violeta = IA.

✓ El verde (\#22C55E) solo para estados positivos confirmados y completados.

✓ El rojo (\#EF4444) solo para errores, disputas y estados que requieren acción urgente.

✓ El ámbar (\#EAB308) para alertas no urgentes pero que requieren atención pronto.

✓ Un solo botón primario (indigo sólido) por pantalla. Si hay más acciones, uno es secundario (borde indigo).

✓ Fondo blanco puro para pantallas de contenido. Superficie \#F4F4FF para el contenedor de la app.

### Lo que se evita explícitamente

✗ Texto de más de 3 líneas en pantallas móviles sin botón de "ver más".

✗ Mezclar el violeta de IA con el indigo de acción en el mismo componente.

✗ Fondos de colores distintos del blanco o la superficie en pantallas principales.

✗ Íconos de navegación sin label de texto — el usuario siempre sabe dónde está.

✗ Elementos decorativos sin función — cada elemento visual tiene un propósito.

✗ Gradientes, sombras fuertes, o efectos visuales complejos — el sistema es limpio y plano.

03 · FLUJOS DEL PRODUCTO

# Flujos completos por audiencia

Esta sección detalla el flujo completo de cada tipo de usuario. Los flujos están diseñados para ser lo más simples posible para el usuario final, sin sacrificar la complejidad técnica necesaria para que el sistema funcione correctamente.

## Flujo del cliente final — 6 pasos

### Paso 1 — Registro y alta de vehículo

El usuario descarga la app y crea su cuenta: email/Google/Apple, código OTP de 4 dígitos, y alta de al menos un vehículo. El vehículo se da de alta escaneando el VIN con la cámara (la IA detecta automáticamente marca, modelo y año) o ingresando los datos manualmente. Se pueden agregar hasta 10 vehículos por cuenta.

### Paso 2 — Solicitar un servicio

Tres vías de solicitud: texto libre (el Clasificador NLP identifica el servicio con 94%+ de confianza), foto del problema (Vision IA identifica el componente con 89%+ de confianza), o selección directa del catálogo. En todos los casos el sistema presenta la propuesta con precio cerrado para confirmación del usuario antes de continuar. Si la confianza de la IA es menor al 80%, redirige al catálogo en lugar de adivinar.

### Paso 3 — Elegir taller y horario

Lista de talleres ordenada por score verificado. El precio es idéntico en todos — los talleres compiten por calidad, no por precio. El usuario selecciona taller y horario. El slot se bloquea por 10 minutos mientras completa el pago. La disponibilidad es en tiempo real, sincronizada con la agenda configurada por cada taller.

### Paso 4 — Pagar con dinero protegido

El usuario paga antes de ir al taller. El dinero entra al escrow de Stripe Connect y no llega al taller hasta que el servicio esté validado. Medios de pago: tarjeta, OXXO, SPEI. Al pagar recibe un QR de check-in único y la confirmación de la cita. La garantía de 15 días se activa en este momento. Si cancela con más de 24h de anticipación, el reembolso es automático.

### Paso 5 — Llevar el auto y seguir el avance

El día de la cita el usuario llega, muestra el QR, y el taller lo escanea para iniciar el servicio. Desde ese momento el usuario sigue el avance con un checklist en tiempo real que el taller actualiza a medida que trabaja. El taller no puede cobrar adicionales sin solicitar aprobación explícita del usuario en la app. Si hay demoras, la app notifica automáticamente.

### Paso 6 — Validar, calificar y liberar el pago

Al terminar, el taller sube fotos de evidencia. El usuario tiene 24 horas para aprobar o abrir una disputa. Si aprueba: califica al taller y el pago se libera de inmediato. Si no hace nada en 24h: el pago se libera automáticamente. Si abre disputa: el Árbitro de IA analiza el caso y emite resolución en menos de 48 horas. Garantía activa por 15 días desde la validación.

## Flujo del taller — 6 pasos

### Paso 1 — Registro y validación automática

El taller ingresa su RFC y el sistema lo verifica automáticamente ante el SAT. Luego sube fotos obligatorias del local (fachada e interior) que la Visión IA valida para confirmar que es un taller real. Aprobación en menos de 2 horas. Sin visitas de inspección, sin papelería, 100% digital. Tener RFC activo en giro automotriz es el único requisito.

### Paso 2 — Configurar catálogo de servicios

La IA genera un catálogo inicial basado en el tipo de taller, zona geográfica, y servicios más demandados en el área. El taller confirma, ajusta precios, duraciones y repuestos. Los precios se validan contra rangos de mercado: muy por debajo señala posible fraude, muy por encima implica que no recibirá citas. El objetivo es que todos los talleres cobren precios justos dentro de rangos competitivos.

### Paso 3 — Configurar agenda y capacidad

El taller define días, horarios de atención y cantidad máxima de citas simultáneas. El sistema usa esta información para mostrar disponibilidad real al cliente. La IA muestra una estimación del ingreso potencial semanal basada en la demanda histórica de la zona para esos servicios.

### Paso 4 — Conectar cuenta de cobros

El taller conecta su cuenta bancaria: Stripe Connect (KYC digital, cobros en T+1 día hábil) o CLABE para transferencia directa. La comisión de Tallerix es 8% por transacción completada — el taller recibe el 92% restante. Sin incobrables: el cliente ya pagó al reservar, el dinero está garantizado antes de que el taller empiece a trabajar.

### Paso 5 — Recibir citas y ejecutar

Una vez activo, el taller aparece en resultados de búsqueda. Las citas llegan automáticamente sin llamadas ni WhatsApp. El día del servicio escanea el QR del cliente, inicia el trabajo y actualiza el checklist de tareas. Si detecta algo adicional, solicita aprobación del cliente a través de la app antes de proceder.

### Paso 6 — Subir evidencia y cobrar

Al terminar, el taller sube fotos obligatorias (sin fotos el sistema no permite cerrar el servicio ni recibir el pago). La Vision IA valida que las fotos correspondan al servicio declarado. Si el cliente no abre disputa en 24h, el pago se libera automáticamente. El historial de disputas y su resolución afecta directamente el score del taller.

## Flujo de empresa B2B / flota — 5 pasos

### Paso 1 — Alta corporativa y carga de flota

Validación fiscal automática (RFC). Carga de flota: individual o por CSV en lote. Asignación de conductores con permisos granulares: qué tipos de servicio puede solicitar cada conductor y hasta qué límite de gasto puede hacerlo sin aprobación del administrador.

### Paso 2 — Fondear la cuenta corporativa

Wallet corporativo con transferencia bancaria o tarjeta corporativa. Los fondos se congelan automáticamente al reservar cada servicio. Línea de crédito disponible para flotas grandes. Los servicios bajo el límite del conductor se aprueban automáticamente; los que lo superan requieren aprobación explícita del administrador.

### Paso 3 — Solicitar servicios (individual o masivo)

El administrador puede agendar para toda la flota a la vez. La IA busca la combinación óptima de talleres y horarios para minimizar el tiempo total de downtime de la flota. El conductor asignado a cada vehículo recibe automáticamente la dirección del taller, el QR de check-in y el horario.

### Paso 4 — El conductor lleva el auto

El conductor recibe la notificación completa y simplemente lleva el auto. No tiene que gestionar nada más. El administrador ve en tiempo real desde el back office qué vehículos están en taller, tiempo transcurrido, y estimado de regreso a circulación. KPI de downtime actualizado en vivo.

### Paso 5 — Control, reportes y facturación

El back office consolida todo: historial de la flota, gasto por vehículo y período, KPI de downtime con costo de oportunidad calculado automáticamente, proyecciones del mes siguiente, presupuesto anual con alertas de desvío. Factura consolidada mensual en formato XML SAT, exportable a SAP, Oracle y otros sistemas contables.

04 · APP DEL CLIENTE

# Descripción de todas las pantallas del cliente (16 pantallas)

La app del cliente tiene 16 pantallas de flujo principal más módulos adicionales. Filosofía: una sola decisión por pantalla. Fondo de la app: \#F4F4FF (superficie suave). Tarjetas: fondo blanco puro \#FFFFFF. El indigo aparece exclusivamente en botones, íconos activos, y elementos de decisión. El violeta solo en resultados de IA.

## Bloque 1 — Onboarding (pantallas 01–04)

### Pantalla 01 — Bienvenida

Fondo \#F4F4FF. Logotipo centrado: ícono escudo en cuadrado redondeado indigo + "tallerix" en Cambria Bold debajo. Tagline "El mantenimiento de tu auto. Sin sorpresas." Tag en indigoL "Precio fijo · siempre". Dos botones: primario "Empezar" (indigo sólido) y secundario "Ya tengo cuenta" (borde indigo, fondo blanco). Texto legal de términos en 9pt en el pie.

### Pantalla 02 — Email / registro social

Indicador de progreso de 3 pasos (primer punto activo en indigo). Título "Tu email" en Cambria, subtítulo "Para crear tu cuenta". Campo de email con borde indigo en estado focus. Separador "o continuá con" y tres botones sociales: Google, Apple, Facebook. Botón "Continuar" al pie.

### Pantalla 03 — Código OTP

Indicador de progreso en paso 2. Título "Código de verificación". El email del usuario aparece en indigo (confirmación visual de a dónde fue el código). Cuatro campos de dígito individuales: el primero activo en fondo indigoL con borde doble indigo, los demás en estado normal con borde gris. Countdown "¿No llegó? Reenviar (0:42)" en indigo. Botón "Verificar".

### Pantalla 04 — Alta de vehículo

Indicador de progreso en paso 3. Título "Tu auto". Zona de escaneo VIN: fondo indigoL, borde indigoXL punteado, texto "Apuntá la cámara al VIN del auto", tag violeta "Escanear VIN · IA" en el header de la zona. Separador "o cargá manualmente" y tres campos: Marca (selector), Modelo (selector) y Año (selector). Botón "Guardar y empezar".

## Bloque 2 — Solicitud de servicio con IA (pantallas 05–08)

### Pantalla 05 — Home

Header con logotipo Tallerix izquierda y avatar del usuario (iniciales en círculo indigo) derecha. Tarjeta "Tu auto activo" mostrando nombre del vehículo y link "Cambiar". Título "¿Qué necesita tu auto?" y tres opciones: grilla 2x1 con "Describirlo" (ícono lápiz, subtítulo "Escribí el problema") y "Mostrar foto" (ícono cámara, "La IA lo identifica"), más un botón ancho al pie "Ver catálogo completo →" en fondo indigoL. Barra de navegación inferior: Inicio (activo), Citas, Historial, Perfil.

### Pantalla 06 — Descripción + IA NLP

Flecha atrás en el header. Título "¿Qué le pasa a tu auto?". Campo de texto expandible con borde indigo activo y tag violeta "IA analizando" en el header del campo. Debajo: tarjeta en fondo violetL con borde \#DDD6FE mostrando el resultado del análisis — tag "Resultado · 94% confianza", nombre del servicio en 13pt bold, tags de precio y duración en indigoL. Link "¿No es esto? Modificar" en gris claro. Botón "Buscar talleres →".

### Pantalla 07 — Foto + Vision IA

Zona de cámara con fondo indigoL. Ícono de cámara centrado. Tag violeta "Vision IA listo" superpuesto en esquina inferior derecha. Barra de progreso del análisis en violeta con texto "Analizando · 78%". Resultado aparece en tarjeta verde (greenL, borde \#86EFAC): "Detectado · 89% confianza" y nombre del componente. Botón "Confirmar y buscar talleres".

### Pantalla 08 — Servicio confirmado

Tarjeta principal en greenL con borde verde: "Compatible con tu Toyota Corolla 2020", nombre del servicio en 16pt, descripción del alcance (eje, repuestos incluidos, garantía), y tres stats en fila: precio en indigo 20pt bold, duración en gray900, "0 sorpresas" en gray900. Link "¿No es lo que necesitás? Modificar". Botón "Ver talleres disponibles →".

## Bloque 3 — Matching, pago y confirmación (pantallas 09–12)

### Pantalla 09 — Lista de talleres disponibles

Header "Talleres cercanos" con el servicio y precio en indigo como referencia. Primer taller con borde doble indigo y badge flotante "Mejor match": nombre, distancia y barrio, precio igual para todos, estrellas de calificación, número de servicios y tag de score. Los demás talleres en tarjetas con borde gris normal, mismo layout sin el badge. Los talleres con score bajo el 70 no aparecen en los resultados.

### Pantalla 10 — Elegir horario

Nombre del taller en header con flecha atrás. Mini mapa de la zona del taller. Grilla de horarios disponibles: el seleccionado en fondo indigoL con borde doble indigo, los disponibles en fondo blanco con borde gris, los bloqueados en gris con texto tachado. Slot "Más →" al final para ver disponibilidad de días adicionales. Resumen al pie: taller, horario y duración. Botón "Reservar →".

### Pantalla 11 — Pago con escrow

Header "Pago seguro". Tabla resumen con filas: Servicio, Taller, Cuando, y fila Total con el monto en indigo 16pt bold. Tarjeta de escrow en fondo indigoL: título "Tu dinero está protegido" en bold, tres bullets explicando la protección (no llega al taller hasta confirmar, garantía 15 días, reembolso si algo sale mal). Tarjeta activa de la tarjeta guardada con borde doble indigo. Otras opciones de pago en borde gris. Botón primario "Pagar $X MXN".

### Pantalla 12 — Confirmación + QR de check-in

Ícono check en círculo indigo centrado en pantalla. Título "Cita confirmada", subtítulo con día, hora y taller. Tarjeta de QR en indigoL con borde indigoXL: texto "Mostrá este QR al llegar", código QR generado (grilla de cuadros en indigoD), nota al pie "$X en custodia · protegido". Link "Ver detalles completos →". Sin botón de acción primaria — la acción ya está hecha.

## Bloque 4 — Ejecución y cierre (pantallas 13–16)

### Pantalla 13 — Servicio en curso

Header "En curso ahora" con badge verde "Activo". Tarjeta en indigoL con borde doble indigo: nombre del taller y servicio, tiempo transcurrido, fin estimado, barra de progreso en indigo. Lista de tareas del checklist: tarea completada (círculo indigo sólido con check), tarea en proceso (círculo violeta con spinner animado), tarea pendiente (círculo gris vacío). Tarjeta en amberL al pie: "$X en custodia hasta que confirmés el trabajo".

### Pantalla 14 — Trabajo terminado

Header "Servicio terminado" con badge verde. Tarjeta greenL: "El taller subió las fotos del trabajo", grilla 3x1 de thumbnails de fotos, tag violeta "IA verificó · confianza 91%". Tarjeta amberL con countdown de la ventana de reclamo (barra de progreso al 99%, "23:47 hs restantes"), texto "Si no reclamás, el pago se libera automáticamente". Link "¿Algo salió mal? Abrir reclamo". Botón "Todo bien · Calificar →".

### Pantalla 15 — Calificación

Título "¿Cómo estuvo?" con nombre del taller y servicio. Estrellas de calificación en ámbar (tappables). Grilla de tags de calidad: Puntual, Prolijo, Rápido, Amable — seleccionados en indigoL, no seleccionados en gris claro. Campo de comentario opcional. Nota al pie "Al calificar, el pago se libera al taller". Botón "Enviar calificación".

### Pantalla 16 — Ciclo completo

Ícono check en círculo indigo. Título "Todo listo". Texto "Pago liberado al taller. Garantía activa por 15 días." Tarjeta en indigoL: Servicio (Completado ✓ verde), Garantía (15 días activa en indigo), Próx. service (En \~5,000 km en indigo). Dos botones secundarios en fila: "Historial" y "Factura PDF". Botón primario "Nuevo servicio".

## Módulos adicionales de la app cliente

### Historial de reparaciones — 3 pantallas

Pantalla 1 (lista): todos los servicios cronológicos con estado. Pantalla 2 (detalle): información del servicio, fotos de evidencia, estado de garantía, botones "Descargar factura" y "Reclamar garantía". Pantalla 3 (por vehículo): gráfico de gasto mensual, costo total acumulado, número de servicios, taller favorito, y "Descargar historial PDF".

### Pagos y facturación — 3 pantallas

Pantalla 1 (mis pagos): lista con estado (Liberado, En custodia, Reembolsado). Pantalla 2 (métodos): tarjetas guardadas con predeterminada en borde doble indigo, otras en borde gris, botón "+ Agregar tarjeta". Pantalla 3 (nueva tarjeta): campos de número, vencimiento, CVV, nombre, badge PCI DSS, checkbox "Guardar como predeterminada", botón "Guardar tarjeta".

### Mantenimiento preventivo — 2 pantallas

Pantalla 1 (próximos servicios): lista por urgencia visual — urgentes en amberL con barra de urgencia y botón "Agendar ahora", futuros en blanco con borde gris. Pantalla 2 (proyección 12 meses): monto total estimado por IA en indigo 20pt, lista de servicios proyectados con mes y costo, link "Activar recordatorios automáticos →".

### Mis vehículos — 3 pantallas

Pantalla 1 (lista): vehículo activo con borde doble indigo y tag "Activo", inactivos en borde gris, botón "+ Agregar otro auto". Pantalla 2 (alta): escáner VIN con IA, campos manuales como fallback. Pantalla 3 (detalle): datos del vehículo, número de servicios en Tallerix, botones "Editar" en indigoL y "Eliminar" en redL.

### Perfil y configuración — 4 pantallas

Pantalla 1 (perfil): avatar, lista de secciones con flechas (Datos personales, Mis vehículos, Métodos de pago, Notificaciones, Idioma, Soporte), "Cerrar sesión" en rojo. Pantalla 2 (datos personales): campos editables, botón "Guardar cambios". Pantalla 3 (notificaciones): lista de tipos con toggle individual. Pantalla 4 (soporte): acceso al Centro de ayuda, lista de opciones, tarjeta de IA "Respondemos en menos de 2 horas."

05 · APP DEL TALLER

# Descripción de todas las pantallas del taller (16 pantallas)

La app del taller tiene 8 pantallas de onboarding y 8 de operación diaria. Misma paleta Electric Indigo que la app del cliente para consistencia de marca, pero el tono es más operativo y denso en información porque el taller es un usuario profesional con mayor tolerancia a la complejidad.

## Bloque 1 — Onboarding del taller (pantallas T01–T08)

### Pantalla T01 — Bienvenida para talleres

Misma estructura que la app del cliente pero con subtítulo "Para talleres" en Calibri Medium. Tagline "Recibí citas automáticas. Cobrá siempre." Lista de 3 beneficios clave en tarjeta blanca: citas sin llamadas, cliente paga antes, alta en menos de 2 horas. Dos botones: "Registrar mi taller" (primario indigo) y "Ya tengo cuenta" (secundario).

### Pantalla T02 — RFC y validación SAT

Indicador de progreso de 5 pasos. Título "RFC del taller", subtítulo "Lo verificamos ante el SAT en segundos". Campo de RFC con borde indigo en estado focus. Tarjeta de resultado de validación en greenL: badge "Verificado ante SAT", nombre legal del taller, estado fiscal y giro automotriz. Campos pre-llenados con el nombre legal (editables). Campo opcional para nombre comercial distinto al legal. Botón "Continuar →".

### Pantalla T03 — Fotos del local

Paso 2 del indicador. Título "Fotos del taller", subtítulo "La IA verifica que sea un taller real". Grilla 2x2 de zonas de carga: Fachada e Interior con borde doble indigo y tag "Obligatoria"; Área de trabajo y Adicional con borde gris punteado (opcionales). Tarjeta violetL con barra de progreso del análisis de Vision IA. Botón "Continuar →" deshabilitado hasta que la IA valide las fotos obligatorias.

### Pantalla T04 — Catálogo de servicios

Paso 3. Título "Tus servicios". Tarjeta violetL con tag "X servicios sugeridos · editables". Lista de servicios pre-cargados por la IA con nombre, precio y duración, y link "Editar" en indigo para cada uno. El servicio más popular de la zona en fondo indigoL con borde indigo (destacado). Botón punteado "+ Agregar servicio propio" al pie. Botón "Continuar →".

### Pantalla T05 — Agenda

Paso 4. Título "Tu agenda". Sección de días: grilla de 7 días de la semana — activos en indigoL con borde indigo, inactivos en gris (domingo desactivado por defecto). Campos de horario apertura y cierre en grilla 2 columnas. Stepper "+/-" para citas simultáneas máximas. Tag violeta al pie con estimación del Agente Predictivo: "X citas/semana · \~$XX,000 MXN est." Botón "Continuar →".

### Pantalla T06 — Cuenta de cobros

Paso 5. Título "Cuenta de cobro". Tarjeta Stripe Connect con borde doble indigo (recomendado): logo, nombre, subtítulo "cobros en T+1 día" y "KYC 100% digital". Tarjeta CLABE en borde gris (alternativa). Desglose de comisiones: "Vos recibís \~92%" en indigo y el 8% de Tallerix explicado. Botón "Conectar mi banco".

### Pantalla T07 — Revisión y auditoría IA

Título "Verificando tu taller". Lista de verificaciones con estado: Datos fiscales (badge verde), Fotos del local (badge verde), Precios en rango de mercado (badge verde), Cruce final de datos (badge violeta "Verificando..."). Tarjeta indigoL: "Aprobación en menos de 2 horas. Te avisamos por notificación." Botón deshabilitado "Esperando aprobación..." en indigoXL.

### Pantalla T08 — Taller activado

Check en círculo indigo centrado. Título "Taller activo". Subtítulo "Empezás a recibir citas. Ya aparecés en los resultados." Tarjeta indigoL con métricas iniciales: Score inicial (97/100), Servicios activos configurados, Comisión (8% · tier estándar). Botón "Ver mi dashboard".

## Bloque 2 — Operación diaria (pantallas T09–T12)

### Pantalla T09 — Dashboard diario

Header con nombre del taller y badge de score actual. KPIs del día en grilla 2x2: citas totales (número en indigo 22pt), monto en custodia (en ámbar), citas completadas, alertas activas. Lista "Próximas citas": la cita actual con borde doble indigo y "Ahora" en indigo bold, las próximas en borde gris con horario en gris. Cada cita: nombre del cliente, vehículo (modelo y año), servicio y duración. Barra de navegación: Hoy (activo), Agenda, Cobros, Perfil.

### Pantalla T10 — Detalle de cita + QR check-in

Header con nombre del cliente. Tarjeta principal indigoL con borde doble indigo: vehículo (modelo, año, patente/placa), servicio y duración. Monto en custodia en indigo 16pt con badge amberL "Protegido". Sección de check-in: "Escaneá el QR del cliente" con zona de lector en indigoL punteado. Link "O ingresá el código manualmente". Botón "Iniciar servicio".

### Pantalla T11 — Servicio en ejecución

Header "En ejecución" con badge verde "Activo". Tarjeta indigoL con borde doble indigo: nombre, servicio, tiempo transcurrido, fin estimado, barra de progreso. Checklist de tareas: completadas (círculo indigo sólido + check), en proceso (círculo violeta con spinner), pendientes (círculo gris vacío). Botón punteado "+ Reportar trabajo adicional" que abre modal para solicitar aprobación del cliente antes de proceder.

### Pantalla T12 — Subir evidencia

Header "Subir evidencia" con badge ámbar "Obligatorio". Tarjeta amberL: "Sin fotos no se libera el pago." Grilla 2x2: fotos antes con badge greenL "✓ subida", fotos después listas para cargar con borde doble indigo, zona adicional en punteado gris. Tarjeta violetL con barra de progreso: "Vision IA verificando..." Botón "Completar evidencia para cobrar" deshabilitado hasta tener mínimo 2 fotos válidas aprobadas por la IA.

## Bloque 3 — Finanzas y métricas (pantallas T13–T16)

### Pantalla T13 — Cobros

Título "Cobros". Tarjeta indigoL con borde indigoXL: "Balance disponible" en 10pt, monto disponible en 26pt indigo, "MXN · listo para transferir". Subgrilla 2x2: En custodia (monto en ámbar), Este mes (monto en gray900). Lista de últimos movimientos: punto verde, descripción y cliente, monto en verde con "+". Botón primario "Transferir a mi banco". Tab "Cobros" activo en la barra.

### Pantalla T14 — Score y tier

Título "Mi score". Tarjeta indigoL con borde doble indigo: tag "Tier Premium" o "Tier Estándar" según el score, número del score en 48pt indigo, "de 100 · top X% de talleres", barra de progreso al porcentaje del score. Tarjeta gris con desglose: Puntualidad (verde si cumple, rojo si no), Cancelaciones, Reseñas negativas (puntos restados). Tarjeta violetL con recomendación específica del Agente IA para mejorar el score (ej: "Respondé la reseña de Sandra K. para recuperar 3 puntos.").

### Pantalla T15 — Vista de agenda semanal

Título "Agenda · Hoy". Selector de días en scroll horizontal: día activo en indigoL con borde indigo, resto en gris. Timeline de citas por hora: cita completada en greenL (badge "Completado ✓"), cita urgente en indigoL con borde doble indigo y "En X min", citas futuras en gris claro. Slots libres en borde punteado con texto "Slot libre".

### Pantalla T16 — Métricas del negocio

Título "Mi negocio · \[Mes actual\]". Grilla 2x2 de KPIs: Ingresos del mes (indigo con % de cambio), Servicios totales (con variación numérica), Satisfacción promedio, Cancelaciones (verde si es 0). Sección "Servicios más pedidos": barras horizontales por tipo de servicio mostrando cantidad relativa. Tarjeta violetL con insight accionable del Agente IA específico para ese taller.

06 · BACK OFFICE — TRES ROLES DIFERENCIADOS

# Back office: Admin Tallerix, Taller y Empresa B2B

El back office de Tallerix tiene tres interfaces web completamente diferenciadas. Los clientes finales no tienen back office — toda su gestión ocurre desde la app móvil. Cada interfaz web muestra solo la información y las acciones relevantes para ese tipo de usuario. El layout base es sidebar (navegación) + área de contenido principal.

## Back office Admin Tallerix — Superusuario

Esta es la interfaz del equipo de Tallerix. Tiene visión global de toda la plataforma: todos los talleres, todos los clientes, todas las transacciones, y el estado de los 5 agentes de IA. Puede suspender talleres, modificar tiers de comisión, resolver disputas escaladas por la IA, y ver los logs del sistema.

### Sección BO1 — Dashboard global

Cuatro KPIs en tiempo real: facturación del mes (con % de variación vs anterior), número de citas activas ahora mismo, talleres activos totales (con alertas de suspensión pendientes), NPS de la plataforma. Gráfico central de facturación de los últimos 7 días con barras reales más proyección de 3 días del Agente Predictivo (en violeta con opacidad reducida para diferenciarlo visualmente de los datos reales). Panel lateral de alertas activas: disputas urgentes, talleres en riesgo de suspensión, notificaciones del árbitro IA con casos listos para revisión, nuevos talleres validados.

### Sección BO2 — Reclamos activos

Lista de todos los reclamos abiertos con estado detallado: cliente y taller involucrado, monto en disputa, tiempo transcurrido desde la apertura, tipo de reclamo (calidad, demora, facturación, garantía), estado del árbitro (analizando, decisión lista, requiere revisión manual). Cada reclamo expandible para ver el historial completo del caso y la evidencia de ambas partes. El admin puede intervenir manualmente cuando la confianza del árbitro es menor al 70%.

### Sección BO3 — Red de talleres

Tabla completa de todos los talleres en la plataforma con filtros por ciudad, tier (Estándar/Premium/Elite), rango de score, y estado (activo, suspendido, en validación). Cada fila muestra: nombre, score actual, servicios del mes, facturación, tier, y estado. El admin puede desde esta pantalla: suspender talleres, cambiar su tier de comisión, ver el historial de incidentes de un taller específico, y reactivar talleres suspendidos.

### Sección BO4 — Estado de los agentes de IA

Panel de monitoreo de los 5 agentes. Para cada agente: nombre, operaciones procesadas hoy, confianza promedio de las últimas 100 operaciones, estado del servicio (online/degradado/offline), y últimas alertas. Si la confianza baja del umbral configurado, genera alerta automática. El admin puede revisar los casos donde la IA tuvo baja confianza para identificar patrones y mejorar el modelo.

## Back office del Taller — Visión operativa web

Complementa la app móvil del taller para tareas que requieren pantalla grande: gestión de catálogo y precios, análisis de métricas históricas, respuesta a reseñas, y gestión de stock. El taller usa la app móvil para la operación del día a día y el back office web para la gestión estratégica y administrativa.

### Sección BT1 — Dashboard web del taller

Más rico que el dashboard de la app móvil: gráfico de ingresos históricos de 3 meses con proyección, comparación de servicios vs mes anterior, desglose de ingresos por tipo de servicio (qué servicios generan más revenue), y horas/días de mayor demanda. El insight del Agente IA aparece con más contexto y el fundamento del análisis, no solo la recomendación final.

### Sección BT2 — Gestión de stock de repuestos

Lista completa del inventario con niveles actuales vs mínimos configurados, valor total del inventario, y estado visual de cada item (normal verde, bajo mínimo ámbar, agotado rojo). Los items bajo mínimo están destacados al top de la lista. El sistema puede generar alertas de reposición automáticas y calcular días de stock restante basado en el ritmo de consumo de las últimas 4 semanas.

### Sección BT3 — Reseñas con respuesta inline

Lista de todas las reseñas recibidas con campo de respuesta directamente en la misma tarjeta — sin salir a otra pantalla de detalle. Las reseñas sin responder aparecen primero y con un indicador visual. Responder a una reseña negativa específica puede recuperar puntos de score según la política de Tallerix (esto se calcula automáticamente y se muestra junto al campo de respuesta).

### Sección BT4 — Reclamos activos del taller

Vista de reclamos específica para el taller: detalle del caso, evidencia del cliente, análisis del Árbitro de IA, y plazo para presentar descargo. El taller puede subir evidencia adicional directamente. Los reclamos con mayor urgencia están al top con countdown visible. Historial de reclamos anteriores con la resolución de cada uno.

## Back office Empresa B2B — Gestión de flota corporativa

La interfaz más compleja del sistema. Diseñada para empresas desde 5 hasta 10,000+ vehículos. El primer cliente ancla (Keko Mobility, 750 vehículos) ya tiene definidas las necesidades específicas que guiaron el diseño de este back office.

### Sección BB1 — Dashboard de flota

Vista en tiempo real de todos los vehículos con estado actual: en circulación (verde), en taller (ámbar), sin servicio reciente o con mantenimiento vencido (rojo). KPIs en el header: porcentaje de flota disponible, vehículos actualmente en taller, servicios del mes, gasto total del mes. Mapa opcional con ubicación de vehículos si tienen telemetría OBD instalada.

### Sección BB2 — Downtime y costo de oportunidad

Módulo crítico para empresas de logística. Calcula automáticamente el tiempo que cada vehículo estuvo fuera de circulación por mantenimiento y lo multiplica por el costo por hora configurado por la empresa. Muestra el costo de oportunidad total por mes y por vehículo. Comparativa entre talleres: cuáles tienen menores tiempos de servicio para la flota de esta empresa específica.

### Sección BB3 — Presupuesto anual

Proyección del gasto anual basada en el historial real y el Agente Predictivo. El admin configura el presupuesto por categoría (preventivo, correctivo, emergencias) y por tipo de vehículo. El sistema envía alertas cuando el gasto real supera el X% del presupuesto planificado. Visualización de presupuesto vs gasto real acumulado mes a mes.

### Sección BB4 — Solicitud masiva de servicios

Interface de carga masiva: el admin selecciona múltiples vehículos (filtros por estado, tipo, zona), el tipo de servicio, y el rango de fechas preferido. El sistema asigna automáticamente los talleres y horarios optimizando para minimizar el tiempo total de downtime de la flota. El admin puede revisar y modificar las asignaciones sugeridas antes de confirmar.

### Sección BB5 — Telemetría OBD

Para flotas con dispositivos OBD instalados: datos en tiempo real de cada vehículo (odómetro, combustible, estado del motor, códigos de error activos). El Agente Predictivo cruza estos datos con el historial de mantenimiento para generar alertas de servicio predictivo: "El vehículo ABC-123 muestra desgaste prematuro de frenos — recomendamos servicio en los próximos 500 km antes de que falle."

### Sección BB6 — Usuarios y permisos por conductor

Gestión de acceso granular: para cada conductor se configuran independientemente los tipos de servicio que puede solicitar, el límite de gasto máximo sin aprobación del admin, los vehículos asignados, y si tiene acceso a la asistencia en ruta de emergencia. El admin puede agregar/remover conductores, cambiar permisos, y ver el historial completo de solicitudes de cada uno.

## Módulos adicionales de gestión de flota — 8 módulos

### Módulo FL1 — Panel de flota con estado en tiempo real

Vista principal: tarjeta por vehículo con identificador, modelo, estado actual, conductor asignado, kilómetros actuales y próximo servicio estimado. Filtros por zona, tipo de vehículo, estado y conductor. Botón de solicitud de servicio individual o para selección múltiple.

### Módulo FL2 — Permisos granulares por conductor

Toggles individuales por conductor para: solicitar servicio correctivo, preventivo, ver historial del vehículo propio, ver historial de otros vehículos. Límite de monto por solicitud sin aprobación del admin. Acceso a asistencia en ruta (siempre activo independientemente de otros permisos, ya que es una emergencia).

### Módulo FL3 — Aprobación de solicitudes

Panel de solicitudes pendientes de aprobación: vehículo, conductor, tipo de servicio, monto, taller sugerido por la IA y alternativas. El Agente IA puede sugerir agrupar solicitudes similares de vehículos cercanos en el mismo taller para optimizar logística. El admin aprueba, rechaza, o modifica (cambiar taller o horario) directamente.

### Módulo FL4 — Mantenimiento preventivo automatizado

El Agente Predictivo monitorea cada vehículo y genera alertas con anticipación cuando algún servicio está próximo a vencer por km o por tiempo. El admin configura si las alertas son solo informativas o si el sistema puede agendar automáticamente dentro de parámetros preconfigurados (solo entre semana, solo en talleres cercanos al garage, solo hasta $X de gasto sin aprobación adicional).

### Módulo FL5 — Dashboard de downtime y costo de oportunidad

Para cada vehículo: horas en taller este mes, horas en taller acumuladas este año, costo de oportunidad calculado (configurable: costo por hora del vehículo, costo del conductor no productivo). Comparativa entre talleres: cuáles tienen menores tiempos de servicio para la flota de esta empresa. Ranking de vehículos por mayor downtime del mes.

### Módulo FL6 — Historial y costo total de propiedad

Historial completo por vehículo con todos los servicios realizados en Tallerix. Costo total de propiedad calculado: suma de todos los servicios vs el promedio de la flota y vs el promedio de vehículos del mismo modelo en la plataforma (benchmark anónimo). Exportación en PDF para seguros y auditorías, en Excel para sistemas contables.

### Módulo FL7 — Asistencia en ruta

Disponible 24/7 para el conductor desde la app móvil. Cuatro tipos de asistencia con precio cerrado: grúa (vehículo inmovilizado), mecánico en sitio (problema resoluble sin remolque), batería (vehículo sin arrancar), combustible (quedó sin combustible). El administrador de flota ve en tiempo real todas las emergencias activas de su flota.

### Módulo FL8 — Tracking de asistencia en vivo

Una vez confirmada la asistencia, el conductor y el administrador ven en tiempo real la ubicación del mecánico o grúa asignada, el ETA actualizado en tiempo real, y el estado del caso (asignado → en camino → en sitio → resuelto). Experiencia similar al seguimiento de una orden de delivery, adaptada al contexto de emergencia vehicular.

07 · INTELIGENCIA ARTIFICIAL

# Los 5 agentes de IA de Tallerix

La IA de Tallerix no es un chatbot de soporte ni un feature de marketing. Son cinco agentes especializados que trabajan en paralelo para hacer el sistema completamente automático en el flujo normal. Con ellos, Tallerix puede procesar miles de transacciones por mes con cero intervención humana en el flujo estándar. Los humanos solo intervienen cuando un agente escala un caso porque su confianza es insuficiente. El color violeta (\#7C3AED) está reservado en toda la interfaz para que el usuario siempre sepa cuándo está mirando un resultado de IA vs un dato ingresado por un humano.

## Agente 1 — Clasificador NLP

### Qué hace

Recibe una descripción en texto libre de un problema del vehículo y la convierte en un servicio específico del catálogo con precio cerrado. Por ejemplo: "mi auto hace un chirrido al frenar a baja velocidad" → "Cambio de pastillas de freno · $850 MXN · 45 min · eje delantero".

### Implementación técnica

Usa la API de Claude (Anthropic) con un prompt de sistema especializado en mecánica automotriz que incluye el catálogo de servicios de Tallerix y el modelo del vehículo del usuario para filtrar solo servicios compatibles. No se hace fine-tuning en Fase 0 ni Fase 1 — el prompt engineering es suficientemente preciso. Fine-tuning se considera en Fase 2 cuando hay dataset propio.

### Umbrales de confianza y comportamiento

› ≥ 85% confianza: presenta el resultado directamente al usuario para confirmación simple.

› 65–84% confianza: presenta el resultado con aviso visual "¿No es esto? Modificar" más prominente.

› \< 65% confianza: no propone ningún servicio específico y redirige directamente al catálogo. Nunca adivina.

### Dataset generado

Cada clasificación genera un dato de entrenamiento: texto del usuario, servicio propuesto, confianza, si el usuario confirmó o modificó. Con el tiempo este dataset permite mejorar el modelo con la terminología específica de cada país del mercado de Tallerix.

## Agente 2 — Vision IA

### Qué hace

Analiza imágenes en dos contextos distintos: durante el onboarding del taller verifica que las fotos del local sean de un taller mecánico real; al cierre de cada servicio valida que las fotos de evidencia correspondan al trabajo declarado y no sean fotos reutilizadas o de internet.

### Implementación — onboarding de talleres

Usa AWS Rekognition para detección de objetos en las fotos: verifica presencia de elevadores, herramientas de taller, áreas de trabajo, vehículos en servicio. Si detecta interiores genéricos, espacios vacíos, o imágenes de internet (por análisis de metadatos EXIF y watermarks), rechaza la foto y solicita una nueva.

### Implementación — evidencia de servicios

Compara las fotos de evidencia con el servicio declarado. Si el taller declara "cambio de pastillas de freno" y las fotos muestran el interior del vehículo o el motor, la IA detecta la inconsistencia. También detecta fotos reutilizadas de servicios anteriores del mismo taller mediante comparación por hash SHA-256 y análisis de similitud visual.

### Límites conocidos del agente

La Vision IA no puede evaluar la calidad de ejecución del trabajo — no sabe si la pastilla fue instalada correctamente solo mirando una foto. Verifica que la foto sea del componente correcto, que el contexto sea coherente con el servicio, y que no sea material reutilizado. Para disputas donde la calidad es el foco central, el árbitro de IA hace el análisis más profundo cruzando toda la información disponible.

## Agente 3 — Árbitro de disputas

### Qué hace

Cuando un cliente abre una disputa dentro de las 24 horas posteriores al servicio, el árbitro analiza el caso y emite una resolución: a favor del cliente (reembolso total o parcial), a favor del taller (liberar el pago), o mediación (solicitar información adicional a ambas partes antes de decidir).

### Qué analiza para tomar la decisión

› Descripción textual del reclamo del cliente y cualquier evidencia adicional que adjunte.

› Fotos de evidencia subidas por el taller con el resultado del análisis de Vision IA.

› Score histórico del taller: tasa de disputas anteriores y resoluciones previas.

› Tipo de servicio declarado vs lo que muestran las fotos.

› Tiempo transcurrido entre el servicio y el reclamo.

› Historial del cliente: reclamos anteriores y patrón de comportamiento.

### Proceso de decisión y escalamiento

El agente pondera todos los factores y emite una resolución con porcentaje de confianza. Con más del 85% de confianza: se ejecuta automáticamente. Entre 70–84%: se ejecuta pero se notifica al equipo de Tallerix para revisión. Menos del 70%: escala a revisión humana. El taller tiene plazo para presentar evidencia adicional o descargo antes de que la decisión se ejecute.

## Agente 4 — Motor de scoring

### Qué hace

Calcula el score de cada taller en tiempo real basándose en múltiples señales de calidad. El score va de 0 a 100, determina la posición en los resultados de búsqueda del cliente, y define el tier de comisión del taller. Se actualiza en batch cada 1 hora.

### Factores del score y sus pesos

| Factor | Peso | Descripción |
| :-: | :-: | :-: |
| Puntualidad | 25% | Servicios completados dentro del tiempo prometido |
| Calidad de evidencia | 20% | Confianza promedio de Vision IA en las fotos subidas |
| Calificaciones de clientes | 20% | Promedio ponderado de estrellas recibidas |
| Tasa de disputas | 15% | Porcentaje de servicios que generaron disputa |
| Cumplimiento de garantías | 10% | Si el taller honra las garantías sin generar disputa |
| Respuesta a reseñas | 5% | Si responde a reseñas negativas (recupera puntos) |
| Antigüedad y volumen | 5% | Ajuste por experiencia acumulada en la plataforma |

### Sistema de tiers de comisión

› Tier Estándar (score 0–69): comisión 8%, posición normal en resultados de búsqueda.

› Tier Premium (score 70–89): comisión 7%, posición prioritaria en resultados, badge de calidad visible.

› Tier Elite (score 90–100): comisión 6%, posición top garantizada, badge Elite, acceso anticipado a funciones beta.

› Suspensión automática: si el score baja de 40 por 7 días consecutivos, o ante disputa de fraude comprobada por el árbitro.

## Agente 5 — Agente predictivo

### Qué hace

Proyecta cuándo vencerá el próximo service de cada vehículo. Para clientes individuales, genera alertas con anticipación. Para flotas corporativas, puede agendar automáticamente los servicios preventivos dentro de los parámetros configurados por el administrador, sin intervención humana.

### Datos de entrada del agente

› Historial de servicios del vehículo en Tallerix: fecha, km, tipo de servicio.

› Datos del modelo del vehículo: intervalos de mantenimiento recomendados por el fabricante.

› Datos OBD si el vehículo tiene telemetría instalada (odómetro en tiempo real, alertas del motor).

› Km promedio por mes calculado del historial del vehículo en la plataforma.

### Implementación técnica

En Fase 0 y Fase 1: modelo estadístico basado en reglas (intervalos de mantenimiento del fabricante + km histórico mensual). Sin ML complejo. En Fase 2: cuando hay suficiente dataset propio, se agrega un modelo de ML que aprende de los patrones de mantenimiento de cada modelo de vehículo específico en el contexto de uso de LATAM (que puede diferir de las recomendaciones del fabricante europeo o estadounidense).

08 · DUE DILIGENCE

# 12 cuestionamientos críticos y sus respuestas

Como parte del proceso de diseño de Tallerix, se realizó un ejercicio exhaustivo de due diligence: analizar el modelo como lo haría un fondo de inversión institucional buscando grietas, riesgos no contemplados, y puntos débiles. Se identificaron 12 cuestionamientos y se desarrolló una respuesta detallada para cada uno.

### 1 — ¿Por qué un taller pagaría 8% y cedería el control del precio?

El dolor del taller no es la comisión — es el ausentismo, las cancelaciones sin aviso, y la gestión manual. Un empleado de recepción parcial cuesta el equivalente al 12–15% de los ingresos. El 8% de comisión es menor que ese costo y además el taller recibe citas con pago garantizado antes de empezar. El target son talleres con capacidad ociosa (estimado: 65% del mercado), no los que ya tienen agenda llena. Los primeros 15 talleres tienen comisión 0% los primeros 3 meses como incentivo de adopción.

### 2 — ¿Qué impide que Rappi o un incumbente copie esto en 6 meses?

La tecnología es replicable. El moat real es el dataset acumulado y los efectos de red. Después de 6 meses de operación, Tallerix tiene: el único dataset verificado de calidad de talleres en LATAM (scores basados en evidencia real, no reseñas manipulables), el historial de costos reales de mantenimiento por modelo y zona, y contratos con talleres con scoring acumulado que no es transferible. Un incumbente que quisiera copiar el sistema tendría que construir ese dataset desde cero. Además, el canal de distribución del ecosistema (Keko + RDA + Arval) no puede ser replicado.

### 3 — ¿Qué pasa si el modelo de precio fijo no es viable?

El precio fijo no significa precio único para todos los talleres — significa que el precio acordado al reservar es el precio final. Cada taller configura sus propios precios dentro de rangos de mercado. El riesgo real es que los talleres suban sus precios promedio para absorber el riesgo de no poder cobrar adicionales. La mitigación: identificar y excluir del catálogo los servicios donde la variabilidad de precio es inherente al diagnóstico (carrocería compleja, diagnóstico eléctrico avanzado) y mapearlos como "diagnóstico + presupuesto" en lugar de precio fijo.

### 4 — ¿Cómo se escala la adopción en un mercado tan fragmentado?

La estrategia no es más market desde el día uno. Es una concentración geográfica: 15 talleres en CDMX antes de abrir al público, provistos por la red de Keko Mobility. Con cobertura razonable de CDMX, la app puede abrir al público porque los clientes van a encontrar disponibilidad. El canal de adquisición de talleres más eficiente es el boca a boca entre ellos: cuando un taller empieza a recibir citas con pagos garantizados, lo cuenta a otros. El incentivo de comisión 0% en los primeros 3 meses acelera esa conversión.

### 5 — ¿Qué pasa con el fraude? Talleres falsos o fotos de stock.

Tres capas de defensa: (1) validación RFC ante SAT antes del alta, (2) Vision IA verificando que las fotos sean de un taller real durante el onboarding, (3) cap de $5,000 MXN por servicio para talleres nuevos que solo se levanta después de un historial positivo. Si un taller falso supera las tres capas, la pérdida máxima es $5,000 MXN y la cuenta se suspende automáticamente al primer reclamo exitoso del árbitro. El daño está acotado.

### 6 — ¿El modelo de escrow cumple con la regulación CNBV?

PENDIENTE CRÍTICO: Es el único punto sin respuesta definitiva. Debe resolverse con un abogado especialista en fintech LATAM antes de la primera transacción real. El riesgo es probablemente bajo (Stripe opera legalmente en México) pero el análisis formal es obligatorio.

El modelo de Tallerix — retener fondos de clientes para pagar a talleres vía Stripe Connect — puede ser interpretado como una actividad de institución de fondos de pago electrónico (IFPE) que requiere autorización de la CNBV, o puede operar bajo la sombrilla regulatoria de Stripe como plataforma de pagos ya autorizada. La diferencia legal es significativa.

### 7 — ¿Los unit economics son sostenibles?

CAC de clientes individuales: \~$80 MXN, porque el canal principal de adquisición es orgánico (el conductor de Keko que usa Tallerix para el vehículo de la empresa descarga la app para su vehículo personal). LTV de un cliente B2B de 20 vehículos: \~$67,200 MXN anuales (LTV/CAC = 840x). Margen bruto por transacción: 56% con costo variable de \~$1.40 USD. Break-even: 800 transacciones/mes. Con Keko (750 vehículos × 1.2 servicios/mes = 900 transacciones/mes), el break-even está cubierto antes del lanzamiento público.

### 8 — ¿Qué pasa si el taller quiere disputar contra el cliente?

En la versión 1.0, el flujo de disputas es asimétrico: solo el cliente puede abrir una disputa. El taller tiene su protección en el escrow (el dinero está garantizado). Su único riesgo es que el cliente abra una disputa que el árbitro resuelva a su favor. En versiones futuras se puede agregar un flujo de disputa del taller para casos de mal comportamiento del cliente. En MVP estos casos se manejan vía soporte manual del equipo de Tallerix.

### 9 — ¿Cómo compite contra talleres más baratos?

Tallerix no compite en precio — compite en certeza. El cliente que elige Tallerix no busca el más barato: busca el servicio donde no habrá sorpresas. Las investigaciones de mercado en México muestran que el 72% de los dueños de vehículos pagarían hasta un 15% más por tener el precio garantizado por adelantado. Para el segmento que solo busca el más barato, Tallerix no es el producto correcto y ese no es el mercado objetivo.

### 10 — ¿Qué pasa con emergencias donde el tiempo importa más que el precio?

El Módulo FL7 de Asistencia en Ruta (grúa, mecánico en sitio, batería, combustible) cubre exactamente este caso: disponible 24/7 con precio cerrado antes de confirmar. Especialmente relevante para clientes B2B donde una flota parada es pérdida directa de dinero. Este módulo está planificado para la Fase 2 del roadmap.

### 11 — ¿Qué pasa con servicios que requieren repuestos de importación?

El catálogo de Tallerix solo incluye servicios con repuestos disponibles de manera estándar en el mercado local. Los servicios que dependen de repuestos importados con tiempos de entrega variables no entran al catálogo de precio fijo — se manejan como "diagnóstico y presupuesto" donde Tallerix coordina pero no garantiza el precio. Esta categoría existe pero no es el foco del MVP.

### 12 — ¿Qué pasa si un taller cierra durante el servicio?

El dinero del cliente está en el escrow — no está en la cuenta del taller. Si el taller cierra, el dinero sigue siendo del cliente y se reembolsa automáticamente. El cliente queda sin el servicio pero sin perder el dinero. Para minimizar este riesgo, el scoring incluye señales de deterioro (aumento de disputas, caída de calificaciones, irregularidades de pago) y el sistema puede suspender talleres antes de que lleguen al punto de cierre.

09 · GOBERNANZA LEGAL

# Estructura legal: Tallerix × Keko

Esta sección documenta el análisis del ecosistema donde surge la empresa como activo estratégico de Tallerix, la evaluación de 4 escenarios de gobernanza legal, y la decisión final tomada por el fundador.

## El ecosistema de surgimiento — análisis estratégico completo

### RDA Mobility

Fundada en 2013, opera en Argentina, Uruguay, Chile, Colombia y Ecuador con más de 15,000 vehículos en contratos de renting corporativo que incluyen mantenimiento, seguros, gestión de infracciones, telemetría y asistencia bajo costo mensual fijo. Tiene una alianza regional con Arval (filial de BNP Paribas) y Element, los dos mayores gestores de flotas del mundo con 4.5 millones de vehículos en 56 países.

### Keko Mobility

Opera actualmente: (1) flota logística de 600+ camionetas para Mercado Libre en CDMX, (2) 150 sedanes y motos para entregas de Walmart en CDMX, (3) carsharing B2G en Argentina y México, y (4) Nissan e-Share en México (alianza con OEM de autos eléctricos). Total de la flota activa de Keko: más de 750 vehículos.

### Valor concreto para Tallerix

Keko Mobility es el primer cliente B2B de Tallerix antes de que exista como plataforma pública. Los 750 vehículos de Keko generan aproximadamente 900 servicios de mantenimiento por mes (estimación conservadora de 1.2 servicios por vehículo por mes). Eso supera el break-even operativo de Tallerix (800 transacciones/mes) antes de que el primer cliente externo se sume.

La red de talleres proveedores de RDA son los primeros talleres de Tallerix: ya están validados por RDA, ya tienen relación operativa con el ecosistema, y su onboarding en Tallerix es mucho más rápido que un taller independiente. Adicionalmente, los concesionarios de Nissan e-Share son talleres certificados para vehículos eléctricos que pueden integrarse a la red desde el inicio.

## Los 4 escenarios de gobernanza evaluados

### Escenario A — Equity directo pre-seed (propuesta original)

Tallerix cede 10% a Keko y 10% a RDA como reconocimiento por ser el primer cliente y proveer la red de talleres. Total de dilución: 20% antes de recaudar ningún dinero externo.

Razones del descarte: 20% de dilución pre-seed sin cash destruye valor en la Serie A (un inversor externo calculará que para que la Serie A tenga sentido, la valuación tiene que subir mucho más de lo normal para compensar esa dilución temprana). Un cap table con 20% en empresas antes del primer cliente externo genera señal de alerta para inversores institucionales que temen conflictos de interés y decisiones que benefician al grupo por encima de la empresa independiente. El equity cedido es irreversible.

### Escenario B — Warrants condicionales (ESCENARIO ELEGIDO)

En lugar de ceder equity desde el día uno, se estructuran warrants (opciones de compra de acciones) que se activan solo cuando se cumplen hitos de negocio específicos. Antes de que los hitos se cumplan, la relación se formaliza mediante contratos comerciales.

Estructura concreta:

› Fase 1 — Contratos comerciales inmediatos: Tallerix firma con Keko un Acuerdo de Servicios Preferentes (comisión 0% durante los primeros 18 meses o primeras 1,000 transacciones, luego 4% permanente). Tallerix firma con RDA un Acuerdo de Red de Proveedores (fee de referido del 2% para talleres incorporados a través de la red RDA durante los primeros 24 meses de cada taller).

› Fase 2 — Warrants condicionales: Warrant del 5% para Keko, activable SOLO si Keko genera 500+ transacciones mensuales sostenidas durante 6 meses consecutivos. Warrant del 3% para RDA, activable SOLO si RDA aporta 25+ talleres activos con 10+ transacciones mensuales cada uno.

› Precio de los warrants: valuación en el momento de activación calculada como 5x el revenue anualizado proyectado.

Por qué este escenario gana: es el único que alinea perfectamente los incentivos sin pagar por adelantado. Keko tiene que demostrar tracción real antes de ganar el 5%. RDA tiene que traer talleres realmente activos antes del 3%. El cap table permanece limpio para inversores externos hasta que los hitos se cumplan. Los contratos comerciales protegen a Tallerix incluso si los hitos no se alcanzan nunca. Y Keko/RDA tienen un incentivo de largo plazo para priorizar a Tallerix.

### Escenario C — Solo contratos comerciales

Sin equity ni warrants. Solo la relación comercial: Keko como cliente B2B a tarifa preferencial, RDA como proveedor de red de talleres con fee de referido. Descartado porque no da a Keko ni a RDA un incentivo de largo plazo para priorizar a Tallerix sobre alternativas futuras. Si en 18 meses surge un competidor que les ofrece mejores condiciones, pueden salirse sin costo.

### Escenario D — Joint venture

Tallerix se constituye desde el inicio como una joint venture de Keko y RDA. Descartado por tres razones: complica la estructura de gobierno (decisiones requieren consenso de tres entidades con intereses no siempre alineados), hace casi imposible recaudar capital externo (los inversores institucionales no invierten en JVs familiares sin control claro de un único founder), y diluye el ritmo de ejecución que es crítico en la etapa de startup.

## 3 documentos legales requeridos (pendientes)

### Documento 1 — Acuerdo de Servicios Preferentes (Tallerix ↔ Keko)

› Plazo: 18 meses desde el lanzamiento de Fase 0, o las primeras 1,000 transacciones (lo que ocurra primero).

› Tarifa: 0% de comisión durante el período preferente, 4% permanente a partir de entonces.

› Exclusividad: Keko se compromete a usar Tallerix como plataforma de gestión de mantenimiento para el 80% de su flota durante el período preferente.

› Warrant: cláusula de activación automática del warrant del 5% si se cumplen los hitos de transacciones.

› Terminación anticipada: si Keko cancela el acuerdo antes del vencimiento sin causa justificada, pierde el derecho al warrant.

### Documento 2 — Acuerdo de Red de Proveedores (Tallerix ↔ RDA)

› Alcance: todos los proveedores de mantenimiento de la red RDA en México que sean onboardeados a Tallerix.

› Fee de referido: 2% de las transacciones de cada taller que haya ingresado a través de la red RDA, durante los primeros 24 meses de operación de ese taller en Tallerix.

› Cláusula de no competencia: RDA no puede lanzar ni invertir en un competidor directo de Tallerix en México durante 36 meses desde la firma del acuerdo.

› Warrant: cláusula de activación automática del warrant del 3% si se cumplen los hitos de talleres activos con transacciones.

### Documento 3 — Carta de intención con derecho de primera oferta (ROFO)

› En futuras rondas de financiamiento, Keko y RDA tienen derecho a participar en las mismas condiciones que los inversores externos, antes de que esas condiciones se ofrezcan a terceros.

› Este derecho protege la relación de largo plazo sin dar a Keko/RDA poder de veto ni preferencias de liquidación que puedan ahuyentar a inversores externos institucionales.

› El ROFO debe ser ejercido o declinado dentro de los 15 días de recibida la notificación de la ronda.

10 · ROADMAP DE LANZAMIENTO

# Las 4 fases de construcción y lanzamiento

El roadmap de Tallerix sigue una lógica de concentración progresiva: primero validar en el entorno más controlado posible (cliente interno del ecosistema), luego expandir con evidencia real. Cada fase tiene un criterio de entrada claro y un criterio de éxito que habilita la siguiente. Ninguna fase se inicia hasta que la anterior cumplió sus hitos.

## Fase 0 — Cliente interno: Keko + RDA

Período estimado: Meses 1–3 desde el inicio del desarrollo

La Fase 0 es la más importante del roadmap y la que ningún competidor puede replicar. Antes de abrir Tallerix al público, la plataforma opera exclusivamente con los activos del ecosistema.

### Por qué empezar con cliente interno

Tracción real sin riesgo reputacional: si algo falla en la tecnología o en los procesos, el impacto está contenido dentro de empresas conocidas. El error se corrige antes de que lo vea un cliente externo. Datos reales de calidad: los 5 agentes de IA se entrenan con transacciones reales, no con datos simulados. La confianza del clasificador NLP, la Vision IA, y el árbitro mejoran con cada transacción real. Break-even antes de lanzar: los 750 vehículos de Keko generan \~900 servicios/mes, que supera el break-even operativo (800 transacciones/mes) antes de que el primer cliente externo se sume.

### Hitos de la Fase 0

○ MVP en producción: solicitud, pago escrow, evidencia, calificación.

○ Los 750 vehículos de Keko Mobility onboardeados en la plataforma.

○ 15+ talleres de la red Keko Mobility onboardeados y activos en CDMX.

○ 5 agentes de IA testeados con datos reales y ajustados.

○ 3 contratos del Escenario B firmados (Keko, RDA, ROFO).

○ Validación regulatoria CNBV completada.

○ 200 transacciones completadas con unit economics medibles.

### Criterio de avance a Fase 1

Unit economics positivos en 200+ transacciones, cero problemas técnicos críticos con el escrow, score promedio de talleres inicial \>75, tasa de disputas \<5%.

## Fase 1 — CDMX mercado público

Período estimado: Meses 4–9 desde el inicio del desarrollo

Con el modelo validado internamente, se abre la plataforma al mercado público en CDMX. El criterio de CDMX es deliberado: mayor densidad de vehículos por km² de México, donde Keko ya opera (demanda B2B garantizada desde el día 1), y la concentración facilita construir cobertura de talleres eficientemente.

### Estrategia de adquisición de talleres en Fase 1

Comisión 0% los primeros 3 meses para nuevos talleres. Un taller que antes necesitaba un empleado de recepción para gestionar citas ahora las recibe automáticamente con pagos garantizados. Después de 3 meses con esa experiencia, el 8% de comisión se percibe como justo. Canal principal: los 15 talleres iniciales de RDA que actúan como referentes para otros talleres de la zona.

### Estrategia de adquisición de clientes B2C

Canal principal: el conductor de Keko que usa Tallerix para el vehículo de la empresa descarga la app para su vehículo personal (CAC = 0). Segundo canal: referencias en el ecosistema en México (Mercado Libre, Element, 99 Minutos, 123lease, Risco Seguros, entre otros). Tercer canal: SEO local para búsquedas de tipo "cambio de aceite CDMX precio" y "taller de frenos cerca".

### Hitos de la Fase 1

○ 15 talleres activos con cobertura razonable de CDMX antes de la apertura pública.

○ App disponible en App Store y Google Play Store.

○ Primera empresa B2B externa captada (20+ vehículos).

○ Concesionarios de Nissan e-Share integrados como talleres certificados.

○ Break-even operativo alcanzado: 800 transacciones/mes durante 3 meses consecutivos.

○ NPS de la app \>65 en primeros 500 usuarios.

## Fase 2 — Expansión LATAM

Período estimado: Meses 10–24 desde el inicio del desarrollo

Con métricas positivas en CDMX, la expansión sigue: ciudades y países donde el ecosistema RDA/Keko ya tiene presencia o relaciones tienen menor costo de entrada porque los talleres y clientes B2B ya conocen el ecosistema.

### Mercados priorizados

› México: Guadalajara y Monterrey — flota significativa de clientes de Keko y alta concentración vehicular.

› Colombia: Bogotá — RDA Mobility opera en Colombia, red de talleres y relaciones corporativas disponibles.

› Argentina: Buenos Aires — mercado original, mayor presencia de RDA, talleres más sofisticados tecnológicamente.

› Brasil: São Paulo — mercado más grande de LATAM, pero requiere adaptaciones significativas (idioma, regulación LGPD, estructura fiscal compleja). Se aborda en Fase 2 tardía o Fase 3.

### Hitos de la Fase 2

○ 50+ talleres activos en la red total (México + LATAM).

○ 5+ contratos corporativos.

○ Módulo de asistencia en ruta (FL7 + FL8) lanzado.

○ 5,000+ transacciones/mes en total entre todos los mercados.

○ Data room preparado para ronda Serie A.

## Fase 3 — Global vía Arval/Element

Período estimado: Año 2 en adelante

La alianza de RDA con Arval/Element da acceso potencial a 4.5 millones de vehículos en 56 países. En Fase 3, Tallerix se convierte en un SaaS licenciable: los miembros de la alianza Arval/Element usan la tecnología de Tallerix en sus mercados locales pagando una licencia por volumen de transacciones. Esto transforma el unit economics radicalmente: el costo marginal de cada nuevo mercado pasa de ser operaciones propias a una fracción del revenue compartido con el socio local.

### Mercados y productos de Fase 3

› España y Portugal: idioma compartido reduce costo de adaptación. Arval tiene presencia significativa en España.

› Francia: sede de Arval (filial de BNP Paribas). La relación puede convertirse en partnership más profundo.

› Módulo de seguros integrado: alianza con aseguradoras para ofrecer seguros de vehículo usando el historial de mantenimiento de Tallerix como señal de pricing.

› Marketplace de repuestos: dado el volumen de transacciones en Fase 3, Tallerix puede convertirse en distribuidor de repuestos para los talleres de su red.

› Certificación de vehículos usados: dado el historial de mantenimiento acumulado, Tallerix puede ofrecer certificaciones de estado para el mercado de autos usados.

11 · STACK TECNOLÓGICO Y MODELO DE NEGOCIO

# Arquitectura técnica, pagos y unit economics

Esta sección documenta las decisiones de arquitectura técnica propuestas. Son recomendaciones basadas en investigación — Deben validarlas, cuestionarlas y proponer alternativas donde corresponda. La decisión final del stack es del equipo técnico.

## Stack propuesto

### Frontend — App móvil (iOS + Android)

› React Native + Expo: un codebase para iOS y Android, OTA updates sin pasar por los stores, acceso a Expo Camera para el escáner VIN y la evidencia fotográfica.

› Zustand: manejo de estado local sencillo y sin boilerplate.

› React Query: data fetching, caché y sincronización con el backend.

› Firebase Cloud Messaging: push notifications para ambas plataformas.

### Frontend — Back office web

› Next.js 14 con App Router: SSR para el dashboard de admin (datos sensibles no deben quedar en caché del cliente), routing flexible para los tres tipos de back office.

› Tailwind CSS: sistema de diseño consistente con la app, fácil de alinear con la paleta Electric Indigo.

› Shadcn/ui: componentes accesibles y customizables sobre Radix UI.

› Recharts: gráficos de métricas y proyecciones en el dashboard.

› WebSockets (Pusher o AWS API Gateway): actualizaciones en tiempo real para el dashboard de admin y el panel de flota.

### Backend

› Node.js + Express: API REST principal, familiar para la mayoría de equipos de backend.

› PostgreSQL en AWS RDS: base de datos principal relacional.

› Redis: caché de scores de talleres (no recalcular en cada request), sesiones de usuario, rate limiting de APIs.

› AWS S3: almacenamiento de todas las fotos (evidencia de servicios + fotos de onboarding de talleres).

› AWS SQS: colas de mensajes para los agentes de IA — las solicitudes de clasificación, validación de evidencia y análisis de disputas entran a las colas y los workers las procesan de manera asíncrona.

› Docker + AWS ECS: deployment de la API y los workers de IA.

### Agentes de IA — implementación

› Clasificador NLP: Claude API (Anthropic) con prompt especializado. Sin fine-tuning en Fase 0–1.

› Vision IA: AWS Rekognition para detección de objetos. Detección de duplicados por SHA-256 + análisis de similitud visual.

› Árbitro de disputas: Claude API con prompt que recibe contexto completo del caso y retorna resolución estructurada en JSON.

› Motor de scoring: worker en batch cada 1 hora que lee eventos de la base de datos. Sistema determinístico en Fase 0-1 (sin ML).

› Agente predictivo: Python + FastAPI + scikit-learn en Fase 0-1. ML real en Fase 2 con dataset propio.

### Comunicaciones y notificaciones

› Firebase Cloud Messaging: push notifications a la app móvil (Android e iOS).

› Twilio: SMS como fallback cuando el usuario no tiene la app abierta.

› SendGrid: emails transaccionales (confirmación de cita, recibo de pago, resolución de disputa).

### Pagos — Stripe Connect

› Stripe Platform Account: la cuenta maestra de Tallerix que retiene los fondos en custodia.

› Stripe Connect (Connected Accounts): una cuenta por taller para recibir los payouts.

› Stripe Identity: KYC digital para los talleres durante el onboarding.

› OXXO Pay + SPEI: métodos de pago locales en México mediante Stripe.

## Flujo técnico del escrow — paso a paso

El dinero del cliente nunca toca la cuenta bancaria del taller hasta que el servicio es validado. Tallerix tampoco toca ese dinero — queda en custodia de Stripe hasta la liberación.

1\. El cliente llega a la pantalla de pago. El backend de Tallerix crea un PaymentIntent en Stripe con el monto total del servicio.

2\. El cliente ingresa su método de pago. Stripe captura el pago y lo retiene en la cuenta de Tallerix (Stripe Platform Account). El dinero no fluye al taller en este momento.

3\. Cuando el cliente valida el servicio (o pasan 24 horas sin acción), el backend de Tallerix ejecuta un Transfer de Stripe: 92% va a la cuenta Stripe Connect del taller, 8% queda en la cuenta de Tallerix como comisión.

4\. El taller puede solicitar el payout de su balance a su cuenta bancaria en cualquier momento. Tiempo de acreditación: T+1 día hábil en México.

5\. Si el árbitro de IA resuelve a favor del cliente, Stripe procesa un Refund al cliente y anula o reduce el Transfer al taller según la resolución.

## Unit economics

### Por transacción individual

| Concepto | Valor | Notas |
| :-: | :-: | :-: |
| Ticket promedio estimado | $800 MXN (\~$40 USD) | Basado en servicios comunes en CDMX |
| Ingreso bruto Tallerix (8%) | $64 MXN (\~$3.20 USD) | Comisión por transacción completada |
| Fee Stripe | \~$32 MXN (\~$1.60 USD) | 3.6% + $3 MXN aprox. sobre el ticket promedio |
| Costo APIs de IA | \~$8 MXN (\~$0.40 USD) | Claude API + AWS Rekognition prorrateado por txn |
| Infraestructura AWS | \~$8 MXN (\~$0.40 USD) | ECS + RDS + S3 + SQS prorrateado por txn |
| Costo variable total | \~$28 MXN (\~$1.40 USD) | Suma de todos los costos variables por txn |
| Margen bruto por txn | $36 MXN (\~$1.80 USD) | 56% del ingreso bruto — escalable |

### Break-even operativo (estimación)

Equipo mínimo Fase 0: CEO con foco comercial/ventas, CTO, 2 engineers backend, 1 engineer frontend. Costos fijos estimados: \~$1,440 USD/mes (salarios + infraestructura + herramientas). Ingreso por transacción: \~$1.80 USD de margen bruto. Break-even: $1,440 / $1.80 = 800 transacciones/mes. Con Keko como primer cliente (750 vehículos × 1.2 servicios/mes = 900 transacciones/mes), el break-even se supera antes del lanzamiento público.

### Modelo de comisiones y tiers

| Contexto | Comisión | Notas |
| :-: | :-: | :-: |
| Mercado abierto (estándar) | 8% | Taller recibe 92% en T+1 día hábil |
| Taller Tier Premium (score 70–89) | 7% | Taller recibe 93% |
| Taller Tier Elite (score 90–100) | 6% | Taller recibe 94% |
| Keko Mobility (cliente ancla) | 0% → 4% | 0% en primeros 18 meses, 4% permanente |
| Clientes B2B corporativos | 4% | Por volumen de transacciones garantizado |
| SaaS licencias Arval/Element (Fase 3) | Variable | Fee por volumen de transacciones licenciadas |

12 · PRÓXIMOS PASOS:

# MVP, pendientes y prioridades de desarrollo

Esta sección documenta qué falta para llegar al lanzamiento de la Fase 0. Está organizada por tipo de pendiente: los 3 sprints del MVP priorizados, los pendientes de diseño, los pendientes legales, y los pendientes técnicos que debemos resolver.

## Sprint 1 — Flujo core (sin IA todavía)

El objetivo de este sprint es tener el flujo completo funcionando de extremo a extremo con los 750 vehículos de Keko. Los agentes de IA se pueden simular en Sprint 1: la clasificación es manual por catálogo, la validación de evidencia es manual por admin, el árbitro de disputas es manual. Todo lo demás debe funcionar perfectamente.

○ Registro de usuarios y talleres con validación RFC vs SAT.

○ Alta de vehículos: manual + escáner VIN si Expo Camera lo permite.

○ Catálogo de servicios configurable por taller (con precios y duraciones).

○ Solicitud de servicio por catálogo (sin IA en Sprint 1).

○ Agenda del taller con disponibilidad en tiempo real y bloqueo de slots.

○ Pago con Stripe Connect + escrow: PaymentIntent, retención, transfer, refund.

○ Generación y lectura de QR de check-in.

○ Checklist de ejecución del taller con actualización en tiempo real.

○ Carga de evidencia obligatoria (mínimo 2 fotos, validación manual en Sprint 1).

○ Flujo de validación del cliente: aprobar en 24h o abrir disputa.

○ Liberación automática del pago a las 24h si no hay disputa.

○ Push notifications básicas: cita confirmada, servicio terminado, pago liberado.

○ Back office básico de Admin: lista de transacciones, gestión manual de disputas.

○ Back office básico de Keko B2B: lista de vehículos, solicitud de servicios, historial.

## Sprint 2 — Integración de agentes de IA

Una vez que el flujo core funciona con datos reales de Keko, se integran los agentes de IA en orden de mayor impacto en la experiencia del usuario.

○ Clasificador NLP (Claude API): integración en el flujo de solicitud por texto libre.

○ Vision IA para onboarding de talleres (AWS Rekognition): validación de fotos del local.

○ Vision IA para evidencia de servicios: validación de fotos antes/después del trabajo.

○ Motor de scoring v1: sistema de puntaje determinístico sin ML, actualizado cada 1 hora.

○ Árbitro de disputas básico (Claude API): análisis de casos con prompt estructurado.

○ Agente predictivo v1: modelo estadístico de intervalos de mantenimiento por modelo de vehículo.

## Sprint 3 — B2B completo y admin

Con el flujo core y la IA funcionando, se construye la capa B2B completa para que Keko pueda gestionar su flota con todas las funcionalidades definidas.

○ Back office corporativo completo: todos los módulos BB1–BB6 y FL1–FL8.

○ Permisos granulares de conductor con límites de gasto.

○ Wallet corporativo con fondeo, congelamiento y notificaciones de saldo.

○ Solicitud masiva de servicios con asignación optimizada de talleres.

○ Downtime dashboard con costo de oportunidad calculado automáticamente.

○ Facturación consolidada mensual básica en PDF (XML SAT en sprint posterior).

○ Admin panel completo de Tallerix: todos los módulos BO1–BO4.

○ Back office web completo del taller: todos los módulos BT1–BT4.

## Pendientes de diseño

### Logo final de Tallerix — pendiente de decisión

Se exploraron 6 conceptos durante el proyecto: A-Arco (escudo de garantía), B-T con flecha (score ascendente), C-Nodo (red de talleres), D-Escudo (garantía), E-Rombo (precisión), F-Ciclo (mantenimiento preventivo). El founder no ha elegido todavía el concepto final. Necesita una sesión de diseño específica antes del lanzamiento de la app en los stores.

### Back office web de alta fidelidad — pendiente

La estructura y el contenido de los 3 back offices están completamente definidos en este documento. Lo que falta es el diseño visual de alta fidelidad aplicando la paleta Electric Indigo a interfaces web densas en información (distintas a la app móvil).

### Pantallas de asistencia en ruta — Fase 2

Los módulos FL7 y FL8 están definidos conceptualmente pero no tienen diseño de pantallas. Fase 2. No bloquea el MVP.

## Pendientes legales — críticos

PRIORIDAD 1: Validación regulatoria escrow con CNBV — resolver antes de la primera transacción real con Keko.

### 1\. Validación escrow CNBV

Contratar abogado especialista en fintech LATAM para analizar si el modelo de Tallerix (retener fondos de clientes para pagar a talleres vía Stripe Connect) requiere autorización de la CNBV o si opera bajo la sombrilla de Stripe como plataforma de pagos ya autorizada. Este análisis debe resolverse antes de iniciar la Fase 0.

### 2\. Redacción de los 3 contratos del Escenario B

Los contratos con Keko (Servicios Preferentes), con RDA (Red de Proveedores), y la Carta de intención ROFO deben ser redactados por abogado corporativo con experiencia en startups y relaciones intragrupo. Tienen la complejidad del warrant condicional, la cláusula de no competencia, y el ROFO para futuras rondas.

### 3\. Constitución legal de Tallerix como entidad independiente

Tallerix debe estar constituida como entidad legal independiente antes de cualquier contrato. Estructura recomendada: S.A.S. (Sociedad por Acciones Simplificada) en México para el MVP, con posibilidad de Delaware para la ronda seed si el inversor lo requiere.

### 4\. Acuerdo de propiedad intelectual:

Antes de iniciar el desarrollo, debe estar firmado un acuerdo que clarifique que todo el código desarrollado para Tallerix (incluyendo agentes de IA, schema de base de datos, y algoritmos de scoring) es propiedad intelectual de Tallerix S.A.S., no de sus desarrolladores individuales.

tallerix

Mantenimiento vehicular inteligente. Precio fijo · Pago protegido · IA integrada.