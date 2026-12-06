import { apiFetch } from "@/lib/api-client"

// CRM Tanda 3 (entrega B): lo que hizo el agente que conversa, para revisarlo.
export type EstadoTurno = "RESPONDIO" | "PASO_A_PERSONA" | "DESCARTADO" | "ERROR" | "TOPE"
export type Valoracion = "BIEN" | "MAL" | ""

export interface TurnoAgente {
  id: number
  created_at: string
  estado: EstadoTurno
  motivo: string
  contacto: string
  respuesta: string
  herramientas: { herramienta: string; resultado: string }[]
  costo_usd: string
  valoracion: Valoracion
  nota: string
  valorado_por: string
}

export interface CalidadAgente {
  dias: number
  agente_activo: boolean
  turnos: number
  conversaciones_atendidas: number
  por_estado: Record<EstadoTurno, number>
  pasos_a_persona_por_motivo: { motivo: string; descripcion: string; cantidad: number }[]
  herramientas: Record<string, number>
  demos_agendadas: number
  valoraciones: { bien: number; mal: number; sin_valorar: number }
  gasto_periodo_usd: string
  gasto_mes_usd: string
  tope_mensual_usd: string
  llamadas_hoy: number
  max_llamadas_dia: number
  ultimas_malas: { turno_id: number; lead_id: number; lead: string; texto: string; nota: string; por: string; fecha: string }[]
}

export function fetchTurnosAgente(leadId: number): Promise<{ turnos: TurnoAgente[] }> {
  return apiFetch(`/api/sales/leads/${leadId}/turnos-agente/`)
}

export function valorarTurno(leadId: number, turnoId: number, valoracion: Valoracion, nota = ""): Promise<TurnoAgente> {
  return apiFetch(`/api/sales/leads/${leadId}/turnos-agente/${turnoId}/valorar/`, {
    method: "POST",
    body: { valoracion, nota },
  })
}

export function pausarBot(leadId: number): Promise<{ ok: boolean; bot_paused: boolean }> {
  return apiFetch(`/api/sales/leads/${leadId}/pause-bot/`, { method: "POST" })
}

export function fetchCalidadAgente(dias: number): Promise<CalidadAgente> {
  return apiFetch(`/api/sales/agente/calidad/?dias=${dias}`)
}
