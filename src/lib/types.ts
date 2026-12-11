export type CrmRol = "ADMIN_CRM" | "COMERCIAL" | "SOPORTE"

export interface CrmMe {
  id: number
  username: string
  email: string
  crm_usuario_id: number
  crm_rol: CrmRol
  activo: boolean
  // Fase 2.9: clave pública VAPID, no secreta — el navegador la necesita
  // para pushManager.subscribe(). Viaja acá para no sumar un endpoint
  // aparte solo para una constante.
  vapid_public_key: string
}

export interface CrmLoginResponse {
  access: string
  refresh: string
  role: "CRM"
  crm_rol: CrmRol
  crm_usuario_id: number
}

// Vocabulario cerrado de sales_ai.models.EtiquetaSeguimiento (backend).
// Las dos últimas las pone el BACKEND solo, nunca un operador: marcan que
// el teléfono del lead matcheó con algún cliente y hace falta revisarlo a
// mano. Por eso no entran en ALL_ETIQUETAS (el selector de "agregar
// etiqueta"), pero sí tienen que tener label — ver lib/lead-format.ts.
export type EtiquetaSeguimiento =
  | "RESPONDER_HOY"
  | "ESPERANDO_CLIENTE"
  | "PIDIO_PRECIO"
  | "DEMO_AGENDADA"
  | "TRABADO"
  | "SIN_DATOS"
  // Fase 2.13: el teléfono matcheó con MÁS DE UN cliente — se marcó
  // es_cliente=True sin vincular, porque elegir uno sería adivinar.
  | "TELEFONO_COMPARTIDO"
  // Fase 3.7: alta manual con match de cliente ÚNICO que el operador no
  // confirmó. Hay candidato, pero no se vincula sin confirmación
  // explícita; la etiqueta evita que quede como prospecto silencioso y
  // el bot le hable a alguien que el sistema ya sospecha que es cliente.
  | "REVISAR_CLIENTE"

export type LeadStage =
  | "NEW"
  | "QUALIFY"
  | "PITCH"
  | "SCHEDULING"
  | "BOOKED"
  | "HANDOFF"
  | "OPTED_OUT"
  | "CLOSED"

// Vocabulario cerrado de sales_ai.models.MotivoPerdida (Fase 2.8).
export type MotivoPerdida =
  | "PRECIO"
  | "COMPETENCIA"
  | "MUY_CHICO"
  | "NO_RESPONDIO"
  | "NO_ERA_EL_MOMENTO"
  | "OTRO"

