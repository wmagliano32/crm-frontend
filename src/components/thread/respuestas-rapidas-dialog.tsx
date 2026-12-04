import { Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useBorrarRespuestaRapida, useGuardarRespuestaRapida, useRespuestasRapidas } from "@/hooks/use-respuestas-rapidas"
import { apiErrorMessage } from "@/lib/api-client"
import type { RespuestaRapida } from "@/lib/types"

// CRM Tanda 1b: administrar las respuestas rápidas del equipo (decisión T1-3:
// compartidas y editables por cualquiera). En la bandeja se usan escribiendo
// "/" y el atajo.
export function RespuestasRapidasDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: respuestas, isLoading, isError } = useRespuestasRapidas()
  const [editando, setEditando] = useState<RespuestaRapida | "nueva" | null>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(abierto) => {
        if (!abierto) setEditando(null)
        onOpenChange(abierto)
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Respuestas rápidas</DialogTitle>
          <DialogDescription>
            Compartidas por todo el equipo. En un chat, escribí <span className="font-mono">/</span> y el atajo para
            insertarlas; se pueden corregir antes de mandar.
          </DialogDescription>
        </DialogHeader>

        {editando ? (
          <FormularioRespuesta
            respuesta={editando === "nueva" ? null : editando}
            onListo={() => setEditando(null)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            <Button size="sm" variant="outline" className="self-start" onClick={() => setEditando("nueva")}>
              <Plus className="h-3.5 w-3.5" />
              Nueva respuesta
            </Button>
            {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
            {isError && <p className="text-sm text-destructive">No se pudieron cargar las respuestas.</p>}
            {respuestas && respuestas.length === 0 && (
              <p className="text-sm text-muted-foreground">Todavía no hay respuestas rápidas.</p>
            )}
            {respuestas?.map((respuesta) => (
              <FilaRespuesta key={respuesta.id} respuesta={respuesta} onEditar={() => setEditando(respuesta)} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function FilaRespuesta({ respuesta, onEditar }: { respuesta: RespuestaRapida; onEditar: () => void }) {
  const borrar = useBorrarRespuestaRapida()
  const [confirmando, setConfirmando] = useState(false)

  return (
    <div className="flex items-start gap-2 rounded-lg border border-border p-2.5 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-xs font-semibold">/{respuesta.atajo}</p>
        <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{respuesta.texto}</p>
      </div>
      {confirmando ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button size="xs" variant="destructive" onClick={() => borrar.mutate(respuesta.id)} disabled={borrar.isPending}>
            {borrar.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Borrar"}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setConfirmando(false)}>
            No
          </Button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-0.5">
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Editar /${respuesta.atajo}`} onClick={onEditar}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            aria-label={`Borrar /${respuesta.atajo}`}
            onClick={() => setConfirmando(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  )
}

function FormularioRespuesta({ respuesta, onListo }: { respuesta: RespuestaRapida | null; onListo: () => void }) {
  const guardar = useGuardarRespuestaRapida()
  const [atajo, setAtajo] = useState(respuesta?.atajo ?? "")
  const [texto, setTexto] = useState(respuesta?.texto ?? "")

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    guardar.mutate({ id: respuesta?.id ?? null, atajo, texto }, { onSuccess: onListo })
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="rr-atajo" className="text-xs text-muted-foreground">
          Atajo (sin espacios; se usa escribiendo /atajo)
        </label>
        <Input id="rr-atajo" value={atajo} onChange={(e) => setAtajo(e.target.value)} placeholder="precio" autoFocus />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="rr-texto" className="text-xs text-muted-foreground">
          Texto
        </label>
        <textarea
          id="rr-texto"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={5}
          className="resize-y rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      {guardar.isError && <p className="text-xs text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!atajo.trim() || !texto.trim() || guardar.isPending}>
          {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onListo}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
