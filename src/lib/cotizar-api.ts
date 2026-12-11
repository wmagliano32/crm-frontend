import { apiFetch } from "@/lib/api-client"
import type { CotizacionLead } from "@/lib/types"

// CRM Tanda 8b: el servidor calcula UF x precio fijo. No manda ningún mensaje: devuelve el texto para pegarlo en el hilo.
export function cotizarLead(leadId: number, unidades: number[], guardarUf: boolean): Promise<CotizacionLead> {
  return apiFetch<CotizacionLead>(`/api/sales/leads/${leadId}/cotizar/`, {
    method: "POST",
    body: { unidades, guardar_uf: guardarUf },
  })
}
