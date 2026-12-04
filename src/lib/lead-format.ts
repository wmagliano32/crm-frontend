import type { EtiquetaSeguimiento, LeadStage, MotivoPerdida, OrigenLead } from "@/lib/types"

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return ""
  const diffMs = Date.now() - new Date(iso).getTime()
  const diffMin = Math.round(diffMs / 60_000)
  if (diffMin < 1) return "ahora"
  if (diffMin < 60) return `${diffMin} min`
  const diffH = Math.round(diffMin / 60)
  if (diffH < 24) return `${diffH} h`
  const diffD = Math.round(diffH / 24)
  return `${diffD} d`
}

// Clase de color según antigüedad del último mensaje: un lead de 4 meses y
// uno de 2hs no pueden verse igual. < 24h resalta (recién pasó algo), 1-7d
// es el gris "normal" de antes, > 7d ámbar (se está enfriando), > 30d rojo
// (lead frío). Ordenar por más antiguo primero (como hace "Pendientes")
// deja los rojos arriba solo — no hace falta lógica de orden aparte.
export function ageColorClass(iso: string | null): string {
  if (!iso) return "text-muted-foreground"
  const hours = (Date.now() - new Date(iso).getTime()) / 3_600_000
  if (hours < 24) return "text-foreground font-medium"
  if (hours <= 24 * 7) return "text-muted-foreground"
  if (hours <= 24 * 30) return "text-amber-600 dark:text-amber-500 font-medium"
  return "text-rose-600 dark:text-rose-500 font-semibold"
}

// Fase 3.4 (hallazgo en producción): Message.text es "" (no null) cuando
// el mensaje entrante es un adjunto sin caption -- sin esto, la fila
// mostraba "Sin respuesta del lead" como si el contacto nunca hubiera
// escrito, aunque mandó un archivo. Mismo criterio visual que WhatsApp
// (ícono + tipo, no el nombre de archivo).
export function attachmentPreviewLabel(contentType: string | null): string {
  if (!contentType) return "Envió un archivo"
  if (contentType.startsWith("image/")) return "📷 Foto"
  if (contentType.startsWith("audio/")) return "🎤 Audio"
  if (contentType.startsWith("video/")) return "🎥 Video"
  return "📄 Documento"
}

// CRM Tanda 1a: vista previa como WhatsApp, con quién escribió lo último
// delante ("Bot: …", "Ana: …"); lo del contacto va sin prefijo.
export function lastMessagePreview(lead: {
  last_message_text: string | null
  last_message_author: string | null
  last_message_attachment_type: string | null
}): { prefijo: string | null; texto: string } | null {
  if (!lead.last_message_author) return null
  const texto = (lead.last_message_text ?? "").trim() || attachmentPreviewLabel(lead.last_message_attachment_type)
  if (lead.last_message_author === "contacto") return { prefijo: null, texto }
  return { prefijo: lead.last_message_author === "bot" ? "Bot" : lead.last_message_author, texto }
}

// CRM Tanda 2: de dónde llegó el lead.
const ORIGEN_LABEL: Record<OrigenLead, string> = {
  META: "Anuncio de Meta",
  GOOGLE: "Anuncio de Google",
  WEB: "Formulario web",
  REFERIDO: "Referido",
  MANUAL: "Alta manual",
  IMPORTADO: "Importado",
  DIRECTO: "Directo",
}

export const ORIGENES: OrigenLead[] = ["META", "GOOGLE", "WEB", "REFERIDO", "MANUAL", "IMPORTADO", "DIRECTO"]

export function origenLabel(origen: string | null | undefined): string {
  if (!origen) return "Sin dato"
  return ORIGEN_LABEL[origen as OrigenLead] ?? origen
}

// "Meta · Contabilidad", o solo "Anuncio de Meta" si no hay campaña.
export function origenCompleto(origen: string | null | undefined, campana: string | null | undefined): string {
  const base = origenLabel(origen)
  return campana ? `${base} · ${campana}` : base
}

// CRM Tanda 2: cuánto lleva esperando una respuesta de una persona. Se muestra
// recién a partir de 10 minutos (antes no es una demora) y se pone rojo a los
// 30. Es tiempo corrido, no de horario hábil: la alarma de verdad (push) corre
// en el servidor; esto es solo la pista visual de la fila.
export function demoraEnFila(desdeIso: string | null | undefined, ahoraMs: number): { texto: string; urgente: boolean } | null {
  if (!desdeIso) return null
  const minutos = Math.floor((ahoraMs - new Date(desdeIso).getTime()) / 60_000)
  if (minutos < 10) return null
  const texto =
    minutos < 60 ? `${minutos} min` : minutos < 60 * 24 ? `${Math.floor(minutos / 60)} h` : `${Math.floor(minutos / 1440)} d`
  return { texto, urgente: minutos >= 30 }
}

