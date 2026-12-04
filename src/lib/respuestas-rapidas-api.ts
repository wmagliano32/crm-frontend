import { apiFetch } from "@/lib/api-client"
import type { RespuestaRapida } from "@/lib/types"

// CRM Tanda 1b: respuestas rápidas compartidas por el equipo (decisión T1-3).
const BASE = "/api/sales/respuestas-rapidas/"

export function fetchRespuestasRapidas(): Promise<RespuestaRapida[]> {
  return apiFetch<RespuestaRapida[]>(BASE)
}

export function crearRespuestaRapida(datos: { atajo: string; texto: string }): Promise<RespuestaRapida> {
  return apiFetch<RespuestaRapida>(BASE, { method: "POST", body: datos })
}

export function editarRespuestaRapida(id: number, datos: { atajo: string; texto: string }): Promise<RespuestaRapida> {
  return apiFetch<RespuestaRapida>(`${BASE}${id}/`, { method: "PATCH", body: datos })
}

export function borrarRespuestaRapida(id: number): Promise<void> {
  return apiFetch<void>(`${BASE}${id}/`, { method: "DELETE" })
}
