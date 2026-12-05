import { Clock, Send } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Campo } from "@/components/ui/campo"
import { Input } from "@/components/ui/input"
import { PanelLateral, PanelLateralBody, PanelLateralContent, PanelLateralFooter, PanelLateralHeader } from "@/components/ui/panel-lateral"
import { useTemplates } from "@/hooks/use-templates"
import type { Lead, SalesTemplate } from "@/lib/types"

// CRM compositor: ventana de 24 h de WhatsApp cerrada. Solo se puede reabrir
// con una plantilla aprobada: cada una se ve con su vista previa y se confirma
// en un panel lateral (con sus variables, si tiene).
export function ComposerPlantillas({
  lead,
  windowLabel,
  onSendTemplate,
}: {
  lead: Lead
  windowLabel: string
  onSendTemplate: (templateLabel: string, templateKey: string, templateVars: Record<string, string>) => void
}) {
  const { data: templates, isLoading, isError } = useTemplates(lead.id)
  const [elegidaKey, setElegidaKey] = useState<string | null>(null)
  const elegida = templates?.find((t) => t.key === elegidaKey) ?? null

  return (
    <div className="shrink-0 border-t border-border p-3">
      <div className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-warning/20 text-warning">
            <Clock className="size-4" />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-medium">{windowLabel}</p>
            <p className="text-muted-foreground">
              Pasaron más de 24 h desde su último mensaje: para escribirle hay que mandar una plantilla aprobada.
            </p>
          </div>
        </div>
        {isLoading && <p className="text-xs text-muted-foreground">Cargando plantillas…</p>}
        {isError && <p className="text-xs text-destructive">No se pudieron cargar las plantillas.</p>}
        {templates && templates.length === 0 && <p className="text-xs text-muted-foreground">No hay plantillas disponibles.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {templates?.map((template) => (
            <button
              key={template.key}
              type="button"
              onClick={() => setElegidaKey(template.key)}
              className="group flex flex-col gap-1 rounded-xl border border-border bg-card p-3 text-left shadow-xs transition-all hover:-translate-y-px hover:border-primary/40 hover:shadow-md"
            >
              <span className="text-sm font-medium">{template.label}</span>
              {template.preview_text && <span className="line-clamp-3 text-xs text-muted-foreground">{template.preview_text}</span>}
              <span className="mt-1 text-xs font-medium text-primary opacity-80 group-hover:opacity-100">Usar esta plantilla →</span>
            </button>
          ))}
        </div>
      </div>

      <PanelLateral open={Boolean(elegida)} onOpenChange={(abierto) => !abierto && setElegidaKey(null)}>
        <PanelLateralContent onClick={(e) => e.stopPropagation()}>
          {elegida && (
            <FormularioPlantilla
              key={elegida.key}
              template={elegida}
              onCancel={() => setElegidaKey(null)}
              onConfirm={(vars) => {
                onSendTemplate(elegida.label, elegida.key, vars)
                setElegidaKey(null)
              }}
            />
          )}
        </PanelLateralContent>
      </PanelLateral>
    </div>
  )
}

function FormularioPlantilla({
  template,
  onCancel,
  onConfirm,
}: {
  template: SalesTemplate
  onCancel: () => void
  onConfirm: (vars: Record<string, string>) => void
}) {
  const [vars, setVars] = useState<Record<string, string>>({})
  const faltaObligatorio = template.variables.some((v) => v.required && !(vars[v.key] || "").trim())

  return (
    <>
      <PanelLateralHeader titulo={template.label} descripcion="Se manda como mensaje de WhatsApp para reabrir la conversación." />
      <PanelLateralBody>
        {template.preview_text && (
          <div className="rounded-xl bg-muted/60 p-3 text-sm whitespace-pre-wrap">{template.preview_text}</div>
        )}
        {template.variables.map((variable) => (
          <Campo key={variable.key} etiqueta={variable.label} htmlFor={`tpl-var-${variable.key}`} obligatorio={variable.required}>
            <Input
              id={`tpl-var-${variable.key}`}
              value={vars[variable.key] ?? ""}
              onChange={(e) => setVars((prev) => ({ ...prev, [variable.key]: e.target.value }))}
            />
          </Campo>
        ))}
      </PanelLateralBody>
      <PanelLateralFooter>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={() => onConfirm(vars)} disabled={faltaObligatorio}>
          <Send className="size-4" />
          Confirmar envío
        </Button>
      </PanelLateralFooter>
    </>
  )
}
