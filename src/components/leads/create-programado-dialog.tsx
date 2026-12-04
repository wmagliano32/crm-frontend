import { CalendarClock } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Campo } from "@/components/ui/campo"
import { Input } from "@/components/ui/input"
import {
  PanelLateral,
  PanelLateralBody,
  PanelLateralContent,
  PanelLateralFooter,
  PanelLateralHeader,
} from "@/components/ui/panel-lateral"
import { Segmentado } from "@/components/ui/segmentado"
import { SelectNative } from "@/components/ui/select-native"
import { Textarea } from "@/components/ui/textarea"
import { useEmpleados } from "@/hooks/use-empleados"
import { useCreateProgramado } from "@/hooks/use-programados"
import { apiErrorMessage } from "@/lib/api-client"
import { toDatetimeLocalValue, ventanaProbablementeCerrada } from "@/lib/programado-format"
import type { Lead, TipoProgramado } from "@/lib/types"

interface CreateProgramadoDialogProps {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Por defecto, mañana a las 9. Programar "en 5 minutos" no es el caso de
// uso; "el martes" sí.
function defaultScheduledAt(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(9, 0, 0, 0)
  return toDatetimeLocalValue(d)
}

// Fase 3.8, diseño aprobado. Un solo diálogo para los dos tipos porque son
// la misma fila del backend y el operador elige entre ellos en el momento
// ("¿me lo recuerdo yo, o le escribo solo?").
export function CreateProgramadoDialog({ lead, open, onOpenChange }: CreateProgramadoDialogProps) {
  const [tipo, setTipo] = useState<TipoProgramado>("RECORDATORIO")
  const [scheduledAt, setScheduledAt] = useState(defaultScheduledAt)
  const [texto, setTexto] = useState("")
  const [destinatario, setDestinatario] = useState("")
  const [error, setError] = useState<string | null>(null)
  const mutation = useCreateProgramado()
  const { data: empleados } = useEmpleados()

  const fecha = scheduledAt ? new Date(scheduledAt) : null
  const fechaValida = Boolean(fecha && !Number.isNaN(fecha.getTime()))
  // El aviso central de la fase: un mensaje a tres días muy probablemente
  // se va a intentar enviar con la ventana cerrada. Solo aplica a MENSAJE
  // — un recordatorio es interno y no pasa por Twilio.
  const avisaVentana =
    tipo === "MENSAJE" && fechaValida && ventanaProbablementeCerrada(lead.last_inbound_at, fecha!)

  function handleOpenChange(next: boolean) {
    if (!next) {
      setTipo("RECORDATORIO")
      setScheduledAt(defaultScheduledAt())
      setTexto("")
      setDestinatario("")
      setError(null)
      mutation.reset()
    }
    onOpenChange(next)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!fechaValida) {
      setError("Elegí una fecha y hora.")
      return
    }
    if (fecha!.getTime() <= Date.now()) {
      setError("La fecha tiene que ser futura.")
      return
    }
    mutation.mutate(
      {
        lead: lead.id,
        tipo,
        // El <input datetime-local> da hora local sin zona; toISOString la
        // manda en UTC, que es lo que espera DRF.
        scheduled_at: fecha!.toISOString(),
        texto: texto.trim(),
        destinatario: destinatario ? Number(destinatario) : undefined,
      },
      {
        onSuccess: () => handleOpenChange(false),
        onError: (err) => setError(apiErrorMessage(err, "No se pudo programar.")),
      }
    )
  }

  return (
    <PanelLateral open={open} onOpenChange={handleOpenChange}>
      <PanelLateralContent>
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !mutation.isPending && texto.trim()) {
              e.preventDefault()
              e.currentTarget.requestSubmit()
            }
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <PanelLateralHeader
            titulo="Programar"
            descripcion="Un recordatorio para vos (o para alguien del equipo), o un mensaje que le sale solo al contacto en la fecha que elijas."
          />

          <PanelLateralBody>
            <Campo
              etiqueta="Qué querés programar"
              ayuda={
                tipo === "MENSAJE"
                  ? "Se envía solo por WhatsApp al contacto."
                  : "Es interno: no le llega nada al contacto."
              }
            >
              <Segmentado
                aria-label="Qué querés programar"
                value={tipo}
                onChange={setTipo}
                opciones={[
                  { value: "RECORDATORIO", label: "Recordatorio interno" },
                  { value: "MENSAJE", label: "Mensaje al contacto" },
                ]}
              />
            </Campo>

            <Campo
              etiqueta="Cuándo"
              htmlFor="pr-fecha"
              obligatorio
              icono={CalendarClock}
              // El barrido corre cada 5 minutos: decirlo evita que alguien
              // reporte como bug que "programé 10:00 y salió 10:04".
              ayuda="Se procesa cada 5 minutos, así que la hora es aproximada."
            >
              <Input id="pr-fecha" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required />
            </Campo>

            {avisaVentana && (
              // Aviso, NO bloqueo: es una predicción. Si el lead escribe
              // antes de esa fecha, la ventana se reabre y el envío sale
              // normal. Bloquear acá sería impedir el caso que más se usa.
              <div className="aparecer flex flex-col gap-1 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-3 text-sm">
                <p className="font-medium">Para esa fecha la ventana de 24h probablemente esté cerrada.</p>
                <p className="text-[13px] text-muted-foreground">
                  Si al momento del envío sigue cerrada, el mensaje <strong className="text-foreground">no se manda</strong> y te llega
                  un aviso con el texto para resolverlo a mano. Nunca se reemplaza por otro mensaje. Si el contacto escribe antes de
                  esa fecha, sale normal.
                </p>
              </div>
            )}

            <Campo
              etiqueta={tipo === "MENSAJE" ? "Mensaje que se le envía" : "Qué querés que te recuerde"}
              htmlFor="pr-texto"
              obligatorio
            >
              <Textarea
                id="pr-texto"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                rows={4}
                placeholder={tipo === "MENSAJE" ? "Hola, ¿pudiste ver la propuesta?" : "Llamarlo por la propuesta"}
                required
              />
            </Campo>

            <Campo
              etiqueta="Avisarle a"
              htmlFor="pr-destinatario"
              ayuda={
                tipo === "MENSAJE" ? "Solo cambia a quién se le avisa si el envío no sale. El mensaje va al contacto igual." : undefined
              }
            >
              <SelectNative id="pr-destinatario" value={destinatario} onChange={(e) => setDestinatario(e.target.value)}>
                <option value="">A mí</option>
                {empleados?.map((empleado) => (
                  <option key={empleado.id} value={empleado.user_id}>
                    {empleado.nombre?.trim() || empleado.username}
                  </option>
                ))}
              </SelectNative>
            </Campo>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </PanelLateralBody>

          <PanelLateralFooter>
            <span className="mr-auto hidden text-[11px] text-muted-foreground md:inline">
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-medium">⌘</kbd>{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-medium">Enter</kbd> para programar
            </span>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !texto.trim()}>
              {mutation.isPending ? "Programando…" : "Programar"}
            </Button>
          </PanelLateralFooter>
        </form>
      </PanelLateralContent>
    </PanelLateral>
  )
}
