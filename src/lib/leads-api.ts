import { apiFetch } from "@/lib/api-client"
import type { CheckPhoneResponse, ClienteSugerido, CreateLeadPayload, EtiquetaSeguimiento, Lead, LeadInternalNote, LeadStage, LeadUpdatePayload, MotivoPerdida, PaginatedResponse } from "@/lib/types"

export type LeadsScope = "all" | "archived" | "handoff"

export interface FetchLeadsParams {
  scope?: LeadsScope
  q?: string
}

// CRM Tanda 1a: sigue las páginas hasta el final. Antes se pedía una sola
// página de 250 y lo que quedaba afuera no se veía. Las pestañas y los
// contadores se calculan acá sobre la lista entera (Pendientes, Míos,
// segmentos), así que hace falta tenerla completa; con unos cientos de leads
// son pocas páginas.
const MAX_PAGINAS = 40

export async function fetchLeads(params: FetchLeadsParams = {}): Promise<PaginatedResponse<Lead>> {
  const search = new URLSearchParams()
  if (params.scope) search.set("scope", params.scope)
  if (params.q) search.set("q", params.q)
  const results: Lead[] = []
  let primera: PaginatedResponse<Lead> | null = null
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const pedido = new URLSearchParams(search)
    if (pagina > 1) pedido.set("page", String(pagina))
    const qs = pedido.toString()
    const respuesta = await apiFetch<PaginatedResponse<Lead>>(`/api/sales/leads/${qs ? `?${qs}` : ""}`)
    primera ??= respuesta
    results.push(...respuesta.results)
    if (!respuesta.next) break
  }
  return { count: primera?.count ?? results.length, next: null, previous: null, results }
}

export function fetchLead(id: number): Promise<Lead> {
  return apiFetch<Lead>(`/api/sales/leads/${id}/`)
}

interface EtiquetaMutationResponse {
  ok: boolean
  etiquetas_seguimiento: EtiquetaSeguimiento[]
}

// Uno solo por request — el backend rechaza (400) si vienen los dos o
// ninguno (sales_ai/views.py LeadViewSet.etiquetas, Fase 2.3).
export function addLeadEtiqueta(leadId: number, etiqueta: EtiquetaSeguimiento): Promise<EtiquetaMutationResponse> {
  return apiFetch(`/api/sales/leads/${leadId}/etiquetas/`, { method: "POST", body: { add: etiqueta } })
}

export function removeLeadEtiqueta(leadId: number, etiqueta: EtiquetaSeguimiento): Promise<EtiquetaMutationResponse> {
  return apiFetch(`/api/sales/leads/${leadId}/etiquetas/`, { method: "POST", body: { remove: etiqueta } })
}

// CRM Tanda 1b: fijar arriba (cada uno los suyos).
export function fijarLead(leadId: number, fijar: boolean): Promise<{ ok: boolean; fijado: boolean }> {
  return apiFetch(`/api/sales/leads/${leadId}/fijar/`, { method: fijar ? "POST" : "DELETE" })
}

