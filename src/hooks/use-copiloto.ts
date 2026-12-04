import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  aceptarDato,
  aceptarEtiqueta,
  accionBorrador,
  actualizarSugerencia,
  aprobarFicha,
  crearFicha,
  editarFicha,
  fetchCalidadCopiloto,
  fetchFicha,
  fetchFichas,
  fetchSugerencia,
} from "@/lib/copiloto-api"
import { intervaloDeConsulta } from "@/lib/en-vivo"
import type { SugerenciaCopiloto, SugerenciaDelLead } from "@/lib/types"

const clave = (leadId: number) => ["sugerencia", leadId] as const

// La sugerencia vigente del lead. Si el copiloto está apagado, el servidor lo
// dice y el panel no se muestra. Se actualiza sola con el aviso en vivo.
export function useSugerencia(leadId: number) {
  return useQuery({
    queryKey: clave(leadId),
    queryFn: () => fetchSugerencia(leadId),
    staleTime: 15_000,
    refetchInterval: () => intervaloDeConsulta() * 2,
  })
}

// Pone la sugerencia que devolvió el servidor en la caché, conservando el resto.
function useGuardarEnCache(leadId: number) {
  const queryClient = useQueryClient()
  return (sugerencia: SugerenciaCopiloto) =>
    queryClient.setQueryData<SugerenciaDelLead>(clave(leadId), (previo) =>
      previo ? { ...previo, sugerencia } : { copiloto_activo: true, sugerencia }
    )
}

export function useActualizarSugerencia(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => actualizarSugerencia(leadId),
    onSuccess: (datos) => queryClient.setQueryData(clave(leadId), datos),
  })
}

export function useAccionBorrador(leadId: number) {
  const guardar = useGuardarEnCache(leadId)
  return useMutation({
    mutationFn: ({ id, accion }: { id: number; accion: "CARGADO" | "DESCARTADO" }) => accionBorrador(id, accion),
    onSuccess: guardar,
  })
}

export function useAceptarDato(leadId: number) {
  const queryClient = useQueryClient()
  const guardar = useGuardarEnCache(leadId)
  return useMutation({
    mutationFn: ({ id, campo }: { id: number; campo: string }) => aceptarDato(id, campo),
    onSuccess: (sugerencia) => {
      guardar(sugerencia)
      // El dato pasó a la ficha del lead.
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
    // 409: ya tenía un dato cargado. Se vuelve a pedir para que se vea.
    onError: () => queryClient.invalidateQueries({ queryKey: ["lead", leadId] }),
  })
}

export function useAceptarEtiqueta(leadId: number) {
  const queryClient = useQueryClient()
  const guardar = useGuardarEnCache(leadId)
  return useMutation({
    mutationFn: ({ id, etiqueta }: { id: number; etiqueta: string }) => aceptarEtiqueta(id, etiqueta),
    onSuccess: (sugerencia) => {
      guardar(sugerencia)
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
  })
}

// Ajustes (admin)
const FICHAS = ["fichas-comerciales"] as const

export function useFichas() {
  return useQuery({ queryKey: FICHAS, queryFn: fetchFichas, staleTime: 15_000 })
}

export function useFicha(id: number | null) {
  return useQuery({
    queryKey: ["ficha-comercial", id],
    queryFn: () => fetchFicha(id as number),
    enabled: id !== null,
  })
}

export function useGuardarFicha() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...datos }: { id: number | null; contenido: string; notas: string }) =>
      id === null ? crearFicha(datos) : editarFicha(id, datos),
    onSuccess: (ficha) => {
      queryClient.setQueryData(["ficha-comercial", ficha.id], ficha)
      queryClient.invalidateQueries({ queryKey: FICHAS })
    },
  })
}

export function useAprobarFicha() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => aprobarFicha(id),
    onSuccess: (ficha) => {
      queryClient.setQueryData(["ficha-comercial", ficha.id], ficha)
      queryClient.invalidateQueries({ queryKey: FICHAS })
      queryClient.invalidateQueries({ queryKey: ["ajustes-crm"] })
    },
  })
}

export function useCalidadCopiloto() {
  return useQuery({ queryKey: ["calidad-copiloto"], queryFn: fetchCalidadCopiloto, staleTime: 30_000 })
}