export function initialsFor(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return "?"
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// Última línea de fallback cuando el lead no tiene nombre cargado.
export function displayNameFor(lead: { name: string; phone_e164: string }): string {
  return lead.name.trim() || lead.phone_e164
}

const STAGE_COLOR: Record<LeadStage, string> = {
  NEW: "bg-slate-400",
  QUALIFY: "bg-sky-500",
  PITCH: "bg-indigo-500",
  SCHEDULING: "bg-violet-500",
  BOOKED: "bg-emerald-500",
  HANDOFF: "bg-amber-500",
  OPTED_OUT: "bg-rose-500",
  CLOSED: "bg-zinc-400",
}

export function stageColorClass(stage: LeadStage): string {
  return STAGE_COLOR[stage] ?? "bg-slate-400"
}

const STAGE_LABEL: Record<LeadStage, string> = {
  NEW: "Nuevo",
  QUALIFY: "Calificando",
  PITCH: "Presentación",
  SCHEDULING: "Agendando",
  BOOKED: "Demo agendada",
  HANDOFF: "Handoff",
  OPTED_OUT: "Se dio de baja",
  CLOSED: "Cerrado",
}

export function stageLabel(stage: LeadStage): string {
  return STAGE_LABEL[stage] ?? stage
}

// Vocabulario cerrado COMPLETO (sales_ai.models.EtiquetaSeguimiento). El
// Record tipado es a propósito: sumar un valor al type sin darle label acá
// no compila, así que una etiqueta nueva del backend nunca puede terminar
// mostrándose en pantalla como "REVISAR_CLIENTE" en mayúsculas.
const ETIQUETA_LABEL: Record<EtiquetaSeguimiento, string> = {
  RESPONDER_HOY: "Responder hoy",
  ESPERANDO_CLIENTE: "Esperando cliente",
  PIDIO_PRECIO: "Pidió precio",
  DEMO_AGENDADA: "Demo agendada",
  TRABADO: "Trabado",
  SIN_DATOS: "Sin datos",
  TELEFONO_COMPARTIDO: "Teléfono compartido",
  REVISAR_CLIENTE: "¿Es cliente?",
}

// Las que se OFRECEN en el selector de "agregar etiqueta", en ese orden.
// No es el vocabulario completo: TELEFONO_COMPARTIDO (Fase 2.13) y
// REVISAR_CLIENTE (Fase 3.7) las pone el backend solo, y afirman algo
// sobre el matching de teléfono contra clientes que un operador no puede
// verificar a mano — dejar que las agregue sería dejarlo mentir sobre el
// estado del sistema. Quitarlas sí se puede (es la acción real: "ya lo
// revisé"), y eso funciona por otro camino: la cabecera del hilo dibuja
// las etiquetas ACTIVAS del lead, no esta lista.
export const ALL_ETIQUETAS: EtiquetaSeguimiento[] = [
  "RESPONDER_HOY",
  "ESPERANDO_CLIENTE",
  "PIDIO_PRECIO",
  "DEMO_AGENDADA",
  "TRABADO",
  "SIN_DATOS",
]

export function etiquetaLabel(etiqueta: string): string {
  return ETIQUETA_LABEL[etiqueta as EtiquetaSeguimiento] ?? etiqueta
}

const MOTIVO_PERDIDA_LABEL: Record<MotivoPerdida, string> = {
  PRECIO: "Precio",
  COMPETENCIA: "Competencia",
  MUY_CHICO: "Consorcio muy chico",
  NO_RESPONDIO: "No respondió",
  NO_ERA_EL_MOMENTO: "No era el momento",
  OTRO: "Otro",
}

// Orden en que se ofrecen en el selector de "Marcar como perdido"
// (sales_ai.models.MotivoPerdida en el backend).
export const ALL_MOTIVOS_PERDIDA = Object.keys(MOTIVO_PERDIDA_LABEL) as MotivoPerdida[]

export function motivoPerdidaLabel(motivo: MotivoPerdida | null): string {
  if (!motivo) return ""
  return MOTIVO_PERDIDA_LABEL[motivo] ?? motivo
}
