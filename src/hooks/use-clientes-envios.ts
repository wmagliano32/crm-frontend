import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { enviarAClientes, fetchClientesParaEscribir, previaClientes } from "@/lib/clientes-envios-api"
import type { PlantillaCliente } from "@/lib/types"

const LISTA = ["clientes-envios"] as const

export function useClientesParaEscribir() {
  return useQuery({ queryKey: LISTA, queryFn: fetchClientesParaEscribir, staleTime: 30_000 })
}

export function usePreviaClientes() {
  return useMutation({
    mutationFn: ({ plantilla, leadIds }: { plantilla: PlantillaCliente; leadIds: number[] }) =>
      previaClientes(plantilla, leadIds),
  })
}

export function useEnviarAClientes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ plantilla, leadIds }: { plantilla: PlantillaCliente; leadIds: number[] }) =>
      enviarAClientes(plantilla, leadIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LISTA })
      queryClient.invalidateQueries({ queryKey: ["ajustes-crm"] })
    },
  })
}
