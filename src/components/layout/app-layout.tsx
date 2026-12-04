import { NavLink, Outlet } from "react-router-dom"
import { EnVivoAviso } from "@/components/layout/en-vivo-aviso"
import { NotificationsButton } from "@/components/layout/notifications-button"
import { SonidoButton } from "@/components/layout/sonido-button"
import { ThemeToggleButton } from "@/components/layout/theme-toggle-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useBandejaEnVivo } from "@/hooks/use-bandeja-en-vivo"
import { useProgramadosSummary } from "@/hooks/use-programados"
import { useSeguimientoContador } from "@/hooks/use-seguimiento"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

const ROL_LABEL: Record<string, string> = {
  ADMIN_CRM: "Admin CRM",
  COMERCIAL: "Comercial",
  SOPORTE: "Soporte",
}

// Fase 2.12, decisión aprobada: links de texto, no un sidebar — el primer
// elemento de navegación real de la app (hasta acá el header solo tenía
// logo/notificaciones/usuario). La Fase 3.8 sumó el tercero; tres siguen
// entrando bien y un sidebar seguiría siendo over-engineering.
function NavLinks() {
  // CRM Tanda 2: "Ajustes" solo lo ve el admin del CRM (el backend igual rechaza al resto).
  const { user } = useAuth()
  // Fase 3.8, decisión de Walter: el badge va SOLO acá, no en el título de
  // la pestaña. El título cuenta no leídos (Fase 2.11) y eso significa "te
  // escribieron", un evento externo y urgente; un recordatorio es
  // autoimpuesto y ya avisó por push cuando venció. Mezclarlos en el mismo
  // contador borraría esa diferencia.
  const { data: summary } = useProgramadosSummary()
  // Vencidos + fallidos: lo que pide una acción HOY. Los próximos no
  // llevan badge — que falten tres para el jueves no es una alerta.
  const pendientesDeAccion = (summary?.vencidos ?? 0) + (summary?.fallidos ?? 0)
  // CRM Tanda 5: prospectos para retomar.
  const { data: seguimiento } = useSeguimientoContador()
  const paraRetomar = seguimiento?.pendientes ?? 0

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-all",
      isActive
        ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/8"
        : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
    )
  return (
    <nav className="flex items-center gap-0.5 rounded-full bg-muted/70 p-0.5">
      <NavLink to="/" end className={linkClass}>
        Bandeja
      </NavLink>
      <NavLink to="/demos" className={linkClass}>
        Demos
      </NavLink>
      <NavLink to="/seguimiento" className={linkClass}>
        Seguimiento
        {paraRetomar > 0 && <Badge className="h-4 min-w-4 px-1 text-[10px] tabular-nums">{paraRetomar}</Badge>}
      </NavLink>
      <NavLink to="/recordatorios" className={linkClass}>
        Recordatorios
        {pendientesDeAccion > 0 && (
          <Badge className="h-4 min-w-4 px-1 text-[10px] tabular-nums">{pendientesDeAccion}</Badge>
        )}
      </NavLink>
      {user?.crm_rol === "ADMIN_CRM" && (
        <NavLink to="/ajustes" className={linkClass}>
          Ajustes
        </NavLink>
      )}
    </nav>
  )
}

export function AppLayout() {
  const { user, logout } = useAuth()
  // CRM Tanda 1a: una sola conexión en vivo para toda la app.
  useBandejaEnVivo()

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="glass sticky top-0 z-30 flex shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span className="btn-brand grid size-6 place-items-center rounded-md text-[11px] font-bold text-primary-foreground">W</span>
            WAM CRM
          </span>
          <NavLinks />
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <SonidoButton />
            <NotificationsButton />
            <div className="text-right leading-tight">
              <p className="text-sm font-medium">{user.username}</p>
              <p className="text-xs text-muted-foreground">{ROL_LABEL[user.crm_rol] ?? user.crm_rol}</p>
            </div>
            <Button variant="outline" size="sm" onClick={logout}>
              Salir
            </Button>
          </div>
        )}
      </header>
      {/* Sin padding acá a propósito: la bandeja (y el hilo, en la 2.2) usan
          el ancho y alto completos, cada una maneja su propio espaciado interno. */}
      <EnVivoAviso />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>
    </div>
  )
}
