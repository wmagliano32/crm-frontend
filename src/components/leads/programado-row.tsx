import { AlarmClock, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCancelProgramado } from "@/hooks/use-programados"
import {
  estadoProgramadoClass,
  estadoProgramadoLabel,
  formatProgramadoDateTime,
} from "@/lib/programado-format"
import type { LeadProgramado } from "@/lib/types"
import { cn } from "@/lib/utils"

interface ProgramadoRowProps {
  programado: LeadProgramado
  // La vista de Recordatorios lista filas de leads distintos y necesita
  // decir de quién es cada una; el panel del hilo ya está adentro del lead.
  showLead?: boolean
  onOpenLead?: (leadId: number) => void
}

// Fase 3.8: compartida por el panel del hilo y por la vista de
// Recordatorios — son la misma fila con distinto contexto alrededor, no
// dos componentes parecidos.
export function ProgramadoRow({ programado, showLead = false, onOpenLead }: ProgramadoRowProps) {
  const cancelMutation = useCancelProgramado()
  const esMensaje = programado.tipo === "MENSAJE"
  const Icono = esMensaje ? Send : AlarmClock

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-card px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icono className="h-3.5 w-3.5 shrink-0" />
            {formatProgramadoDateTime(programado.scheduled_at)}
            <span className={cn("font-medium", estadoProgramadoClass(programado))}>
              · {programado.vencido ? "Vencido" : estadoProgramadoLabel(programado.estado)}
            </span>
          </span>
          {showLead && (
            <button
              type="button"
              onClick={() => onOpenLead?.(programado.lead)}
              className="self-start truncate text-sm font-medium hover:underline"
            >
              {programado.lead_es_cliente && (
                <span className="text-muted-foreground">Cliente · </span>
              )}
              {programado.lead_nombre}
            </button>
          )}
        </div>
        {programado.estado === "PENDIENTE" && (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0"
            disabled={cancelMutation.isPending}
            onClick={() => cancelMutation.mutate(programado.id)}
          >
            Cancelar
          </Button>
        )}
      </div>

      <p className="whitespace-pre-wrap text-sm text-foreground">{programado.texto}</p>

      {/* El motivo, no solo "falló": "Ventana de 24h cerrada" le dice al
          operador que el texto sigue sirviendo y hay que mandarlo cuando
          el contacto escriba; "Venció sin procesarse" le dice otra cosa. */}
      {programado.estado === "FALLIDO" && programado.error && (
        <p className="text-xs text-rose-600 dark:text-rose-500">
          {programado.error}. El texto no se envió — está acá para que lo resuelvas a mano.
        </p>
      )}

      <p className="text-[11px] text-muted-foreground">
        {esMensaje ? "Mensaje al contacto" : "Recordatorio interno"}
        {" · avisa a "}
        {programado.destinatario_nombre || "—"}
        {programado.destinatario !== programado.created_by &&
          ` · lo creó ${programado.created_by_nombre || "—"}`}
      </p>

      {cancelMutation.isError && (
        <p className="text-xs text-destructive">
          No se pudo cancelar — puede que ya se haya procesado. Se actualizó el estado.
        </p>
      )}
    </div>
  )
}
