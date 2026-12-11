import { useMutation, useQueryClient } from "@tanstack/react-query"
import { cotizarLead } from "@/lib/cotizar-api"

export function useCotizar(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ unidades, guardarUf }: { unidades: number[]; guardarUf: boolean }) =>
      cotizarLead(leadId, unidades, guardarUf),
    onSuccess: (resultado) => {
      if (resultado.uf_guardadas) {
        queryClient.invalidateQueries({ queryKey: ["lead", leadId] })
        queryClient.invalidateQueries({ queryKey: ["leads"] })
      }
    },
  })
}
