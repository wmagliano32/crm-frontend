import { apiFetch } from "@/lib/api-client"
import type { MessageThreadPage } from "@/lib/types"

export interface FetchLeadMessagesParams {
  before?: string
  // Fase 2.11.1: para el polling del hilo abierto — trae solo los
  // mensajes con id > afterId, sin repaginar desde el principio.
  afterId?: number
  limit?: number
}

// CRM Tanda 1b: mensajes del chat que tienen el texto (hasta 50, del más nuevo
// al más viejo).
export function searchLeadMessages(leadId: number, q: string): Promise<MessageThreadPage> {
  return apiFetch<MessageThreadPage>(`/api/sales/leads/${leadId}/messages/?q=${encodeURIComponent(q)}`)
}

export function fetchLeadMessages(leadId: number, params: FetchLeadMessagesParams = {}): Promise<MessageThreadPage> {
  const search = new URLSearchParams()
  if (params.before) search.set("before", params.before)
  if (params.afterId !== undefined) search.set("after_id", String(params.afterId))
  if (params.limit) search.set("limit", String(params.limit))
  const qs = search.toString()
  return apiFetch<MessageThreadPage>(`/api/sales/leads/${leadId}/messages/${qs ? `?${qs}` : ""}`)
}
