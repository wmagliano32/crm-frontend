import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"

// Sección que se pliega: lo obligatorio va arriba y lo opcional queda
// recogido para que el formulario no asuste.
function SeccionPlegable({
  titulo,
  resumen,
  abiertaInicial = false,
  children,
}: {
  titulo: string
  resumen?: string
  abiertaInicial?: boolean
  children: React.ReactNode
}) {
  const [abierta, setAbierta] = React.useState(abiertaInicial)
  return (
    <div className="rounded-xl border border-border bg-card/60">
      <button
        type="button"
        onClick={() => setAbierta((a) => !a)}
        aria-expanded={abierta}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
      >
        <span>
          <span className="block text-sm font-medium">{titulo}</span>
          {resumen && <span className="block text-xs text-muted-foreground">{resumen}</span>}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", abierta && "rotate-180")} />
      </button>
      {abierta && <div className="aparecer flex flex-col gap-4 border-t border-border px-3.5 py-3.5">{children}</div>}
    </div>
  )
}

export { SeccionPlegable }
