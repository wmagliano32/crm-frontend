import { CalendarClock, Mail } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { useCreateMeeting } from "@/hooks/use-meetings"
import { apiErrorMessage } from "@/lib/api-client"

// Datetime-local no trae segundos ni timezone — new Date(value) lo
// interpreta en la timezone LOCAL del navegador, que es lo que queremos
// (el admin agenda en su propia hora, igual que el resto de la app).
function toIsoOrNull(datetimeLocalValue: string): string | null {
  if (!datetimeLocalValue) return null
  const dt = new Date(datetimeLocalValue)
  if (Number.isNaN(dt.getTime())) return null
  return dt.toISOString()
}

export function CreateMeetingDialog({ leadId, leadEmail }: { leadId: number; leadEmail: string }) {
  const [open, setOpen] = useState(false)
  const [scheduledAt, setScheduledAt] = useState("")
  const [duration, setDuration] = useState("20")
  const [email, setEmail] = useState("")
  const [notificar, setNotificar] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const createMutation = useCreateMeeting()

  function reset() {
    setScheduledAt("")
    setDuration("20")
    setEmail("")
    setNotificar(true)
    setError(null)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const iso = toIsoOrNull(scheduledAt)
    if (!iso) {
      setError("Elegí una fecha y hora.")
      return
    }
    createMutation.mutate(
      {
        lead_id: leadId,
        scheduled_at: iso,
        duration_minutes: Number(duration) || 20,
        email: leadEmail ? undefined : email || undefined,
        notificar,
      },
      {
        onSuccess: () => {
          setOpen(false)
          reset()
        },
        onError: (err) => setError(apiErrorMessage(err, "No se pudo agendar la demo.")),
      }
    )
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        Agendar demo
      </Button>
      <PanelLateral
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) reset()
        }}
      >
        <PanelLateralContent>
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !createMutation.isPending) {
                e.preventDefault()
                e.currentTarget.requestSubmit()
              }
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <PanelLateralHeader
              titulo="Agendar demo"
              descripcion="Crea el evento en Google Calendar y, si querés, le avisa al lead por WhatsApp."
            />
            <PanelLateralBody>
              <Campo etiqueta="Fecha y hora" htmlFor="cm-scheduled-at" obligatorio icono={CalendarClock}>
                <Input
                  id="cm-scheduled-at"
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                />
              </Campo>

              <Campo etiqueta="Duración (minutos)">
                <Segmentado
                  aria-label="Duración en minutos"
                  value={["15", "20", "30", "45", "60"].includes(duration) ? duration : ""}
                  onChange={setDuration}
                  opciones={["15", "20", "30", "45", "60"].map((m) => ({ value: m, label: `${m} min` }))}
                />
              </Campo>

              {!leadEmail && (
                <Campo etiqueta="Email del lead" htmlFor="cm-email" icono={Mail} ayuda="Para la invitación de Calendar (opcional).">
                  <Input id="cm-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@empresa.com" />
                </Campo>
              )}

              <label className="flex items-center gap-2.5 rounded-xl border border-border bg-card/60 px-3.5 py-3 text-sm">
                <Checkbox checked={notificar} onCheckedChange={(checked) => setNotificar(checked === true)} />
                Avisarle al lead por WhatsApp
              </label>

              {error && <p className="text-sm text-destructive">{error}</p>}
            </PanelLateralBody>
            <PanelLateralFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Agendando…" : "Agendar"}
              </Button>
            </PanelLateralFooter>
          </form>
        </PanelLateralContent>
      </PanelLateral>
    </>
  )
}