// GET /api/sales/leads/ — campos confirmados contra producción (Fase 2.1,
// Paso 0). last_message_direction viene en MAYÚSCULAS ("IN"/"OUT").
export interface Lead {
  id: number
  phone_e164: string
  name: string
  email: string
  company: string
  role: string
  city: string
  consorcios_count: number | null
  units_count: number | null
  current_system: string
  main_pain: string
  tags: string[]
  etiquetas_seguimiento: EtiquetaSeguimiento[]
  // CRM Tanda 2: de dónde llegó ("" = sin dato: los anteriores a la Tanda 2) y
  // desde cuándo espera una respuesta de una PERSONA (el bot no cuenta); null si no espera.
  origen: OrigenLead | ""
  campana: string
  esperando_persona_desde: string | null
  es_cliente: boolean
  stage: LeadStage
  // Fase 2.8: obligatorio al marcar el lead como perdido (stage=CLOSED
  // vía mark-lost) — motivo_perdida_detalle solo tiene contenido cuando
  // motivo_perdida es "OTRO". Ambos null/"" para leads CLOSED de antes
  // de esta fase (sin migración de datos que lo invente) y para
  // cualquier lead que nunca se marcó como perdido.
  motivo_perdida: MotivoPerdida | null
  motivo_perdida_detalle: string
  score: number
  last_inbound_at: string | null
  last_outbound_at: string | null
  // Fase 2.11: compartido por lead, no por empleado — si cualquiera del
  // equipo abre el hilo, queda "leído" para todos. `unread` es
  // computado por el backend (last_inbound_at vs. last_read_at), no
  // hace falta rederivarlo acá.
  last_read_at: string | null
  unread: boolean
  // Fase 3.1: conteo real de mensajes IN posteriores a last_read_at
  // (mismo criterio que `unread`, anotado en el backend) -- para el
  // badge numerado, no solo el booleano.
  unread_message_count: number
  // Fase 3.2, diseño aprobado: conteo de notas internas del lead, para
  // el indicador de la fila -- sin condición de lectura, a diferencia
  // de unread_message_count.
  notes_count: number
  // Fase 3.1, diseño aprobado: opuesto de "esperando respuesta" (ver
  // last_message_direction). Compartido por lead, timestamp nullable
  // (no booleano) -- se limpia solo con un mensaje IN nuevo, en el
  // backend (_log_message), nunca en el cliente.
  resuelto_at: string | null
  opted_out_at: string | null
  created_at: string
  updated_at: string
  last_message_text: string | null
  // Texto del último mensaje puntualmente ENTRANTE (lo que dijo el lead),
  // distinto de last_message_text (que casi siempre es la respuesta del
  // bot). null si el lead nunca escribió.
  last_inbound_text: string | null
  // Fase 3.4 (hallazgo en producción): content_type del adjunto del
  // último mensaje IN -- solo viene con valor cuando ese mensaje no
  // tenía texto (ej. una foto sin caption). Usarlo SOLO cuando
  // last_inbound_text está vacío pero last_inbound_at no es null --
  // si no, es "nunca escribió" de verdad.
  last_inbound_attachment_type: string | null
  last_message_direction: "IN" | "OUT" | null
  last_message_at: string | null
  // CRM Tanda 1a: quién escribió el último mensaje, para la vista previa como
  // WhatsApp: "contacto", "bot", o el nombre del empleado ("Equipo" en los
  // viejos, sin autor). null si el lead no tiene mensajes.
  last_message_author: string | null
  last_message_attachment_type: string | null
  // CRM Tanda 1b: fijado arriba por el usuario actual.
  fijado: boolean
  current_conversation_id: number | null
  // FK a User (no a UsuarioCRM) — ver sales_ai/views.py LeadViewSet.get_queryset.
  assigned_to_id: number | null
  assigned_to_name: string | null
  // Fase 2.8: computado (no un campo propio del modelo) — true cuando
  // TODAS las conversaciones no eliminadas del lead están archivadas.
  is_archived: boolean
  // Bot pausado (urgente, Paso 0 aprobado): true cuando un humano ya
  // intervino en la conversación actual (mensaje desde el inbox,
  // asignación, o pegó el link de Meet a mano) — el bot dejó de
  // responder ahí. Computado desde Conversation.bot_paused_at, no
  // vuelve a false solo; solo el botón "Reactivar bot" lo limpia.
  bot_paused: boolean
  // Commit E los agregó al modelo; sumados al serializer en la Fase 2.5.
  // La ficha de cliente completa (consorcios, UF, última liquidación) es
  // una fase aparte — esto es solo lo mínimo para no ocultar el estado.
  usuario_convertido_id: number | null
  // Fase 3.6: el backend los resuelve por FK (select_related) — el id pelado
  // no alcanza para decir de quién se desvincula al revertir.
  usuario_convertido_nombre: string | null
  usuario_convertido_organizacion: string | null
  fecha_conversion: string | null
}

// Campos de contacto/calificación editables desde la ficha del lead
// (Fase 2.5) — PATCH /api/sales/leads/{id}/. Coincide con
// LeadUpdateSerializer del backend: stage tiene su propio endpoint
// (set-stage), etiquetas_seguimiento el suyo (Fase 2.3), y es_cliente/
// usuario_convertido no se editan por acá.
export type LeadUpdatePayload = Partial<
  Pick<Lead, "name" | "email" | "company" | "role" | "city" | "consorcios_count" | "units_count" | "current_system" | "main_pain" | "score">
>

