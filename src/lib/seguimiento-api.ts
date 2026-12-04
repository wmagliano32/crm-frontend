import { apiFetch } from "@/lib/api-client"
import type { Seguimiento } from "@/lib/types"

// CRM Tanda 5: prospectos para retomar. Esta lista no manda nada: "Abrir" lleva al hilo.
export function fetchSeguimiento(todos: boolean): Promise<Seguimiento[]> {
  return apiFetch<Seguimiento[]>(`/api/sales/seguimiento/${todos ? "?todos=1" : ""}`)
}

export function fetchSeguimientoContador(): Promise<{ pendientes: number }> {
  return apiFetch<{ pendientes: number }>("/api/sales/seguimiento/contador/")
}

export function posponerSeguimiento(id: number, dias: 1 | 3 | 7): Promise<Seguimiento> {
  return apiFetch<Seguimiento>(`/api/sales/seguimiento/${id}/posponer/`, { method: "POST", body: { dias } })
}

export function descartarSeguimiento(id: number): Promise<Seguimiento> {
  return apiFetch<Seguimiento>(`/api/sales/seguimiento/${id}/descartar/`, { method: "POST", body: {} })
}
