import { Loader2, Plus, X } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useCotizar } from "@/hooks/use-cotizar"
import { apiErrorMessage } from "@/lib/api-client"
import type { CotizacionLead, Lead } from "@/lib/types"

// CRM Tanda 8b: presupuesto desde el hilo. Se carga la cantidad de UF (una línea por consorcio; se suman todas), el servidor
// calcula UF x precio fijo y "Usar en el mensaje" pega el texto en el cuadro de respuesta, editable. Nunca manda nada solo.
export function CotizarDialog({
  lead,
  open,
  onOpenChange,
  onUsar,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
  onUsar: (texto: string) => void
}) {
  const cotizar = useCotizar(lead.id)
  const [lineas, setLineas] = useState<string[]>([lead.units_count ? String(lead.units_count) : ""])
  const [guardar, setGuardar] = useState(false)
  const [resultado, setResultado] = useState<CotizacionLead | null>(null)

  const numeros = lineas.map((l) => Number.parseInt(l, 10))
  const validas = lineas.every((l) => /^\d+$/.test(l.trim())) && numeros.every((n) => n >= 1)
  const puedeGuardar = !lead.units_count && validas

  const cambiar = (i: number, valor: string) => {
    setResultado(null)
    setLineas((actual) => actual.map((l, idx) => (idx === i ? valor : l)))
  }
  const calcular = () =>
    cotizar.mutate({ unidades: numeros, guardarUf: guardar && puedeGuardar }, { onSuccess: setResultado })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cotizar</DialogTitle>
          <DialogDescription>
            Cantidad de unidades funcionales (UF). Si administra varios consorcios, una línea por consorcio: se suman
            todas. El texto se pega en tu respuesta para que lo revises; no se manda solo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {lineas.map((valor, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                inputMode="numeric"
                placeholder={lineas.length > 1 ? `UF del consorcio ${i + 1}` : "Cantidad de UF"}
                aria-label={`UF del consorcio ${i + 1}`}
                value={valor}
                onChange={(e) => cambiar(i, e.target.value)}
              />
              {lineas.length > 1 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Quitar este consorcio"
                  onClick={() => {
                    setResultado(null)
                    setLineas((actual) => actual.filter((_, idx) => idx !== i))
                  }}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          ))}
          {lineas.length < 20 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="self-start"
              onClick={() => {
                setResultado(null)
                setLineas((actual) => [...actual, ""])
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Otro consorcio
            </Button>
          )}
          {puedeGuardar && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} />
              Guardar el total de UF en la ficha de este contacto
            </label>
          )}
          {cotizar.isError && <p className="text-xs text-destructive">{apiErrorMessage(cotizar.error, "No se pudo calcular.")}</p>}
          <Button size="sm" className="self-start" disabled={!validas || cotizar.isPending} onClick={calcular}>
            {cotizar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Calcular
          </Button>
        </div>

        {resultado && (
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 text-sm">
            <p className="whitespace-pre-line">{resultado.texto}</p>
            {resultado.uf_guardadas && <p className="text-xs text-muted-foreground">Se guardaron {resultado.total_uf} UF en la ficha.</p>}
            <Button
              size="sm"
              className="self-start"
              onClick={() => {
                onUsar(resultado.texto)
                onOpenChange(false)
              }}
            >
              Usar en el mensaje
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
