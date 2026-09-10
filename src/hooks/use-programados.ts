import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  cancelProgramado,
  createProgramado,
  fetchProgramados,
  fetchProgramadosSummary,
  type FetchProgramadosParams,
} from "@/lib/programados-api"
import type { CreateProgramadoPayload } from "@/lib/types"

// Fase 3.8. Todo cuelga de ["programados"] para que una sola invalidación
// alcance: crear desde el hilo tiene que actualizar la vista de
// Recordatorios y el badge del nav, que son queries distintas.
function useInvalidateProgramados() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ["programados"] })
}

export function useProgramados(params: FetchProgramadosParams = {}) {
  return useQuery({
    // params entero en la key: scope/lead/estados producen listas
    // distintas y no pueden compartir caché.
    queryKey: ["programados", "list", params],
    queryFn: () => fetchProgramados(params),
    staleTime: 30_000,
  })
}

// El badge del nav. Mismo polling que las listas de la bandeja, y con
// refetchIntervalInBackground por la misma razón que la 2.11: el default
// de TanStack Query (false) pausa el polling justo cuando la pestaña está
// en segundo plano, que es cuando un recordatorio que vence más
// necesita notarse al volver.
//
// El push (Fase 2.9) es el aviso en el momento; esto es lo que hace que el
// badge esté bien cuando el usuario vuelve a la pestaña, tenga o no
// permitidas las notificaciones.
export function useProgramadosSummary() {
  return useQuery({
    queryKey: ["programados", "summary"],
    queryFn: fetchProgramadosSummary,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  })
}

export function useCreateProgramado() {
  const invalidate = useInvalidateProgramados()
  return useMutation({
    mutationFn: (payload: CreateProgramadoPayload) => createProgramado(payload),
    onSuccess: invalidate,
  })
}

// El 409 (ya no estaba pendiente) también invalida: el estado que muestra
// la UI quedó viejo y hay que traer el real, no dejar la fila diciendo
// "Pendiente" cuando el barrido ya la mandó.
export function useCancelProgramado() {
  const invalidate = useInvalidateProgramados()
  return useMutation({
    mutationFn: (id: number) => cancelProgramado(id),
    onSuccess: invalidate,
    onError: invalidate,
  })
}
