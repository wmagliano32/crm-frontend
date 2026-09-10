import { AlarmClock, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"
import { CreateProgramadoDialog } from "@/components/leads/create-programado-dialog"
import { ProgramadoRow } from "@/components/leads/programado-row"
import { Button } from "@/components/ui/button"
import { useProgramados } from "@/hooks/use-programados"
import type { Lead } from "@/lib/types"

// Fase 3.8, diseño aprobado: al lado de las notas internas y no en la
// ficha. La ficha es para datos del CONTACTO (email, empresa, score); esto
// son acciones pendientes sobre el lead, el mismo carácter que las notas.
//
// Se muestran PENDIENTE y FALLIDO nada más: los enviados y cancelados son
// historial y llenarían la franja de ruido arriba del hilo. Un mensaje
// enviado ya se ve en el hilo mismo, que es donde corresponde.
export function LeadProgramadosPanel({ lead }: { lead: Lead }) {
  const { data, isLoading } = useProgramados({
    // scope "equipo" acá y no el default: dentro del hilo la pregunta es
    // "¿qué hay programado para ESTE lead?", no "¿qué tengo yo?". Un
    // recordatorio que dejó un compañero sobre este contacto tiene que
    // verse, o dos personas programan lo mismo.
    scope: "equipo",
    lead: lead.id,
    estados: ["PENDIENTE", "FALLIDO"],
  })
  const [expanded, setExpanded] = useState<boolean | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  if (isLoading || !data) return null

  const rows = data.results
  const hasRows = rows.length > 0
  const isExpanded = expanded ?? hasRows
  // Un FALLIDO pide acción humana ahora: la franja no puede quedar
  // colapsada escondiéndolo.
  const hayFallidos = rows.some((row) => row.estado === "FALLIDO")

  if (!hasRows && !isExpanded) {
    return (
      <>
        <div className="shrink-0 border-b border-border px-3 py-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground"
            onClick={() => setDialogOpen(true)}
          >
            <AlarmClock className="h-3.5 w-3.5" />
            Programar recordatorio o mensaje
          </Button>
        </div>
        <CreateProgramadoDialog lead={lead} open={dialogOpen} onOpenChange={setDialogOpen} />
      </>
    )
  }

  return (
    <>
      <div className="shrink-0 border-b border-border bg-muted/40">
        <button
          type="button"
          onClick={() => setExpanded(!isExpanded)}
          className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left"
        >
          <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <AlarmClock className="h-3.5 w-3.5" />
            Programados{hasRows ? ` (${rows.length})` : ""}
            {hayFallidos && (
              <span className="text-xs font-normal text-rose-600 dark:text-rose-500">· hay uno que no salió</span>
            )}
          </span>
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </button>

        {isExpanded && (
          <div className="flex flex-col gap-2 px-3 pb-3">
            {rows.map((programado) => (
              <ProgramadoRow key={programado.id} programado={programado} />
            ))}
            <Button size="sm" variant="outline" className="self-end" onClick={() => setDialogOpen(true)}>
              Programar otro
            </Button>
          </div>
        )}
      </div>
      <CreateProgramadoDialog lead={lead} open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  )
}
