import * as React from "react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

function Interruptor({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="interruptor"
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent shadow-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-0.5" />
    </SwitchPrimitive.Root>
  )
}

// Fila con título, explicación corta y el interruptor a la derecha: toda la
// fila es clickeable (el <label> engloba el control).
function FilaInterruptor({
  titulo,
  descripcion,
  checked,
  onCheckedChange,
  disabled,
}: {
  titulo: string
  descripcion?: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-card/60 px-3.5 py-3">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{titulo}</span>
        {descripcion && <span className="block text-xs text-muted-foreground">{descripcion}</span>}
      </span>
      <Interruptor checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </label>
  )
}

// Opción excluyente presentada como tarjeta (alternativa a un radio pelado).
function OpcionTarjeta({
  titulo,
  descripcion,
  seleccionada,
  onElegir,
}: {
  titulo: string
  descripcion?: string
  seleccionada: boolean
  onElegir: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={seleccionada}
      onClick={onElegir}
      className={cn(
        "flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-all",
        seleccionada ? "border-primary/40 bg-accent/60 ring-1 ring-primary/20" : "border-border bg-card/60 hover:bg-muted/50"
      )}
    >
      <span
        className={cn(
          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
          seleccionada ? "border-primary bg-primary" : "border-input bg-card"
        )}
      >
        {seleccionada && <span className="size-1.5 rounded-full bg-primary-foreground" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{titulo}</span>
        {descripcion && <span className="block text-xs text-muted-foreground">{descripcion}</span>}
      </span>
    </button>
  )
}

export { Interruptor, FilaInterruptor, OpcionTarjeta }