// Fase 3.2, diseño aprobado: notas INTERNAS por lead -- nunca se envían
// al contacto, nunca pasan por Twilio. author null (SET_NULL en el
// backend) significa que el usuario que la escribió ya no existe -- el
// componente que las renderiza tiene que mostrar "Autor eliminado", no
// un espacio vacío.
export interface LeadInternalNote {
  id: number
  lead: number
  author: number | null
  author_name: string
  text: string
  created_at: string
  updated_at: string
}

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type MessageDirection = "IN" | "OUT"
export type DeliveryStatus = "" | "queued" | "sent" | "delivered" | "read" | "failed"

export interface MessageAttachment {
  id: number
  file_name: string
  content_type: string
  size_bytes: number
  created_at: string
  download_url: string
}

// GET /api/sales/leads/{id}/messages/ (Fase 2.2, Paso 0 aprobado — opción
// B). Mismo shape que el Message del backend, más conversation (para
// dibujar los separadores de reenganche entre conversaciones del mismo
// lead) y conversacion_eliminada (la conversación de origen tiene
// is_deleted=True — decisión explícita de incluirla igual, atenuada, en
// vez de dejar un agujero invisible en la charla).
export interface ThreadMessage {
  id: number
  conversation: number
  direction: MessageDirection
  text: string
  provider: string
  provider_message_id: string
  delivery_status: DeliveryStatus
  sent_at: string | null
  delivered_at: string | null
  read_at: string | null
  failed_at: string | null
  error_code: string
  error_message: string
  // CRM Tanda 0: motivo del fallo en castellano, ya resuelto por el backend.
  // "" salvo cuando delivery_status es "failed".
  motivo_fallo: string
  // CRM Tanda 0: empleado que lo mandó. null / "" en los del bot, en los
  // entrantes y en los salientes anteriores a que existiera el dato.
  sent_by: number | null
  sent_by_name: string
  // Sin tipo cerrado a propósito: es donde vive la convención
  // payload.source === "inbox" que distingue humano de bot (ver
  // lib/thread-format.ts isHumanOutbound), no un contrato documentado del
  // backend.
  payload: Record<string, unknown>
  attachments: MessageAttachment[]
  created_at: string
  conversacion_eliminada: boolean
  // CRM Tanda 1b: el mensaje que el contacto citó al responder (null si no
  // citó nada o si el citado no está en nuestra base).
  cita?: { id: number; text: string; direction: MessageDirection } | null
}

// CRM Tanda 1b: datos extra que el backend guarda en payload de un entrante.
export interface UbicacionEntrante {
  latitud: string
  longitud: string
  direccion: string
  nombre: string
}

export interface ContactoEntrante {
  nombre: string
  telefonos: string[]
}

export interface RespuestaRapida {
  id: number
  atajo: string
  texto: string
  modificado_por_nombre: string
  updated_at: string
}

export interface MessageThreadPage {
  results: ThreadMessage[]
  next_cursor: string | null
  has_more: boolean
}

// Respuesta de assign/unassign (ConversationSerializer completo). No se
// usa para renderizar el hilo (eso lo cubre ThreadMessage/lead-thread) —
// solo para reconciliar el estado de asignación tras la mutación.
export interface Conversation {
  id: number
  lead: number
  status: "OPEN" | "CLOSED"
  assigned_to: number | null
  assigned_to_name: string | null
  assigned_at: string | null
  assigned_by: number | null
  assigned_by_name: string | null
  is_archived: boolean
  is_deleted: boolean
  created_at: string
  updated_at: string
}

// GET /crm/empleados/ (Fase 2.3, Paso 0 aprobado: list/retrieve relajado a
// IsCrmUser — antes solo ADMIN_CRM podía verlo, y un COMERCIAL necesita el
// listado para poder asignar). id es el de UsuarioCRM; user_id es el de
// User, el que espera assign() y el que trae Lead.assigned_to_id — son
// espacios de ids distintos, no intercambiables.
export interface Empleado {
  id: number
  user_id: number
  username: string
  email: string
  nombre: string
  apellido: string
  rol: CrmRol
  activo: boolean
  created_at: string
  updated_at: string
}

export interface TemplateVariable {
  key: string
  label: string
  required: boolean
}

