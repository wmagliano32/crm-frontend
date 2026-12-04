import { CalendarClock, Clock, CornerDownLeft, Inbox, Repeat, Search, Settings } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useDefaultScopeLeads } from "@/hooks/use-leads"
import { useAuth } from "@/lib/auth-context"
import { displayNameFor, initialsFor, stageColorClass, stageLabel } from "@/lib/lead-format"
import { cn } from "@/lib/utils"

type Item = {
  clave: string
  titulo: string
  detalle?: string
  ir: string
  grupo: "Ir a" | "Prospectos"
  icono?: typeof Inbox
  iniciales?: string
  colorClase?: string
}

const PAGINAS: Item[] = [
  { clave: "p-bandeja", titulo: "Bandeja", ir: "/", grupo: "Ir a", icono: Inbox },
  { clave: "p-demos", titulo: "Demos", ir: "/demos", grupo: "Ir a", icono: CalendarClock },
  { clave: "p-seguimiento", titulo: "Seguimiento", ir: "/seguimiento", grupo: "Ir a", icono: Repeat },
  { clave: "p-recordatorios", titulo: "Recordatorios", ir: "/recordatorios", grupo: "Ir a", icono: Clock },
]

// Búsqueda rápida con Cmd/Ctrl+K: saltar a una pantalla o abrir un prospecto
// sin tocar el mouse. Usa la lista de la bandeja que ya está cargada (no hace
// pedidos nuevos al servidor).
export function PaletaComandos({ abierta, onCambiar }: { abierta: boolean; onCambiar: (v: boolean) => void }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data } = useDefaultScopeLeads("")
  const [texto, setTexto] = useState("")
  const [activo, setActivo] = useState(0)
  const listaRef = useRef<HTMLDivElement>(null)

  const items = useMemo(() => {
    const q = texto.trim().toLowerCase()
    const paginas = [...PAGINAS]
    if (user?.crm_rol === "ADMIN_CRM") {
      paginas.push({ clave: "p-ajustes", titulo: "Ajustes", ir: "/ajustes", grupo: "Ir a", icono: Settings })
    }
    const paginasOk = paginas.filter((p) => !q || p.titulo.toLowerCase().includes(q))
    const leads: Item[] = (data?.results ?? [])
      .filter((l) => {
        if (!q) return false
        return [l.name, l.phone_e164, l.company, l.email].some((v) => (v ?? "").toLowerCase().includes(q))
      })
      .slice(0, 8)
      .map((l) => {
        const nombre = displayNameFor(l)
        return {
          clave: `l-${l.id}`,
          titulo: nombre,
          detalle: [l.company, stageLabel(l.stage)].filter(Boolean).join(" · "),
          ir: `/bandeja/${l.id}`,
          grupo: "Prospectos" as const,
          iniciales: initialsFor(nombre),
          colorClase: stageColorClass(l.stage),
        }
      })
    return [...paginasOk, ...leads]
  }, [texto, data, user])

  // Reinicio al abrir/cerrar y cuando cambia la búsqueda.
  useEffect(() => {
    if (!abierta) setTexto("")
  }, [abierta])
  useEffect(() => setActivo(0), [texto])
  useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>(`[data-i="${activo}"]`)?.scrollIntoView({ block: "nearest" })
  }, [activo])

  function elegir(item: Item | undefined) {
    if (!item) return
    onCambiar(false)
    navigate(item.ir)
  }

  function teclas(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActivo((a) => Math.min(a + 1, items.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActivo((a) => Math.max(a - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      elegir(items[activo])
    }
  }

  let ultimoGrupo = ""
  return (
    <Dialog open={abierta} onOpenChange={onCambiar}>
      <DialogContent className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl [&>button]:hidden">
        <DialogTitle className="sr-only">Buscar</DialogTitle>
        <DialogDescription className="sr-only">Buscá un prospecto o saltá a una pantalla.</DialogDescription>
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={teclas}
            placeholder="Buscá un prospecto o una pantalla…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">Esc</kbd>
        </div>
        <div ref={listaRef} className="max-h-[22rem] overflow-y-auto p-1.5">
          {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Sin resultados.</p>}
          {items.map((item, i) => {
            const encabezado = item.grupo !== ultimoGrupo
            ultimoGrupo = item.grupo
            const Icono = item.icono
            return (
              <div key={item.clave}>
                {encabezado && (
                  <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{item.grupo}</p>
                )}
                <button
                  type="button"
                  data-i={i}
                  onMouseMove={() => setActivo(i)}
                  onClick={() => elegir(item)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    i === activo ? "bg-accent text-accent-foreground" : "text-foreground"
                  )}
                >
                  {Icono ? (
                    <span className="grid size-7 place-items-center rounded-md bg-muted text-muted-foreground">
                      <Icono className="size-4" />
                    </span>
                  ) : (
                    <span className={cn("grid size-7 place-items-center rounded-full text-[10px] font-semibold text-white", item.colorClase)}>
                      {item.iniciales}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.titulo}</span>
                    {item.detalle && <span className="block truncate text-xs text-muted-foreground">{item.detalle}</span>}
                  </span>
                  {i === activo && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
                </button>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
