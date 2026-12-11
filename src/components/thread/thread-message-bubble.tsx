import { Bot, Check, CheckCheck, Clock3, Loader2, TriangleAlert } from "lucide-react"
import { useMemo } from "react"
import { ThreadAttachmentPreview } from "@/components/thread/thread-attachment-preview"
import { ExtrasDelMensaje, MensajeCitado } from "@/components/thread/thread-message-extras"
import { Button } from "@/components/ui/button"
import { useRetryMessage } from "@/hooks/use-retry-message"
import { deliveryStatusLabel, formatMessageTime, isHumanOutbound } from "@/lib/thread-format"
import type { DeliveryStatus } from "@/lib/types"
import type { ThreadMessage } from "@/lib/types"
import { cn } from "@/lib/utils"

// CRM Tanda 1a: tildes como WhatsApp en CADA mensaje saliente (antes, un texto
// chico solo en el último de cada minuto). El fallido no lleva tilde: tiene su
// renglón rojo con el motivo y "Reintentar".
function Tildes({ status, sobreColor }: { status: DeliveryStatus; sobreColor: boolean }) {
  const base = cn("inline h-3.5 w-3.5 shrink-0", sobreColor ? "text-primary-foreground/70" : "text-muted-foreground")
  const titulo = status ? deliveryStatusLabel(status) : ""
  if (status === "queued") return <Clock3 className={cn(base, "h-3 w-3")} aria-label={titulo} />
  if (status === "sent") return <Check className={base} aria-label={titulo} />
  if (status === "delivered") return <CheckCheck className={base} aria-label={titulo} />
  if (status === "read") return <CheckCheck className={cn(base, "text-sky-400")} aria-label={titulo} />
  return null
}

function minuteKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`
}

// Tanda de mensajes consecutivos del MISMO emisor (ver buildThreadItems en
// lead-thread-panel.tsx: el corte por conversación/día ya deja cada run
// homogéneo). Acá se subagrupan además por minuto: varios mensajes
// seguidos dentro del mismo minuto comparten una sola hora al final,
// en vez de repetirla bajo cada globo (Fase 2.2, ajuste tras ver datos
// reales — antes cada mensaje reservaba su propia línea de hora).
export function ThreadMessageRun({ leadId, messages }: { leadId: number; messages: ThreadMessage[] }) {
  const first = messages[0]
  const isOut = first.direction === "OUT"
  const isBot = isOut && !isHumanOutbound(first)
  const retry = useRetryMessage(leadId)

  const subgroups = useMemo(() => {
    const groups: ThreadMessage[][] = []
    for (const msg of messages) {
      const last = groups[groups.length - 1]
      // CRM Tanda 0: además del minuto, corta cuando cambia el empleado: dos
      // personas que escriben en el mismo minuto no comparten firma.
      if (
        last &&
        minuteKey(last[0].created_at) === minuteKey(msg.created_at) &&
        (last[0].sent_by_name ?? "") === (msg.sent_by_name ?? "")
      ) {
        last.push(msg)
      } else {
        groups.push([msg])
      }
    }
    return groups
  }, [messages])

  return (
    <div className={cn("flex", isOut ? "justify-end" : "justify-start", first.conversacion_eliminada && "opacity-50")}>
      <div className={cn("flex min-w-0 max-w-[min(65%,600px)] flex-col gap-0.5", isOut ? "items-end" : "items-start")}>
        {subgroups.map((group, groupIndex) => {
          const last = group[group.length - 1]
          return (
            <div key={group[0].id} className="flex flex-col gap-0.5">
              {group.map((message) => (
                <div
                  key={message.id}
                  id={`msg-${message.id}`}
                  className={cn("flex scroll-mt-16 flex-col gap-0.5", isOut ? "items-end" : "items-start")}
                >
                <div
                  className={cn(
                    // wrap-anywhere (overflow-wrap:anywhere), no solo
                    // break-words (overflow-wrap:break-word): break-word
                    // no reduce el min-content en contextos flex, así que
                    // una URL sin espacios sigue empujando el ancho del
                    // globo/contenedor aunque visualmente "wrapee" (Bug 2).
                    "aparecer rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap shadow-xs wrap-anywhere",
                    !isOut && "rounded-bl-sm bg-card text-foreground ring-1 ring-foreground/8",
                    isOut && isBot && "rounded-br-sm bg-accent text-accent-foreground ring-1 ring-primary/10",
                    isOut && !isBot && "btn-brand rounded-br-sm text-primary-foreground"
                  )}
                >
                  <MensajeCitado message={message} sobreColor={isOut && !isBot} />
                  {message.text}
                  {isOut && message.delivery_status && message.delivery_status !== "failed" && (
                    <span className="float-right ml-2 mt-1 translate-y-0.5" title={deliveryStatusLabel(message.delivery_status)}>
                      <Tildes status={message.delivery_status} sobreColor={!isBot} />
                    </span>
                  )}
                  {message.attachments.length > 0 && (
                    <div className={cn("flex min-w-0 flex-col gap-1.5", message.text && "mt-1.5")}>
                      {message.attachments.map((attachment) => (
                        <ThreadAttachmentPreview key={attachment.id} attachment={attachment} />
                      ))}
                    </div>
                  )}
                  <ExtrasDelMensaje message={message} />
                </div>
                {/* CRM Tanda 0: el fallido se muestra en CADA mensaje (no solo
                    en el último del minuto), con el motivo y el reintento del
                    mismo mensaje. Solo los que mandó una persona: es lo que
                    acepta el backend. */}
                {isOut && !isBot && message.delivery_status === "failed" && (
                  <div className="flex items-center gap-1.5 px-1 text-[10px] text-destructive">
                    <TriangleAlert className="h-3 w-3 shrink-0" />
                    <span>{message.motivo_fallo || "No se pudo enviar."}</span>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="h-4 px-1 text-[10px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={retry.isPending}
                      onClick={() => retry.mutate(message.id)}
                    >
                      {retry.isPending && retry.variables === message.id ? (
                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                      ) : (
                        "Reintentar"
                      )}
                    </Button>
                  </div>
                )}
                </div>
              ))}
              <span className="flex items-center gap-1 px-1 text-[10px] text-muted-foreground">
                {groupIndex === 0 && isBot && (
                  <span className="flex items-center gap-0.5 font-medium">
                    <Bot className="h-3 w-3" />
                    {last.payload?.source === "agente" ? "Agente ·" : last.payload?.source === "seguimiento_auto" ? "Seguimiento ·" : last.payload?.source === "envio_cliente" ? "Envío a clientes ·" : "Bot ·"}
                  </span>
                )}
                {isOut && !isBot && last.sent_by_name && <span className="font-medium">{last.sent_by_name} ·</span>}
                {formatMessageTime(last.created_at)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
