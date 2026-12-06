import { apiFetch } from "@/lib/api-client"
import type { LoteDeHoy, Seguimiento } from "@/lib/types"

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

// CRM Tanda 7 (solo admin): el lote de hoy de seguimientos por plantilla.
export function fetchLote(): Promise<LoteDeHoy> {
  return apiFetch<LoteDeHoy>("/api/sales/seguimiento/lote/")
}

export function enviarLote(): Promise<{ estado: string; enviados?: number }> {
  return apiFetch<{ estado: string; enviados?: number }>("/api/sales/seguimiento/lote/enviar/", { method: "POST", body: {} })
}

export function quitarDelLote(id: number): Promise<{ id: number; estado: string }> {
  return apiFetch<{ id: number; estado: string }>(`/api/sales/seguimiento/${id}/lote/quitar/`, { method: "POST", body: {} })
}
