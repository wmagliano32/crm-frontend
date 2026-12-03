import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { retryLeadMessage } from "@/lib/conversations-api"
import type { MessageThreadPage } from "@/lib/types"

// CRM Tanda 0: reintento de un mensaje fallido que ya está en el hilo. El
// backend reenvía EL MISMO mensaje y lo devuelve con su estado nuevo, así
// que se pisa en la caché en su lugar (sin recargar el hilo ni moverlo).
// Si falla el pedido (por ejemplo 409: otro del equipo ya lo reintentó), se
// recarga el hilo para mostrar cómo quedó de verdad.
export function useRetryMessage(leadId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: number) => retryLeadMessage(leadId, messageId),
    onSuccess: (resp) => {
      queryClient.setQueryData<InfiniteData<MessageThreadPage, string | null>>(["lead-thread", leadId], (old) => {
        if (!old) return old
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            results: page.results.map((m) => (m.id === resp.message.id ? { ...m, ...resp.message } : m)),
          })),
        }
      })
      queryClient.invalidateQueries({ queryKey: ["leads"] })
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["lead-thread", leadId] })
    },
  })
}
