import { BarChart3, CalendarClock, Clock, Columns3, Inbox, LogOut, PanelLeftClose, PanelLeftOpen, Repeat, Search, Settings, Users } from "lucide-react"
import { useEffect, useState } from "react"
import { NavLink, Outlet } from "react-router-dom"
import { EnVivoAviso } from "@/components/layout/en-vivo-aviso"
import { NotificationsButton } from "@/components/layout/notifications-button"
import { PaletaComandos } from "@/components/layout/paleta-comandos"
import { SonidoButton } from "@/components/layout/sonido-button"
import { ThemeToggleButton } from "@/components/layout/theme-toggle-button"
import { Button } from "@/components/ui/button"
import { useBandejaEnVivo } from "@/hooks/use-bandeja-en-vivo"
import { useProgramadosSummary } from "@/hooks/use-programados"
import { useSeguimientoContador } from "@/hooks/use-seguimiento"
import { useAuth } from "@/lib/auth-context"
import { initialsFor } from "@/lib/lead-format"
import { cn } from "@/lib/utils"

const ROL_LABEL: Record<string, string> = {
  ADMIN_CRM: "Admin CRM",
  COMERCIAL: "Comercial",
  SOPORTE: "Soporte",
}

const CLAVE_COLAPSADA = "crm_sidebar_colapsada"

type Destino = { to: string; label: string; icono: typeof Inbox; end?: boolean; contador?: number; soloAdmin?: boolean }

// Navegación: barra lateral en escritorio (colapsable a solo íconos, la
// elección se recuerda en el navegador) y barra inferior en el celular.
// Reglas que se conservan de las fases anteriores:
// - Recordatorios: el contador cuenta vencidos + fallidos (lo que pide una
//   acción HOY); los próximos no llevan contador. Va solo acá, no en el título
//   de la pestaña (ese cuenta no leídos: "te escribieron").
// - Seguimiento: prospectos para retomar.
// - Ajustes: solo el admin del CRM (el backend igual rechaza al resto).
function useDestinos(): Destino[] {
  const { user } = useAuth()
  const { data: summary } = useProgramadosSummary()
  const pendientesDeAccion = (summary?.vencidos ?? 0) + (summary?.fallidos ?? 0)
  const { data: seguimiento } = useSeguimientoContador()
  const paraRetomar = seguimiento?.pendientes ?? 0
  const destinos: Destino[] = [
    { to: "/", label: "Bandeja", icono: Inbox, end: true },
    { to: "/embudo", label: "Embudo", icono: Columns3 },
    { to: "/demos", label: "Demos", icono: CalendarClock },
    { to: "/seguimiento", label: "Seguimiento", icono: Repeat, contador: paraRetomar },
    { to: "/recordatorios", label: "Recordatorios", icono: Clock, contador: pendientesDeAccion },
  ]
  if (user?.crm_rol === "ADMIN_CRM") destinos.push({ to: "/clientes", label: "Clientes", icono: Users })
  if (user?.crm_rol === "ADMIN_CRM") destinos.push({ to: "/tablero", label: "Tablero", icono: BarChart3 })
  if (user?.crm_rol === "ADMIN_CRM") destinos.push({ to: "/ajustes", label: "Ajustes", icono: Settings })
  return destinos
}

