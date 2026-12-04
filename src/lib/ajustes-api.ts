import { apiFetch } from "@/lib/api-client"
import type { AjustesCrm, ReglaOrigen } from "@/lib/types"

// CRM Tanda 2: ajustes del CRM y reglas de origen. Solo admin del CRM (403 para el resto).
export function fetchAjustes(): Promise<AjustesCrm> {
  return apiFetch<AjustesCrm>("/api/sales/ajustes/")
}

export function guardarAjustes(cambios: Partial<Omit<AjustesCrm, "updated_at">>): Promise<AjustesCrm> {
  return apiFetch<AjustesCrm>("/api/sales/ajustes/", { method: "PATCH", body: cambios })
}

const REGLAS = "/api/sales/reglas-origen/"

export function fetchReglasOrigen(): Promise<ReglaOrigen[]> {
  return apiFetch<ReglaOrigen[]>(REGLAS)
}

export function crearReglaOrigen(regla: Omit<ReglaOrigen, "id">): Promise<ReglaOrigen> {
  return apiFetch<ReglaOrigen>(REGLAS, { method: "POST", body: regla })
}

export function editarReglaOrigen(id: number, cambios: Partial<Omit<ReglaOrigen, "id">>): Promise<ReglaOrigen> {
  return apiFetch<ReglaOrigen>(`${REGLAS}${id}/`, { method: "PATCH", body: cambios })
}

export function borrarReglaOrigen(id: number): Promise<void> {
  return apiFetch<void>(`${REGLAS}${id}/`, { method: "DELETE" })
}
