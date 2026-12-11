import { apiFetch } from "@/lib/api-client"
import type { ListaClientes, PlantillaCliente, PreviaClientes, ResultadoEnvioClientes } from "@/lib/types"

// CRM Tanda 8a (solo admin): mensajes a clientes por plantilla de Meta. Se elige, se ve la vista previa y se aprueba.
export function fetchClientesParaEscribir(): Promise<ListaClientes> {
  return apiFetch<ListaClientes>("/api/sales/clientes-envios/")
}

export function previaClientes(plantilla: PlantillaCliente, leadIds: number[]): Promise<PreviaClientes> {
  return apiFetch<PreviaClientes>("/api/sales/clientes-envios/previa/", {
    method: "POST",
    body: { plantilla, lead_ids: leadIds },
  })
}

export function enviarAClientes(plantilla: PlantillaCliente, leadIds: number[]): Promise<ResultadoEnvioClientes> {
  return apiFetch<ResultadoEnvioClientes>("/api/sales/clientes-envios/enviar/", {
    method: "POST",
    body: { plantilla, lead_ids: leadIds },
  })
}
