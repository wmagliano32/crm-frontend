import { apiFetch } from "@/lib/api-client"
import type { CalidadCopiloto, FichaComercial, FichaComercialResumen, SugerenciaCopiloto, SugerenciaDelLead } from "@/lib/types"

// CRM Tanda 4: copiloto del vendedor. Sugiere, nunca manda: cada acción de acá
// queda registrada para medir qué tan buenos son los borradores.
export function fetchSugerencia(leadId: number): Promise<SugerenciaDelLead> {
  return apiFetch<SugerenciaDelLead>(`/api/sales/leads/${leadId}/sugerencia/`)
}

// Recalcula ahora (tarda unos segundos: llama al modelo).
export function actualizarSugerencia(leadId: number): Promise<SugerenciaDelLead> {
  return apiFetch<SugerenciaDelLead>(`/api/sales/leads/${leadId}/sugerencia/actualizar/`, { method: "POST", body: {} })
}

export function accionBorrador(id: number, accion: "CARGADO" | "DESCARTADO"): Promise<SugerenciaCopiloto> {
  return apiFetch<SugerenciaCopiloto>(`/api/sales/sugerencias/${id}/accion/`, { method: "POST", body: { accion } })
}

export function aceptarDato(id: number, campo: string): Promise<SugerenciaCopiloto> {
  return apiFetch<SugerenciaCopiloto>(`/api/sales/sugerencias/${id}/aceptar-dato/`, { method: "POST", body: { campo } })
}

export function aceptarEtiqueta(id: number, etiqueta: string): Promise<SugerenciaCopiloto> {
  return apiFetch<SugerenciaCopiloto>(`/api/sales/sugerencias/${id}/aceptar-etiqueta/`, {
    method: "POST",
    body: { etiqueta },
  })
}

// Solo admin.
export function fetchFichas(): Promise<FichaComercialResumen[]> {
  return apiFetch<FichaComercialResumen[]>("/api/sales/ficha-comercial/")
}

export function fetchFicha(id: number): Promise<FichaComercial> {
  return apiFetch<FichaComercial>(`/api/sales/ficha-comercial/${id}/`)
}

export function crearFicha(datos: { contenido: string; notas: string }): Promise<FichaComercial> {
  return apiFetch<FichaComercial>("/api/sales/ficha-comercial/", { method: "POST", body: datos })
}

export function editarFicha(id: number, datos: { contenido: string; notas: string }): Promise<FichaComercial> {
  return apiFetch<FichaComercial>(`/api/sales/ficha-comercial/${id}/`, { method: "PATCH", body: datos })
}

export function aprobarFicha(id: number): Promise<FichaComercial> {
  return apiFetch<FichaComercial>(`/api/sales/ficha-comercial/${id}/aprobar/`, { method: "POST", body: {} })
}

export function fetchCalidadCopiloto(): Promise<CalidadCopiloto> {
  return apiFetch<CalidadCopiloto>("/api/sales/copiloto/calidad/")
}
