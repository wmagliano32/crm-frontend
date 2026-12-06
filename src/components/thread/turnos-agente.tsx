import { Bot, ChevronDown, ChevronUp, Loader2, ThumbsDown, ThumbsUp } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useTurnosAgente, useValorarTurno } from "@/hooks/use-agente"
import { apiErrorMessage } from "@/lib/api-client"
import type { EstadoTurno, TurnoAgente } from "@/lib/agente-api"
import { formatRelativeTime } from "@/lib/lead-format"
import { cn } from "@/lib/utils"

// CRM Tanda 3 (entrega B): lo que contestó el agente que conversa en este lead.
// Solo aparece si el agente atendió alguna vez a este contacto. Marcar "bien" o
// "mal" no cambia nada del lead: sirve para ver dónde falla y qué le falta a la
// ficha comercial.
const ESTADOS: Record<EstadoTurno, { texto: string; clase: string }> = {
  RESPONDIO: { texto: "Respondió", clase: "bg-emerald-100 text-emerald-900" },
  PASO_A_PERSONA: { texto: "Pasó a una persona", clase: "bg-amber-100 text-amber-900" },
  DESCARTADO: { texto: "Respuesta descartada", clase: "bg-rose-100 text-rose-900" },
  ERROR: { texto: "Falló", clase: "bg-rose-100 text-rose-900" },
  TOPE: { texto: "Frenado por un tope", clase: "bg-muted text-muted-foreground" },
}

const NOMBRE_HERRAMIENTA: Record<string, string> = {
  guardar_dato: "Guardó un dato",
  ofrecer_horarios: "Ofreció horarios",
  agendar_demo: "Agendó demo",
  etiquetar: "Puso etiqueta",
  pasar_a_persona: "Pasó a una persona",
}

function Turno({ leadId, turno }: { leadId: number; turno: TurnoAgente }) {
  const valorar = useValorarTurno(leadId)
  const [anotando, setAnotando] = useState(false)
  const [nota, setNota] = useState(turno.nota)
  const estado = ESTADOS[turno.estado]

  function marcar(valoracion: "BIEN" | "MAL" | "") {
    valorar.mutate({ turnoId: turno.id, valoracion, nota: valoracion === "MAL" ? nota : "" })
  }

  return (
    <div className="rounded-lg border border-border bg-background p-2.5 text-xs">
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", estado.clase)}>{estado.texto}</span>
        <span className="text-muted-foreground">{formatRelativeTime(turno.created_at)}</span>
        {Number(turno.costo_usd) > 0 && <span className="text-muted-foreground">· USD {turno.costo_usd}</span>}
      </div>
      {turno.contacto && (
        <p className="mb-1 border-l-2 border-border pl-2 text-muted-foreground">
          <span className="font-medium">Contacto:</span> {turno.contacto}
        </p>
      )}
      {turno.respuesta ? (
        <p className="whitespace-pre-wrap">
          <span className="font-medium">Agente:</span> {turno.respuesta}
        </p>
      ) : (
        turno.motivo && <p>{turno.motivo}</p>
      )}
      {turno.respuesta && turno.motivo && turno.estado !== "RESPONDIO" && (
        <p className="mt-1 text-muted-foreground">Motivo: {turno.motivo}</p>
      )}
      {turno.herramientas.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {turno.herramientas.map((h, i) => (
            <span key={i} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground" title={h.resultado}>
              {NOMBRE_HERRAMIENTA[h.herramienta] ?? h.herramienta}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Button
          size="xs"
          variant={turno.valoracion === "BIEN" ? "default" : "outline"}
          disabled={valorar.isPending}
          onClick={() => marcar(turno.valoracion === "BIEN" ? "" : "BIEN")}
          aria-pressed={turno.valoracion === "BIEN"}
        >
          <ThumbsUp className="h-3 w-3" /> Bien
        </Button>
        <Button
          size="xs"
          variant={turno.valoracion === "MAL" ? "destructive" : "outline"}
          disabled={valorar.isPending}
          onClick={() => {
            if (turno.valoracion === "MAL") marcar("")
            else setAnotando(true)
          }}
          aria-pressed={turno.valoracion === "MAL"}
        >
          <ThumbsDown className="h-3 w-3" /> Mal
        </Button>
        {valorar.isPending && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
        {turno.valoracion && turno.valorado_por && (
          <span className="text-muted-foreground">marcado por {turno.valorado_por}</span>
        )}
      </div>
      {turno.valoracion === "MAL" && turno.nota && !anotando && (
        <p className="mt-1 text-muted-foreground">Qué falló: {turno.nota}</p>
      )}
      {anotando && (
        <div className="mt-2 flex flex-col gap-1.5">
          <textarea
            className="min-h-14 w-full resize-none rounded-md border border-input bg-background p-1.5 text-xs"
            placeholder="¿Qué estuvo mal? (opcional, ayuda a corregir la ficha)"
            maxLength={300}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <div className="flex gap-1.5">
            <Button
              size="xs"
              disabled={valorar.isPending}
              onClick={() => {
                marcar("MAL")
                setAnotando(false)
              }}
            >
              Guardar
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setAnotando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {valorar.isError && <p className="mt-1 text-destructive">{apiErrorMessage(valorar.error, "No se pudo guardar.")}</p>}
    </div>
  )
}

export function TurnosAgentePanel({ leadId }: { leadId: number }) {
  const { data } = useTurnosAgente(leadId)
  const [abierta, setAbierta] = useState(false)
  const turnos = data?.turnos ?? []

  // El agente nunca atendió a este contacto (o está apagado): la franja no existe.
  if (turnos.length === 0) return null
  const sinValorar = turnos.filter((t) => t.estado === "RESPONDIO" && !t.valoracion).length

  return (
    <div className="shrink-0 border-b border-border bg-sky-50/60 dark:bg-sky-950/20">
      <button
        type="button"
        className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-xs font-medium text-sky-900 dark:text-sky-200"
        onClick={() => setAbierta((v) => !v)}
        aria-expanded={abierta}
      >
        <Bot className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Respuestas del agente</span>
        <span className="shrink-0 font-normal text-muted-foreground">
          · {turnos.length}
          {sinValorar > 0 ? ` (${sinValorar} sin marcar)` : ""}
        </span>
        {abierta ? <ChevronUp className="ml-auto h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0" />}
      </button>
      {abierta && (
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto px-3 pb-2.5">
          {turnos.map((t) => (
            <Turno key={t.id} leadId={leadId} turno={t} />
          ))}
        </div>
      )}
    </div>
  )
}
