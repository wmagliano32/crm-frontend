import { apiFetch } from "@/lib/api-client"
import type {
  CreateProgramadoPayload,
  EstadoProgramado,
  LeadProgramado,
  PaginatedResponse,
  ProgramadosSummary,
} from "@/lib/types"

export interface FetchProgramadosParams {
  // "equipo" trae los de todo el equipo; sin esto, solo los propios.
  // Decisión de Walter (Fase 3.8): un recordatorio tiene dueño explícito,
  // a diferencia del estado de lectura de la 2.11, que es compartido.
  scope?: "equipo"
  lead?: number
  estados?: EstadoProgramado[]
}

export function fetchProgramados(params: FetchProgramadosParams = {}): Promise<PaginatedResponse<LeadProgramado>> {
  const search = new URLSearchParams()
  if (params.scope) search.set("scope", params.scope)
  if (params.lead !== undefined) search.set("lead", String(params.lead))
  // CSV, no repetición del parámetro — así lo lee el backend.
  if (params.estados?.length) search.set("estado", params.estados.join(","))
  const qs = search.toString()
  return apiFetch(`/api/sales/programados/${qs ? `?${qs}` : ""}`)
}

export function createProgramado(payload: CreateProgramadoPayload): Promise<LeadProgramado> {
  return apiFetch<LeadProgramado>(`/api/sales/programados/`, { method: "POST", body: payload })
}

// 409 si ya dejó de estar pendiente: el barrido lo tomó entre que se
// dibujó la lista y el click. NO es un error de red — hay que refrescar y
// mostrar el estado real, nunca decirle "cancelado" al operador sobre un
// WhatsApp que ya salió.
export function cancelProgramado(id: number): Promise<LeadProgramado> {
  return apiFetch<LeadProgramado>(`/api/sales/programados/${id}/cancel/`, { method: "POST" })
}

export function fetchProgramadosSummary(): Promise<ProgramadosSummary> {
  return apiFetch(`/api/sales/programados/summary/`)
}
