import * as React from "react"
import { X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

// Contenedor de formularios: panel que entra desde la derecha en escritorio y
// hoja desde abajo en el celular. Usa Radix Dialog (foco atrapado, Esc, lector
// de pantalla) igual que Dialog, con la misma API de abrir/cerrar.
function PanelLateral(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="panel-lateral" {...props} />
}

function PanelLateralContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        data-slot="panel-lateral-content"
        className={cn(
          "fixed z-50 flex flex-col bg-background shadow-lg outline-none",
          // celular: hoja desde abajo
          "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl border-t border-border",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
          // escritorio: panel a la derecha, altura completa
          "md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[30rem] md:max-w-[92vw] md:rounded-none md:rounded-l-2xl md:border-t-0 md:border-l",
          "md:data-[state=closed]:slide-out-to-right md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=open]:slide-in-from-bottom-0",
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function PanelLateralHeader({
  titulo,
  descripcion,
  className,
}: {
  titulo: string
  descripcion?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-border px-5 py-4", className)}>
      <div className="min-w-0">
        <DialogPrimitive.Title className="text-base font-semibold tracking-tight">{titulo}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="mt-0.5 text-sm text-muted-foreground">
          {descripcion ?? <span className="sr-only">{titulo}</span>}
        </DialogPrimitive.Description>
      </div>
      <DialogPrimitive.Close
        className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Cerrar"
      >
        <X className="size-4" />
      </DialogPrimitive.Close>
    </div>
  )
}

function PanelLateralBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5", className)} {...props} />
}

function PanelLateralFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2 border-t border-border bg-background/80 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur",
        className
      )}
      {...props}
    />
  )
}

export { PanelLateral, PanelLateralContent, PanelLateralHeader, PanelLateralBody, PanelLateralFooter }
