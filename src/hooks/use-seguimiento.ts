import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { intervaloDeConsulta } from "@/lib/en-vivo"
import {
  descartarSeguimiento,
  enviarLote,
  fetchLote,
  fetchSeguimiento,
  fetchSeguimientoContador,
  posponerSeguimiento,
  quitarDelLote,
} from "@/lib/seguimiento-api"

const LISTA = ["seguimiento"] as const
const CONTADOR = ["seguimiento-contador"] as const

export function useSeguimiento(todos: boolean) {
  return useQuery({
    queryKey: [...LISTA, todos],
    queryFn: () => fetchSeguimiento(todos),
    staleTime: 30_000,
    refetchInterval: () => intervaloDeConsulta() * 5,
  })
}

// El número del menú. Se refresca cada tanto: las filas las abre una revisión periódica, no el canal en vivo.
export function useSeguimientoContador() {
  return useQuery({
    queryKey: CONTADOR,
    queryFn: fetchSeguimientoContador,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  })
}

function useRefrescar() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: LISTA })
    queryClient.invalidateQueries({ queryKey: CONTADOR })
  }
}

export function usePosponerSeguimiento() {
  const refrescar = useRefrescar()
  return useMutation({
    mutationFn: ({ id, dias }: { id: number; dias: 1 | 3 | 7 }) => posponerSeguimiento(id, dias),
    onSuccess: refrescar,
  })
}

export function useDescartarSeguimiento() {
  const refrescar = useRefrescar()
  return useMutation({ mutationFn: (id: number) => descartarSeguimiento(id), onSuccess: refrescar })
}

// CRM Tanda 7: el lote de hoy (solo admin; "habilitado" evita pedirlo a quien no puede).
const LOTE = ["seguimiento-lote"] as const

export function useLote(habilitado: boolean) {
  return useQuery({
    queryKey: LOTE,
    queryFn: fetchLote,
    enabled: habilitado,
    staleTime: 30_000,
    refetchInterval: () => intervaloDeConsulta() * 5,
  })
}

export function useEnviarLote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: enviarLote,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: LOTE })
      queryClient.invalidateQueries({ queryKey: LISTA })
      queryClient.invalidateQueries({ queryKey: ["ajustes-crm"] })
    },
  })
}

export function useQuitarDelLote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => quitarDelLote(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LOTE }),
  })
}
