import { Check, ChevronDown, ChevronUp, Loader2, RefreshCw, Sparkles, X } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  useAceptarDato,
  useAceptarEtiqueta,
  useAccionBorrador,
  useActualizarSugerencia,
  useSugerencia,
} from "@/hooks/use-copiloto"
import { apiErrorMessage } from "@/lib/api-client"
import { etiquetaLabel } from "@/lib/lead-format"
import { formatRelativeTime } from "@/lib/lead-format"
import type { SugerenciaCopiloto } from "@/lib/types"
import { cn } from "@/lib/utils"

// CRM Tanda 4: franja "Sugerencia del agente" arriba del hilo. El copiloto
// propone y la persona decide: ningún botón de acá manda un mensaje. "Usar
// borrador" solo lo pasa al cuadro de texto, donde se corrige y se envía como
// cualquier otro mensaje.
const NOMBRE_DEL_CAMPO: Record<string, string> = {
  company: "Empresa",
  role: "Cargo",
  city: "Ciudad",
  current_system: "Sistema que usa",
  main_pain: "Qué le duele",
  email: "Mail",
  consorcios_count: "Consorcios",
  units_count: "Unidades",
}

const ESTADOS_SIN_SUGERENCIA: Record<string, string> = {
  apagado: "El copiloto está apagado.",
  sin_ficha: "Falta aprobar la ficha comercial.",
  no_elegible: "A este contacto no se le sugiere nada.",
  al_dia: "Ya está al día: no hay mensajes nuevos desde la última sugerencia.",
  tope_mensual: "Se llegó al tope de gasto del mes.",
  tope_diario: "Se llegó al tope de llamadas de hoy.",
  error: "No se pudo calcular ahora. Probá de nuevo en un rato.",
}

