import { useMutation, useQueryClient } from "@tanstack/react-query"
import { setLeadStage } from "@/lib/leads-api"
import type { Lead, LeadStage, PaginatedResponse } from "@/lib/types"

// CRM Tanda 6: mover un prospecto de columna en el embudo. Cambia la etapa en
// pantalla al instante (arrastrar y que no pase nada se siente roto) y, si el
// servidor rechaza el cambio, vuelve todo a como estaba.
export function useMoverEtapa() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ leadId, stage }: { leadId: number; stage: LeadStage }) => setLeadStage(leadId, stage),
    onMutate: async ({ leadId, stage }) => {
      await queryClient.cancelQueries({ queryKey: ["leads"] })
      const previas = queryClient.getQueriesData<PaginatedResponse<Lead>>({ queryKey: ["leads"] })
      for (const [clave, datos] of previas) {
        if (!datos?.results) continue
        queryClient.setQueryData<PaginatedResponse<Lead>>(clave, {
          ...datos,
          results: datos.results.map((l) => (l.id === leadId ? { ...l, stage } : l)),
        })
      }
      return { previas }
    },
    onError: (_error, _vars, contexto) => {
      for (const [clave, datos] of contexto?.previas ?? []) queryClient.setQueryData(clave, datos)
    },
    onSettled: (_data, _error, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: ["leads"] })
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
    },
  })
}
