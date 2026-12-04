import { useMutation, useQueryClient } from "@tanstack/react-query"
import { assignLead, unassignLead } from "@/lib/conversations-api"
import {
  fijarLead,
  addLeadEtiqueta,
  archiveLead,
  convertLeadToClient,
  createLead,
  deleteLead,
  handoffLead,
  markLeadLost,
  markLeadRead,
  markLeadResolved,
  reactivateBot,
  removeLeadEtiqueta,
  reopenLead,
  revertLeadToProspect,
  setLeadStage,
  unarchiveLead,
  updateLead,
} from "@/lib/leads-api"
import type { CreateLeadPayload, EtiquetaSeguimiento, LeadStage, LeadUpdatePayload, MotivoPerdida } from "@/lib/types"

// Asignación/etiquetas/stage se ven tanto en la cabecera del hilo como en
// la lista de la bandeja (avatar de asignado, pills de etiquetas) —
// invalidar las dos.
function useInvalidateLead(leadId: number) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
    queryClient.invalidateQueries({ queryKey: ["leads"] })
  }
}

// userId null → desasignar. Nunca se usa el default de "sin user_id =
// asignarme a mí" que tiene el backend: la cabecera siempre manda un id
// explícito (el que se eligió en el selector, "Sin asignar" incluido).
//
// SIEMPRE por lead (Fase 2.6), nunca por conversación — ya no hace falta
// un conversationId ni chequear si existe: el endpoint por lead resuelve
// o crea la conversación OPEN solo. Antes esto quedaba inutilizable para
// un lead que nunca escribió (current_conversation_id null, ej. un
// cliente recién importado) — un solo camino, sin esa rama.
export function useAssignConversation(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (userId: number | null) => (userId === null ? unassignLead(leadId) : assignLead(leadId, userId)),
    onSuccess: invalidate,
  })
}

export function useLeadEtiquetaMutation(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (params: { etiqueta: EtiquetaSeguimiento; action: "add" | "remove" }) =>
      params.action === "add"
        ? addLeadEtiqueta(leadId, params.etiqueta)
        : removeLeadEtiqueta(leadId, params.etiqueta),
    onSuccess: invalidate,
  })
}

export function useHandoffLead(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => handoffLead(leadId),
    onSuccess: invalidate,
  })
}

export function useSetLeadStage(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (stage: LeadStage) => setLeadStage(leadId, stage),
    onSuccess: invalidate,
  })
}

// El PATCH devuelve la lectura completa (LeadSerializer) — se escribe
// directo en la caché de ["lead", leadId] en vez de solo invalidar, así
// el campo recién editado no "parpadea" esperando un refetch.
export function useUpdateLead(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (patch: LeadUpdatePayload) => updateLead(leadId, patch),
    onSuccess: (updatedLead) => {
      queryClient.setQueryData(["lead", leadId], updatedLead)
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
  })
}

// Fase 2.8: archivar mueve al lead de Pendientes/Todos a Archivados (y
// viceversa al desarchivar) — invalidar TODOS los scopes de la lista,
// no solo el actual, para que el contador de la tab de al lado también
// quede correcto sin esperar un refetch manual.
// CRM Tanda 1b: fijar arriba / desfijar (cada uno los suyos).
export function useFijarLead(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (fijar: boolean) => fijarLead(leadId, fijar),
    onSuccess: invalidate,
  })
}

export function useArchiveLead(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (archived: boolean) => (archived ? archiveLead(leadId) : unarchiveLead(leadId)),
    onSuccess: invalidate,
  })
}

export function useMarkLeadLost(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (params: { motivo: MotivoPerdida; motivoDetalle?: string }) =>
      markLeadLost(leadId, params.motivo, params.motivoDetalle),
    onSuccess: invalidate,
  })
}

export function useReopenLead(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => reopenLead(leadId),
    onSuccess: invalidate,
  })
}

// Sin invalidación de ["lead", leadId]: el lead eliminado deja de
// existir para este usuario (404 en cualquier GET posterior) — solo
// hace falta que la lista deje de mostrarlo.
export function useDeleteLead(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => deleteLead(leadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
  })
}

// Fase 2.11: se llama al abrir el hilo, inmediato y sin condición (Paso
// 0 aprobado — un retardo para evitar un click accidental introduciría
// una carrera peor: si el usuario navega a otro lead antes de que venza
// el retardo, ¿qué se marca leído? El costo de marcar de más es bajo, el
// punto azul de "esperando respuesta" sigue señalando igual que hay que
// contestar). Invalida ["leads"] para que el contador de no leídos de
// los tabs y el título de la pestaña se actualicen sin esperar al
// próximo polling.
export function useMarkLeadRead(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => markLeadRead(leadId),
    onSuccess: invalidate,
    // Sin retry (default de las mutations), un solo hiccup de red en el
    // momento de abrir el hilo deja el lead "no leído" para siempre, sin
    // ningún otro mecanismo que lo vuelva a intentar (Bug 1, reportado en
    // producción).
    retry: 2,
  })
}

// Urgente, Paso 0 aprobado: única acción que limpia bot_paused_at — el
// botón "Reactivar bot" de la cabecera del hilo.
export function useReactivateBot(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => reactivateBot(leadId),
    onSuccess: invalidate,
  })
}

// Fase 3.1, diseño aprobado: "Marcar como resuelta" -- botón compartido
// por LeadActionsMenu (fila de la lista y cabecera del hilo), mismo
// criterio que mark-read (cualquier CRM activo, sin condición). El punto
// azul de "esperando respuesta" desaparece hasta que llegue un mensaje
// entrante nuevo (backend, no acá).
export function useMarkLeadResolved(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => markLeadResolved(leadId),
    onSuccess: invalidate,
  })
}

// Fase 3.6: convertir/revertir cambian es_cliente, que además decide en qué
// segmento de la bandeja aparece el lead (el filtro es 100% frontend, ver
// bandeja-page) — por eso invalidan la lista además del lead.
export function useConvertLeadToClient(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: (usuarioId: number | null) => convertLeadToClient(leadId, usuarioId),
    onSuccess: invalidate,
  })
}

export function useRevertLeadToProspect(leadId: number) {
  const invalidate = useInvalidateLead(leadId)
  return useMutation({
    mutationFn: () => revertLeadToProspect(leadId),
    onSuccess: invalidate,
  })
}

// Fase 3.7: alta manual. No usa useInvalidateLead porque el lead todavía
// no existe cuando se arma el hook — la respuesta ES la lectura completa
// (LeadSerializer), así que se siembra la caché de ["lead", id] con ella y
// la pantalla del hilo abre con los datos puestos, sin un GET de más.
// ["leads"] se invalida entero: el lead nuevo puede caer en cualquiera de
// los scopes/segmentos según es_cliente.
export function useCreateLead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateLeadPayload) => createLead(payload),
    onSuccess: (lead) => {
      queryClient.setQueryData(["lead", lead.id], lead)
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
  })
}
