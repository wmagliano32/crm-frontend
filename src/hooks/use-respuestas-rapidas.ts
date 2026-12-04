import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  borrarRespuestaRapida,
  crearRespuestaRapida,
  editarRespuestaRapida,
  fetchRespuestasRapidas,
} from "@/lib/respuestas-rapidas-api"

const CLAVE = ["respuestas-rapidas"] as const

export function useRespuestasRapidas() {
  return useQuery({ queryKey: CLAVE, queryFn: fetchRespuestasRapidas, staleTime: 60_000 })
}

export function useGuardarRespuestaRapida() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, atajo, texto }: { id: number | null; atajo: string; texto: string }) =>
      id === null ? crearRespuestaRapida({ atajo, texto }) : editarRespuestaRapida(id, { atajo, texto }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  })
}

export function useBorrarRespuestaRapida() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarRespuestaRapida(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLAVE }),
  })
}
