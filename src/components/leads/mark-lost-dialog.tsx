import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Campo } from "@/components/ui/campo"
import {
  PanelLateral,
  PanelLateralBody,
  PanelLateralContent,
  PanelLateralFooter,
  PanelLateralHeader,
} from "@/components/ui/panel-lateral"
import { Segmentado } from "@/components/ui/segmentado"
import { Textarea } from "@/components/ui/textarea"
import { useMarkLeadLost } from "@/hooks/use-lead-actions"
import { ALL_MOTIVOS_PERDIDA, motivoPerdidaLabel } from "@/lib/lead-format"
import type { MotivoPerdida } from "@/lib/types"

interface MarkLostDialogProps {
  leadId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Fase 2.8, Paso 0 aprobado: motivo obligatorio, con el campo de texto
// libre apareciendo SOLO si se elige "Otro" — mismo requisito que el
// backend valida (mark-lost 400 sin motivo, o con OTRO sin detalle).
// Usa AlertDialog en vez de Dialog a propósito (Walter solo aprobó
// agregar DropdownMenu y AlertDialog): el formulario cabe perfectamente
// adentro, y el botón de confirmar es un <Button> normal (no
// AlertDialogAction) porque necesita quedar deshabilitado hasta que el
// formulario sea válido y NO cerrar el modal si el POST falla.
export function MarkLostDialog({ leadId, open, onOpenChange }: MarkLostDialogProps) {
  const [motivo, setMotivo] = useState<MotivoPerdida | "">("")
  const [detalle, setDetalle] = useState("")
  const mutation = useMarkLeadLost(leadId)

  function handleOpenChange(next: boolean) {
    if (!next) {
      setMotivo("")
      setDetalle("")
      mutation.reset()
    }
    onOpenChange(next)
  }

  function handleConfirm() {
    if (!motivo) return
    if (motivo === "OTRO" && !detalle.trim()) return
    mutation.mutate(
      { motivo, motivoDetalle: motivo === "OTRO" ? detalle.trim() : undefined },
      { onSuccess: () => handleOpenChange(false) }
    )
  }

  const canConfirm = motivo !== "" && (motivo !== "OTRO" || detalle.trim().length > 0)

  return (
    <PanelLateral open={open} onOpenChange={handleOpenChange}>
      {/* El panel se monta en un portal, pero los eventos de React siguen
          subiendo por el árbol del componente: sin esto, un clic adentro
          activaría el onClick de la fila/cabecera que lo abrió. */}
      <PanelLateralContent onClick={(e) => e.stopPropagation()}>
        <PanelLateralHeader
          titulo="Marcar como perdido"
          descripcion="El lead pasa a Cerrado y sale de Pendientes. Elegí el motivo para que quede registrado."
        />
        <PanelLateralBody>
          <Campo etiqueta="Motivo" obligatorio>
            <Segmentado
              aria-label="Motivo"
              value={motivo}
              onChange={setMotivo}
              opciones={ALL_MOTIVOS_PERDIDA.map((value) => ({ value: value as MotivoPerdida | "", label: motivoPerdidaLabel(value) }))}
            />
          </Campo>

          {motivo === "OTRO" && (
            <Campo etiqueta="Detalle" htmlFor="motivo-detalle" obligatorio className="aparecer">
              <Textarea
                id="motivo-detalle"
                value={detalle}
                onChange={(e) => setDetalle(e.target.value)}
                placeholder="Contá brevemente por qué se perdió…"
                rows={4}
                autoFocus
              />
            </Campo>
          )}

          {mutation.isError && <p className="text-sm text-destructive">No se pudo marcar como perdido. Probá de nuevo.</p>}
        </PanelLateralBody>
        <PanelLateralFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={!canConfirm || mutation.isPending}>
            {mutation.isPending ? "Guardando…" : "Marcar como perdido"}
          </Button>
        </PanelLateralFooter>
      </PanelLateralContent>
    </PanelLateral>
  )
}
