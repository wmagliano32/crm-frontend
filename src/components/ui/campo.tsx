import * as React from "react"
import { AlertCircle } from "lucide-react"

import { cn } from "@/lib/utils"

// Campo de formulario unificado: etiqueta, marca de obligatorio discreta,
// ayuda corta y error en el mismo lugar. `icono` se dibuja dentro del campo.
function Campo({
  etiqueta,
  htmlFor,
  obligatorio,
  ayuda,
  error,
  icono: Icono,
  children,
  className,
}: {
  etiqueta: string
  htmlFor?: string
  obligatorio?: boolean
  ayuda?: React.ReactNode
  error?: string | null
  icono?: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-center gap-1 text-xs font-medium text-foreground/80">
        {etiqueta}
        {obligatorio && (
          <span className="text-primary" aria-label="obligatorio" title="Obligatorio">
            •
          </span>
        )}
      </label>
      <div className="relative [&_input]:h-9 [&_select]:h-9">
        {Icono && <Icono className="pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />}
        <div className={cn(Icono && "[&_input]:pl-8 [&_select]:pl-8")}>{children}</div>
      </div>
      {error ? (
        <p className="flex items-center gap-1 text-[11px] text-destructive">
          <AlertCircle className="size-3" />
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-[11px] text-muted-foreground">{ayuda}</p>
      ) : null}
    </div>
  )
}

export { Campo }