// GET /api/sales/conversations/templates/. Hoy en producción devuelve
// UNA sola plantilla (la fija por settings) — el resto del catálogo
// (twilio_plantillas) tiene un bug de scoping heredado del modelo
// multi-tenant (created_by/main_user, que no aplica a usuarios CRM) y
// queda fuera. No se corrige en esta fase (Paso 0, Fase 2.3) — el tipo
// modela el contrato completo para no tener que tocarlo cuando se arregle.
export interface SalesTemplate {
  key: string
  label: string
  description: string
  template_sid: string
  source: string
  enabled: boolean
  preview_text: string
  variables: TemplateVariable[]
}

// Resultado de intentar mandar por Twilio (sales_ai/services/whatsapp_smart.py).
// wa.ok en false NO es un error HTTP — la request a /send/ puede devolver
// 200 con wa.ok=false (ej. fuera de ventana de 24h, error 63016 de Twilio).
export interface WaSendResult {
  ok: boolean
  mode?: string
  sid?: string
  error?: string
  code?: number | string | null
  detail?: string
  template_used?: boolean
}

// POST /api/sales/leads/{id}/send/ y /api/sales/conversations/{id}/send-template/.
// "ok" de raíz es SIEMPRE true si la request se procesó (el mensaje se creó
// en la base) — NUNCA usarlo para decidir si el WhatsApp salió. Mirar
// wa?.ok (puede ser null si text vino vacío, ej. solo adjunto).
export interface SendMessageResponse {
  ok: boolean
  wa: WaSendResult | null
  message: Omit<ThreadMessage, "conversacion_eliminada">
}

// Fase 2.12: MeetingViewSet (sales_ai/views.py). status es el valor
// crudo guardado (SCHEDULED/CONFIRMED/CANCELLED, Meeting.STATUS_CHOICES)
// — display_status es el que hay que mostrar (agrega DONE, derivado de
// scheduled_at+duration contra "ahora", ya resuelto server-side, mismo
// criterio que unread en la 2.11). Usar SIEMPRE display_status para la
// UI, status solo si hace falta el valor "real" guardado en la base.
// CRM Tanda 6: HELD (se hizo) y NO_SHOW (no vino) los marca una persona.
export type MeetingStatus = "SCHEDULED" | "CONFIRMED" | "CANCELLED" | "HELD" | "NO_SHOW"
export type MeetingDisplayStatus = MeetingStatus | "DONE"

export interface MeetingLead {
  id: number
  name: string
  phone_e164: string
  email: string
  company_name: string
}

export interface Meeting {
  id: number
  scheduled_at: string
  duration_minutes: number
  status: MeetingStatus
  display_status: MeetingDisplayStatus
  meeting_url: string
  provider_event_id: string
  event_html_link: string
  lead: MeetingLead
  title: string
}

export interface CreateMeetingPayload {
  lead_id: number
  scheduled_at: string
  duration_minutes?: number
  email?: string
  notificar?: boolean
}

export interface CreateMeetingResponse {
  ok: boolean
  meeting: Meeting
  wa: WaSendResult | null
}

// Fase 3.6: usuario elegible para vincular a un lead convertido en cliente.
// organizacion es el username del principal cuando es_asociado — el dato que
// confirma que se vinculó bien ("Cintia Ojeda — asociada de dacarbone").
// leads_vinculados NO oculta al usuario: una persona puede escribir desde dos
// números y los dos leads pueden apuntar al mismo User.
export interface ClienteSugerido {
  id: number
  nombre: string
  username: string
  email: string
  es_asociado: boolean
  organizacion: string | null
  leads_vinculados: number[]
}

// Fase 3.7: alta manual de un lead (POST /api/sales/leads/). "phone" va
// CRUDO — el backend lo normaliza a E.164 (normalize_phone_to_e164) y
// rechaza con 400 lo que no pueda interpretar; normalizarlo también acá
// sería una segunda definición de lo mismo.
//
// Los opcionales se OMITEN cuando el campo quedó vacío, no se mandan como
// "": consorcios_count/units_count son enteros nullable en el modelo y un
// "" no pasa la validación de DRF.
//
// usuario_id solo viaja cuando el operador confirmó explícitamente el
// vínculo (checkbox tildado). Sin él, el backend re-chequea el teléfono
// por su cuenta y decide entre TELEFONO_COMPARTIDO, REVISAR_CLIENTE o
// nada — ver LeadCreateSerializer.create.
export type OrigenLead = "META" | "GOOGLE" | "WEB" | "REFERIDO" | "MANUAL" | "IMPORTADO" | "DIRECTO"