function Contador({ n, className }: { n: number; className?: string }) {
  if (n <= 0) return null
  return (
    <span
      className={cn(
        "btn-brand inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-primary-foreground tabular-nums",
        className
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  )
}

function BarraLateral({ colapsada, onAlternar, onBuscar }: { colapsada: boolean; onAlternar: () => void; onBuscar: () => void }) {
  const destinos = useDestinos()
  const { user, logout } = useAuth()

  return (
    <aside
      className={cn(
        "glass hidden shrink-0 flex-col border-r border-border/70 transition-[width] duration-200 md:flex",
        colapsada ? "w-[60px]" : "w-[232px]"
      )}
    >
      <div className={cn("flex h-14 items-center gap-2.5 px-3", colapsada && "justify-center px-0")}>
        <span className="btn-brand grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-primary-foreground">W</span>
        {!colapsada && <span className="text-sm font-semibold tracking-tight">WAM CRM</span>}
      </div>

      <div className={cn("px-2.5 pb-2", colapsada && "px-2")}>
        <button
          type="button"
          onClick={onBuscar}
          title="Buscar (Cmd/Ctrl + K)"
          className={cn(
            "flex w-full items-center gap-2 rounded-lg border border-border bg-card/80 px-2.5 py-1.5 text-sm text-muted-foreground shadow-xs transition-colors hover:text-foreground",
            colapsada && "justify-center px-0"
          )}
        >
          <Search className="size-4 shrink-0" />
          {!colapsada && (
            <>
              <span className="flex-1 text-left">Buscar…</span>
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 text-[10px] font-medium">⌘K</kbd>
            </>
          )}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-2.5 py-1" aria-label="Principal">
        {destinos.map(({ to, label, icono: Icono, end, contador }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={colapsada ? label : undefined}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all",
                colapsada && "justify-center px-0",
                isActive
                  ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/8"
                  : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" />}
                <Icono className={cn("size-4 shrink-0", isActive && "text-primary")} />
                {!colapsada && <span className="flex-1">{label}</span>}
                {!colapsada && contador !== undefined && <Contador n={contador} />}
                {colapsada && contador ? (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary ring-2 ring-background" />
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className={cn("flex flex-col gap-2 border-t border-border/70 p-2.5", colapsada && "items-center p-2")}>
        <div className={cn("flex items-center", colapsada ? "flex-col gap-1" : "gap-0.5")}>
          <ThemeToggleButton />
          <SonidoButton />
          <NotificationsButton />
          <Button
            variant="ghost"
            size="icon"
            onClick={onAlternar}
            aria-label={colapsada ? "Expandir la barra lateral" : "Contraer la barra lateral"}
            className={cn(!colapsada && "ml-auto")}
          >
            {colapsada ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </Button>
        </div>
        {user && (
          <div className={cn("flex items-center gap-2.5 rounded-lg p-1", colapsada && "flex-col")}>
            <span
              className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground ring-1 ring-primary/15"
              title={colapsada ? `${user.username} · ${ROL_LABEL[user.crm_rol] ?? user.crm_rol}` : undefined}
            >
              {initialsFor(user.username)}
            </span>
            {!colapsada && (
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-medium">{user.username}</p>
                <p className="truncate text-xs text-muted-foreground">{ROL_LABEL[user.crm_rol] ?? user.crm_rol}</p>
              </div>
            )}
            <Button variant="ghost" size="icon" onClick={logout} aria-label="Salir" title="Salir">
              <LogOut className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </aside>
  )
}

// Celular: encabezado mínimo + barra inferior con los destinos.
function CabeceraMovil({ onBuscar }: { onBuscar: () => void }) {
  const { user } = useAuth()
  return (
      <header className="glass sticky top-0 z-30 flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3 py-2 md:hidden">
        <span className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="btn-brand grid size-6 place-items-center rounded-md text-[11px] font-bold text-primary-foreground">W</span>
          WAM CRM
        </span>
        {user && (
          <div className="flex items-center">
            <Button variant="ghost" size="icon" onClick={onBuscar} aria-label="Buscar">
              <Search className="size-4" />
            </Button>
            <ThemeToggleButton />
            <SonidoButton />
            <NotificationsButton />
          </div>
        )}
      </header>
  )
}

function NavInferior() {
  const destinos = useDestinos()
  return (
      <nav
        aria-label="Principal"
        className="glass flex shrink-0 items-stretch justify-around border-t border-border/70 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {destinos.map(({ to, label, icono: Icono, end, contador }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )
            }
          >
            <Icono className="size-5" />
            {label}
            {contador ? <Contador n={contador} className="absolute right-[22%] top-1" /> : null}
          </NavLink>
        ))}
      </nav>
  )
}

export function AppLayout() {
  // CRM Tanda 1a: una sola conexión en vivo para toda la app.
  useBandejaEnVivo()
  const [colapsada, setColapsada] = useState(() => localStorage.getItem(CLAVE_COLAPSADA) === "1")
  const [paletaAbierta, setPaletaAbierta] = useState(false)

  function alternar() {
    setColapsada((c) => {
      localStorage.setItem(CLAVE_COLAPSADA, c ? "0" : "1")
      return !c
    })
  }

  useEffect(() => {
    function alTeclear(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletaAbierta((a) => !a)
      }
    }
    window.addEventListener("keydown", alTeclear)
    return () => window.removeEventListener("keydown", alTeclear)
  }, [])

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      <BarraLateral colapsada={colapsada} onAlternar={alternar} onBuscar={() => setPaletaAbierta(true)} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <CabeceraMovil onBuscar={() => setPaletaAbierta(true)} />
        {/* Sin padding acá a propósito: la bandeja (y el hilo) usan el ancho y
            alto completos, cada una maneja su propio espaciado interno. */}
        <EnVivoAviso />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <Outlet />
        </main>
        <NavInferior />
      </div>
      <PaletaComandos abierta={paletaAbierta} onCambiar={setPaletaAbierta} />
    </div>
  )
}
