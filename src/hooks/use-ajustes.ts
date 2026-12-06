import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  borrarReglaOrigen,
  crearReglaOrigen,
  editarReglaOrigen,
  fetchAjustes,
  fetchReglasOrigen,
  guardarAjustes,
} from "@/lib/ajustes-api"
import type { AjustesCrm, ReglaOrigen } from "@/lib/types"

const AJUSTES = ["ajustes-crm"] as const
const REGLAS = ["reglas-origen"] as const

export function useAjustes() {
  return useQuery({ queryKey: AJUSTES, queryFn: fetchAjustes, staleTime: 30_000 })
}

export function useGuardarAjustes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cambios: Partial<Omit<AjustesCrm, "updated_at">>) => guardarAjustes(cambios),
    onSuccess: (guardados) => {
      queryClient.setQueryData(AJUSTES, guardados)
      // El Tablero muestra si el agente está encendido: que no quede viejo.
      queryClient.invalidateQueries({ queryKey: ["calidad-agente"] })
    },
  })
}

export function useReglasOrigen() {
  return useQuery({ queryKey: REGLAS, queryFn: fetchReglasOrigen, staleTime: 30_000 })
}

export function useGuardarReglaOrigen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...regla }: { id: number | null } & Omit<ReglaOrigen, "id">) =>
      id === null ? crearReglaOrigen(regla) : editarReglaOrigen(id, regla),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REGLAS }),
  })
}

export function useBorrarReglaOrigen() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarReglaOrigen(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REGLAS }),
  })
}