// CRM Tanda 2: ajustes del CRM (GET/PATCH /api/sales/ajustes/, solo admin) y reglas de origen.
// CRM Tanda 3 (entrega D): lo del agente que conversa dentro de los ajustes. Los cuatro últimos son de solo lectura.
export interface AjustesAgente {
  agente_activo: boolean
  agente_tope_mensual_usd: string
  agente_max_llamadas_dia: number
  agente_max_conversaciones_nuevas_dia: number | null
  agente_solo_fuera_de_horario: boolean
  agente_gastado_mes_usd: string
  agente_llamadas_hoy: number
  agente_conversaciones_nuevas_hoy: number
  // Vacío si se puede encender; si no, el motivo en castellano.
  agente_no_se_puede_encender: string
}

// CRM Tanda 7: seguimientos que salen solos por plantilla. Los dos últimos son de solo lectura.
export type MotivoSeguimiento = "SE_CALLO" | "DEMO_SIN_CONFIRMAR" | "DEMO_SIN_CONTACTO"
export interface AjustesAutonomia {
  autonomia_activa: boolean
  autonomia_modo: "APROBACION" | "AUTOMATICO"
  autonomia_max_por_dia: number
  autonomia_hora_desde: number
  autonomia_hora_hasta: number
  autonomia_max_plantillas_mes: number
  autonomia_motivos: MotivoSeguimiento[]
  autonomia_sid_retomar: string
  autonomia_sid_confirmar_demo: string
  autonomia_sid_post_demo: string
  autonomia_enviadas_hoy: number
  autonomia_enviadas_mes: number
}

export interface ItemLote {
  id: number
  lead_id: number
  lead_nombre: string
  motivo: MotivoSeguimiento
  motivo_label: string
  plantilla: string
  estado: "EN_LOTE" | "QUITADO" | "ENVIADO" | "FALLO"
  vista_previa: string
  problema: string
}

export interface LoteDeHoy {
  activa: boolean
  modo: "APROBACION" | "AUTOMATICO"
  en_horario: boolean
  enviadas_hoy: number
  tope_dia: number
  enviadas_mes: number
  tope_mes: number
  items: ItemLote[]
}

// CRM Tanda 8a: mensajes a clientes por plantilla. "clientes_enviados_hoy" es de solo lectura.
export interface AjustesClientes {
  clientes_activo: boolean
  clientes_max_por_dia: number
  clientes_dias_entre_envios: number
  clientes_sid_novedad: string
  clientes_sid_uso: string
  clientes_sid_soporte: string
  clientes_sid_capacitacion: string
  clientes_enviados_hoy: number
}

export type PlantillaCliente = "NOVEDAD" | "USO" | "SOPORTE" | "CAPACITACION"

export interface ClienteParaEscribir {
  lead_id: number
  nombre: string
  telefono: string
  ultimo_mensaje_nuestro: string | null
  ultimo_mensaje_del_cliente: string | null
  ultimo_envio_plantilla: string | null
  con_baja: boolean
  problema: string
}

export interface PlantillaDeCliente {
  clave: PlantillaCliente
  nombre: string
  etiqueta: string
  texto: string
  cargada: boolean
}

export interface ListaClientes {
  activo: boolean
  no_se_puede_enviar_ahora: string
  enviados_hoy: number
  tope_dia: number
  dias_entre_envios: number
  plantillas: PlantillaDeCliente[]
  items: ClienteParaEscribir[]
}

export interface PreviaCliente {
  lead_id: number
  nombre: string
  problema: string
  texto: string
}

export interface PreviaClientes {
  plantilla: PlantillaCliente
  no_se_puede_enviar_ahora: string
  items: PreviaCliente[]
}

export interface ResultadoEnvioClientes {
  estado: string
  enviados: number
  fallaron: number
  salteados: { lead_id: number; motivo: string }[]
}

