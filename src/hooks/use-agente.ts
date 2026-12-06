import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { fetchCalidadAgente, fetchTurnosAgente, pausarBot, valorarTurno, type Valoracion } from "@/lib/agente-api"
import { intervaloDeConsulta } from "@/lib/en-vivo"

const clave = (leadId: number) => ["turnos-agente", leadId] as const

// Los turnos del agente en este lead. Se actualizan solos con el aviso en vivo.
export function useTurnosAgente(leadId: number) {
  return useQuery({
    queryKey: clave(leadId),
    queryFn: () => fetchTurnosAgente(leadId),
    staleTime: 15_000,
    refetchInterval: () => intervaloDeConsulta() * 2,
  })
}

export function useValorarTurno(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { turnoId: number; valoracion: Valoracion; nota?: string }) =>
      valorarTurno(leadId, v.turnoId, v.valoracion, v.nota ?? ""),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: clave(leadId) })
      queryClient.invalidateQueries({ queryKey: ["calidad-agente"] })
    },
  })
}

// "Pausar el agente en este lead": calla al bot en este hilo. Se vuelve con "Reactivar bot".
export function usePausarBot(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => pausarBot(leadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
  })
}

export function useCalidadAgente(dias: number) {
  return useQuery({ queryKey: ["calidad-agente", dias], queryFn: () => fetchCalidadAgente(dias), staleTime: 60_000 })
}