export function handoffLead(leadId: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/sales/leads/${leadId}/handoff/`, { method: "POST" })
}

// PATCH real sobre el recurso (Fase 2.5) — el backend devuelve la lectura
// completa (LeadSerializer), no un eco del payload de escritura, así que
// esto ya sirve para actualizar la caché sin un GET aparte.
export function updateLead(leadId: number, patch: LeadUpdatePayload): Promise<Lead> {
  return apiFetch<Lead>(`/api/sales/leads/${leadId}/`, { method: "PATCH", body: patch })
}

export function setLeadStage(leadId: number, stage: LeadStage): Promise<{ ok: boolean; stage: LeadStage }> {
  return apiFetch(`/api/sales/leads/${leadId}/set-stage/`, { method: "POST", body: { stage } })
}

// Fase 2.8: archivar/desarchivar TOCA TODAS las conversaciones no
// eliminadas del lead a la vez (ver sales_ai/views.py
// _set_lead_conversations_archived) — no solo la actual. Un lead con
// historial de conversaciones viejas necesita eso para desaparecer de
// Pendientes/Todos de verdad, no solo de la vista superficial.
export function archiveLead(leadId: number): Promise<{ ok: boolean; archived: boolean; conversations_affected: number }> {
  return apiFetch(`/api/sales/leads/${leadId}/archive/`, { method: "POST" })
}

export function unarchiveLead(leadId: number): Promise<{ ok: boolean; archived: boolean; conversations_affected: number }> {
  return apiFetch(`/api/sales/leads/${leadId}/unarchive/`, { method: "POST" })
}

// motivoDetalle solo se manda (y solo importa) cuando motivo es "OTRO" —
// el backend lo exige en ese caso y lo ignora en cualquier otro.
export function markLeadLost(
  leadId: number,
  motivo: MotivoPerdida,
  motivoDetalle?: string
): Promise<{ ok: boolean; stage: LeadStage; motivo_perdida: MotivoPerdida; motivo_perdida_detalle: string }> {
  return apiFetch(`/api/sales/leads/${leadId}/mark-lost/`, {
    method: "POST",
    body: { motivo, motivo_detalle: motivoDetalle ?? "" },
  })
}

// Vuelve a PITCH y limpia motivo_perdida/motivo_perdida_detalle (mismo
// punto de recuperación que reactivar desde OPTED_OUT).
export function reopenLead(leadId: number): Promise<{ ok: boolean; stage: LeadStage }> {
  return apiFetch(`/api/sales/leads/${leadId}/reopen/`, { method: "POST" })
}

// ADMIN_CRM only (403 para el resto) — soft-delete propio del Lead, sin
// undo desde la UI.
export function deleteLead(leadId: number): Promise<{ ok: boolean; deleted: boolean }> {
  return apiFetch(`/api/sales/leads/${leadId}/delete/`, { method: "POST" })
}

// Fase 2.11: compartido por lead (no por empleado) — cualquier CRM
// activo puede llamarlo, se dispara al abrir el hilo.
export function markLeadRead(leadId: number): Promise<{ ok: boolean; last_read_at: string }> {
  return apiFetch(`/api/sales/leads/${leadId}/mark-read/`, { method: "POST" })
}

// Urgente, Paso 0 aprobado: única forma de que el bot vuelva a hablar en
// la conversación OPEN actual del lead — nada lo reactiva solo.
export function reactivateBot(leadId: number): Promise<{ ok: boolean; bot_paused: boolean }> {
  return apiFetch(`/api/sales/leads/${leadId}/reactivate-bot/`, { method: "POST" })
}

// Fase 3.1, diseño aprobado: opuesto del punto azul de "esperando
// respuesta" — compartido por lead (mismo criterio que mark-read). Se
// limpia solo en el backend cuando llega un mensaje entrante nuevo, no
// hay "desmarcar" manual.
export function markLeadResolved(leadId: number): Promise<{ ok: boolean; resuelto_at: string }> {
  return apiFetch(`/api/sales/leads/${leadId}/mark-resolved/`, { method: "POST" })
}

// Fase 3.2, diseño aprobado: notas INTERNAS -- nunca se envían al
// contacto, nunca pasan por Twilio. Cualquier CRM activo puede leer y
// crear; editar/borrar una nota puntual está restringido al autor o
// ADMIN_CRM (chequeo real en el backend, ver LeadViewSet.note_detail).
export function fetchLeadNotes(leadId: number): Promise<LeadInternalNote[]> {
  return apiFetch(`/api/sales/leads/${leadId}/notes/`)
}

export function createLeadNote(leadId: number, text: string): Promise<LeadInternalNote> {
  return apiFetch(`/api/sales/leads/${leadId}/notes/`, { method: "POST", body: { text } })
}

export function updateLeadNote(leadId: number, noteId: number, text: string): Promise<LeadInternalNote> {
  return apiFetch(`/api/sales/leads/${leadId}/notes/${noteId}/`, { method: "PATCH", body: { text } })
}

export function deleteLeadNote(leadId: number, noteId: number): Promise<void> {
  return apiFetch(`/api/sales/leads/${leadId}/notes/${noteId}/`, { method: "DELETE" })
}

// Fase 3.6: buscador de usuarios elegibles para vincular. Endpoint propio del
// CRM porque UserViewSet es tenant-scoped y un comercial no vería a ningún
// cliente. El backend ignora términos de menos de 2 caracteres.
export function searchClientes(q: string): Promise<{ results: ClienteSugerido[] }> {
  return apiFetch(`/api/sales/leads/clientes-search/?q=${encodeURIComponent(q)}`)
}

// usuarioId null → se marca como cliente SIN vincular. Es el caso real: a
// veces se sabe que es cliente pero no de quién, y marcarlo calla al bot de
// inmediato. El vínculo se completa después llamando de nuevo.
export function convertLeadToClient(leadId: number, usuarioId: number | null): Promise<Lead> {
  return apiFetch(`/api/sales/leads/${leadId}/convert-to-client/`, {
    method: "POST",
    body: usuarioId === null ? {} : { usuario_id: usuarioId },
  })
}

// Limpia los tres campos. El bot vuelve a tratarlo como prospecto — por eso
// la UI lo confirma antes.
export function revertLeadToProspect(leadId: number): Promise<Lead> {
  return apiFetch(`/api/sales/leads/${leadId}/revert-to-prospect/`, { method: "POST" })
}

// Fase 3.7: alta manual. Devuelve el Lead con el shape COMPLETO de lectura
// (LeadSerializer), no un eco del payload de escritura — por eso se puede
// navegar directo al lead nuevo con lo que responde, incluido es_cliente,
// que es lo que decide el segmento de destino.
//
// El 400 por teléfono duplicado trae "lead_existente" en el body del
// ApiError (ver LeadExistente); quien llama tiene que mirarlo antes de
// caer en el mensaje de error genérico.
export function createLead(payload: CreateLeadPayload): Promise<Lead> {
  return apiFetch<Lead>(`/api/sales/leads/`, { method: "POST", body: payload })
}

// Solo lectura, no crea ni valida duplicados — se usa al perder foco el
// campo de teléfono del formulario de alta, para poder ofrecer el vínculo
// con un cliente ANTES de crear. El teléfono va crudo: normalizarlo es
// del backend.
export function checkLeadPhone(rawPhone: string): Promise<CheckPhoneResponse> {
  return apiFetch<CheckPhoneResponse>(`/api/sales/leads/check-phone/?phone=${encodeURIComponent(rawPhone)}`)
}