export interface AjustesCrm extends AjustesAgente, AjustesAutonomia, AjustesClientes {
  reparto_activo: boolean
  modo_primer_contacto: "BOT" | "ACUSE"
  texto_acuse: string
  alarma_activa: boolean
  alarma_minutos_dueno: number
  alarma_minutos_admin: number
  alarma_hora_desde: number
  alarma_hora_hasta: number
  alarma_max_horas: number
  // CRM Tanda 4: copiloto del vendedor.
  copiloto_activo: boolean
  copiloto_tope_mensual_usd: string
  copiloto_max_llamadas_dia: number
  copiloto_gastado_mes_usd: string
  ficha_activa_version: number | null
  // CRM Tanda 5: seguimiento.
  seguimiento_activo: boolean
  seguimiento_dias_silencio: number
  seguimiento_max_dias: number
  updated_at: string
}

// CRM Tanda 5: una fila de la página Seguimiento.
export interface Seguimiento {
  id: number
  lead_id: number
  lead_nombre: string
  empresa: string
  etapa: string
  motivo: "SE_CALLO" | "DEMO_SIN_CONFIRMAR" | "DEMO_SIN_CONTACTO"
  motivo_label: string
  estado: "PENDIENTE" | "POSPUESTO" | "RESUELTO" | "DESCARTADO"
  intento: number
  sugerir_perder: boolean
  posponer_hasta: string | null
  dueno_nombre: string
  // Minutos que le quedan a la ventana de 24 h de WhatsApp; 0 = cerrada.
  ventana: number
  // CRM Tanda 7: "" si nunca estuvo en un lote.
  auto_estado: "" | "EN_LOTE" | "QUITADO" | "ENVIADO" | "FALLO"
  auto_enviado_at: string | null
  sugerencia: { resumen: string; proximo_paso_label: string; tiene_borrador: boolean; creada: string } | null
  created_at: string
}

// CRM Tanda 4: lo que sugiere el copiloto para un lead.
export type ProximoPasoCopiloto =
  | "RESPONDER"
  | "MANDAR_PRECIO"
  | "OFRECER_DEMO"
  | "MANDAR_LINK_DEMO"
  | "SEGUIMIENTO"
  | "ESPERAR"
  | "DAR_POR_PERDIDO"

export interface DatoFichaSugerido {
  campo: string
  valor: string | number
  evidencia: string
  aceptado: boolean
}

export interface EtiquetaSugerida {
  etiqueta: string
  aceptada: boolean
}

export interface SugerenciaCopiloto {
  id: number
  resumen: string
  proximo_paso: ProximoPasoCopiloto
  proximo_paso_label: string
  proximo_paso_motivo: string
  borrador: string
  sin_borrador_motivo: string
  datos_ficha: DatoFichaSugerido[]
  etiquetas: EtiquetaSugerida[]
  accion_borrador: "" | "CARGADO" | "USADO" | "EDITADO" | "DESCARTADO" | "IGNORADO"
  desactualizada: boolean
  ficha_version: number | null
  created_at: string
}

export interface SugerenciaDelLead {
  copiloto_activo: boolean
  sugerencia: SugerenciaCopiloto | null
  // Solo después de "Actualizar".
  estado?: string
  motivo?: string
}

export interface FichaComercialResumen {
  id: number
  version: number
  notas: string
  aprobada: boolean
  activa: boolean
  aprobada_por_nombre: string | null
  aprobada_at: string | null
  created_at: string
  largo: number
}

export interface FichaComercial extends FichaComercialResumen {
  contenido: string
}

export interface CalidadCopiloto {
  dias: number
  sugerencias: number
  con_borrador: number
  sin_borrador: number
  borrador_por_accion: Record<string, number>
  datos_aceptados: number
  datos_propuestos: number
  gastado_mes_usd: string
  tope_mensual_usd: string
  llamadas_hoy: number
  max_llamadas_dia: number
}

export interface ReglaOrigen {
  id: number
  frase: string
  origen: OrigenLead
  campana: string
  activa: boolean
  orden: number
}