export function SugerenciaCopilotoPanel({
  leadId,
  onUsarBorrador,
}: {
  leadId: number
  onUsarBorrador: (texto: string) => void
}) {
  const { data } = useSugerencia(leadId)
  const actualizar = useActualizarSugerencia(leadId)
  const [abierta, setAbierta] = useState(true)

  // Apagado (o todavía cargando): la franja no existe.
  if (!data?.copiloto_activo) return null
  const sugerencia = data.sugerencia
  const aviso = actualizar.data?.estado && actualizar.data.estado !== "ok" ? ESTADOS_SIN_SUGERENCIA[actualizar.data.estado] : null

  return (
    <div className="shrink-0 border-b border-border bg-violet-50/60 dark:bg-violet-950/20">
      <div className="flex items-center gap-2 px-3 py-1.5">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-medium text-violet-900 dark:text-violet-200"
          onClick={() => setAbierta((v) => !v)}
          aria-expanded={abierta}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Sugerencia del agente</span>
          {sugerencia && (
            <span className="shrink-0 font-normal text-muted-foreground">· {formatRelativeTime(sugerencia.created_at)}</span>
          )}
          {sugerencia?.desactualizada && (
            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
              hay mensajes nuevos
            </span>
          )}
          {abierta ? <ChevronUp className="ml-auto h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0" />}
        </button>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => actualizar.mutate()}
          disabled={actualizar.isPending}
          aria-label="Actualizar la sugerencia"
        >
          {actualizar.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          Actualizar
        </Button>
      </div>
      {abierta && (
        <div className="flex max-h-72 flex-col gap-2 overflow-y-auto px-3 pb-2.5">
          {actualizar.isError && (
            <p className="text-xs text-destructive">{apiErrorMessage(actualizar.error, "No se pudo actualizar.")}</p>
          )}
          {aviso && <p className="text-xs text-muted-foreground">{aviso}</p>}
          {sugerencia ? (
            <CuerpoSugerencia leadId={leadId} sugerencia={sugerencia} onUsarBorrador={onUsarBorrador} />
          ) : (
            <p className="text-xs text-muted-foreground">
              Todavía no hay sugerencia para este contacto. Se calcula unos minutos después de que escribe, o tocá
              “Actualizar”.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function CuerpoSugerencia({
  leadId,
  sugerencia,
  onUsarBorrador,
}: {
  leadId: number
  sugerencia: SugerenciaCopiloto
  onUsarBorrador: (texto: string) => void
}) {
  const accion = useAccionBorrador(leadId)
  const aceptarDato = useAceptarDato(leadId)
  const aceptarEtiqueta = useAceptarEtiqueta(leadId)
  const descartado = sugerencia.accion_borrador === "DESCARTADO"
  const yaUsado = ["CARGADO", "USADO", "EDITADO"].includes(sugerencia.accion_borrador)

  function usar() {
    onUsarBorrador(sugerencia.borrador)
    accion.mutate({ id: sugerencia.id, accion: "CARGADO" })
  }

  return (
    <>
      <p className="whitespace-pre-wrap text-sm text-foreground">{sugerencia.resumen}</p>
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Próximo paso: {sugerencia.proximo_paso_label}.</span>{" "}
        {sugerencia.proximo_paso_motivo}
      </p>

      {sugerencia.borrador ? (
        descartado ? (
          <p className="text-xs text-muted-foreground">Borrador descartado.</p>
        ) : (
          <div className="rounded-lg border border-border bg-card p-2.5">
            <p className="whitespace-pre-wrap text-sm">{sugerencia.borrador}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="xs" onClick={usar} disabled={accion.isPending}>
                {yaUsado ? "Cargar de nuevo" : "Usar borrador"}
              </Button>
              {!yaUsado && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => accion.mutate({ id: sugerencia.id, accion: "DESCARTADO" })}
                  disabled={accion.isPending}
                >
                  Descartar
                </Button>
              )}
              {yaUsado && <span className="text-xs text-muted-foreground">Cargado en el cuadro de texto: revisalo antes de enviar.</span>}
            </div>
          </div>
        )
      ) : (
        sugerencia.sin_borrador_motivo && <p className="text-xs text-muted-foreground">Sin borrador: {sugerencia.sin_borrador_motivo}</p>
      )}

      {sugerencia.datos_ficha.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium text-muted-foreground">Datos para la ficha</p>
          {sugerencia.datos_ficha.map((dato) => (
            <div key={dato.campo} className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-medium">{NOMBRE_DEL_CAMPO[dato.campo] ?? dato.campo}:</span> {dato.valor}
                <span className="block truncate text-muted-foreground">“{dato.evidencia}”</span>
              </div>
              {dato.aceptado ? (
                <span className="flex shrink-0 items-center gap-1 text-emerald-700">
                  <Check className="h-3 w-3" /> Cargado
                </span>
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => aceptarDato.mutate({ id: sugerencia.id, campo: dato.campo })}
                  disabled={aceptarDato.isPending}
                >
                  Aceptar
                </Button>
              )}
            </div>
          ))}
          {aceptarDato.isError && (
            <p className="flex items-center gap-1 text-xs text-destructive">
              <X className="h-3 w-3" /> {apiErrorMessage(aceptarDato.error, "No se pudo cargar el dato.")}
            </p>
          )}
        </div>
      )}

      {sugerencia.etiquetas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Etiquetas:</span>
          {sugerencia.etiquetas.map((e) => (
            <span
              key={e.etiqueta}
              className={cn(
                "flex items-center gap-1 rounded-full border border-border bg-card py-0.5 pl-2 text-xs",
                e.aceptada ? "pr-2 text-emerald-700" : "pr-0.5"
              )}
            >
              {etiquetaLabel(e.etiqueta)}
              {e.aceptada ? (
                <Check className="h-3 w-3" />
              ) : (
                <Button
                  size="xs"
                  variant="ghost"
                  className="h-5 px-1.5"
                  onClick={() => aceptarEtiqueta.mutate({ id: sugerencia.id, etiqueta: e.etiqueta })}
                  disabled={aceptarEtiqueta.isPending}
                >
                  Aceptar
                </Button>
              )}
            </span>
          ))}
        </div>
      )}
      {sugerencia.ficha_version !== null && (
        <p className="text-[10px] text-muted-foreground">Hecha con la ficha comercial v{sugerencia.ficha_version}.</p>
      )}
    </>
  )
}
