import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Programar</DialogTitle>
            <DialogDescription>
              Un recordatorio para vos (o para alguien del equipo), o un mensaje que le sale solo al
              contacto en la fecha que elijas.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <label htmlFor="pr-tipo" className="text-xs font-medium text-muted-foreground">
              Qué querés programar
            </label>
            <SelectNative id="pr-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoProgramado)}>
              <option value="RECORDATORIO">Recordatorio interno — no le llega nada al contacto</option>
              <option value="MENSAJE">Mensaje al contacto — se envía solo por WhatsApp</option>
            </SelectNative>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="pr-fecha" className="text-xs font-medium text-muted-foreground">
              Cuándo
            </label>
            <Input
              id="pr-fecha"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
            />
            {/* El barrido corre cada 5 minutos: decirlo evita que alguien
                reporte como bug que "programé 10:00 y salió 10:04". */}
            <p className="text-[11px] text-muted-foreground">
              Se procesa cada 5 minutos, así que la hora es aproximada.
            </p>
          </div>

          {avisaVentana && (
            // Aviso, NO bloqueo: es una predicción. Si el lead escribe
            // antes de esa fecha, la ventana se reabre y el envío sale
            // normal. Bloquear acá sería impedir el caso que más se usa.
            <div className="flex flex-col gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
              <p className="font-medium">Para esa fecha la ventana de 24h probablemente esté cerrada.</p>
              <p className="text-[13px]">
                Si al momento del envío sigue cerrada, el mensaje <strong>no se manda</strong> y te
                llega un aviso con el texto para resolverlo a mano. Nunca se reemplaza por otro
                mensaje. Si el contacto escribe antes de esa fecha, sale normal.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label htmlFor="pr-texto" className="text-xs font-medium text-muted-foreground">
              {tipo === "MENSAJE" ? "Mensaje que se le envía" : "Qué querés que te recuerde"}
            </label>
            <Textarea
              id="pr-texto"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={3}
              placeholder={
                tipo === "MENSAJE" ? "Hola, ¿pudiste ver la propuesta?" : "Llamarlo por la propuesta"
              }
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="pr-destinatario" className="text-xs font-medium text-muted-foreground">
              Avisarle a
            </label>
            <SelectNative
              id="pr-destinatario"
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
            >
              <option value="">A mí</option>
              {empleados?.map((empleado) => (
                <option key={empleado.id} value={empleado.user_id}>
                  {empleado.nombre?.trim() || empleado.username}
                </option>
              ))}
            </SelectNative>
            {tipo === "MENSAJE" && (
              <p className="text-[11px] text-muted-foreground">
                Solo cambia a quién se le avisa si el envío no sale. El mensaje va al contacto igual.
              </p>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending || !texto.trim()}>
              {mutation.isPending ? "Programando…" : "Programar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