export interface CreateLeadPayload {
  phone: string
  origen?: OrigenLead
  campana?: string
  name: string
  email?: string
  company?: string
  city?: string
  consorcios_count?: number
  units_count?: number
  current_system?: string
  main_pain?: string
  usuario_id?: number
}

// GET /api/sales/leads/check-phone/?phone=<crudo> — consulta de SOLO
// LECTURA para el blur del campo teléfono. No valida duplicado de lead
// (eso es exclusivo del POST) ni crea nada.
//   null       → el teléfono no corresponde a ningún cliente conocido.
//   "match"    → un único cliente candidato; se ofrece vincularlo.
//   "colision" → varios candidatos; el backend lo va a marcar cliente sin
//                vincular, no hay nada que elegir desde la UI.
// organizacion puede venir null (un administrador sin organización a la
// que colgarse), así que el copy no puede asumir que hay algo que mostrar.
export type ClienteMatch =
  | { tipo: "match"; usuario_id: number; nombre: string; organizacion: string | null }
  | { tipo: "colision" }

export interface CheckPhoneResponse {
  phone_e164: string | null
  cliente_match: ClienteMatch | null
}

// Cuerpo extra del 400 cuando el teléfono ya tiene un lead: el backend lo
// manda TIPADO (es_cliente es un booleano de verdad, no el "False" string
// que saldría si viajara adentro del detail del ValidationError de DRF) —
// se puede usar directo para decidir a qué segmento navegar.
export interface LeadExistente {
  id: number
  nombre: string
  phone_e164: string
  es_cliente: boolean
}

// Fase 3.8: recordatorios internos y mensajes programados. Los dos son la
// MISMA fila del backend (sales_ai.LeadProgramado) a propósito: cuando un
// MENSAJE no se puede enviar degrada a aviso interno, y con dos tablas esa
// degradación perdería el rastro de que empezó siendo un mensaje.
//   RECORDATORIO → no sale nada al contacto, solo un push al destinatario.
//   MENSAJE      → sale por WhatsApp, por el mismo camino que el envío
//                  manual de la bandeja.
export type TipoProgramado = "RECORDATORIO" | "MENSAJE"

// ENVIADO de un MENSAJE significa "Twilio lo aceptó", NO "el contacto lo
// recibió": el 63016 de ventana cerrada suele llegar después, por el status
// callback, y ahí la fila pasa sola a FALLIDO (backend). No rederivar esto
// en el cliente.
export type EstadoProgramado = "PENDIENTE" | "ENVIADO" | "FALLIDO" | "CANCELADO"

export interface LeadProgramado {
  id: number
  lead: number
  lead_nombre: string
  lead_phone_e164: string
  lead_es_cliente: boolean
  tipo: TipoProgramado
  scheduled_at: string
  texto: string
  estado: EstadoProgramado
  // Motivo de la degradación cuando estado es FALLIDO ("Ventana de 24h
  // cerrada", "Venció sin procesarse", o el error crudo de Twilio).
  error: string
  // Derivado POR EL BACKEND (pendiente + scheduled_at ya pasado). Viene
  // resuelto a propósito para que el badge del nav y la lista no puedan
  // discrepar por el reloj del navegador.
  vencido: boolean
  created_by: number
  created_by_nombre: string
  destinatario: number
  destinatario_nombre: string
  message: number | null
  executed_at: string | null
  created_at: string
  updated_at: string
}

// destinatario opcional: sin él, el backend lo completa con el creador.
export interface CreateProgramadoPayload {
  lead: number
  tipo: TipoProgramado
  scheduled_at: string
  texto: string
  destinatario?: number
}

// GET /api/sales/programados/summary/ — solo del usuario actual. Endpoint
// propio y no un conteo sobre la lista: el badge vive en el header, visible
// desde cualquier pantalla.
export interface ProgramadosSummary {
  pendientes: number
  vencidos: number
  fallidos: number
}

// CRM Tanda 8b: presupuesto (UF x precio fijo por UF). El texto lo arma el servidor; la persona lo revisa y lo manda.
export interface CotizacionLead {
  unidades: number[]
  total_uf: number
  precio_por_uf: number
  total_mensual: number
  texto: string
  uf_guardadas: boolean
  units_count: number | null
}
