import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ProgramadoRow } from "@/components/leads/programado-row"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useProgramados } from "@/hooks/use-programados"
import type { LeadProgramado } from "@/lib/types"

type Scope = "mios" | "equipo"

// Fase 3.8, diseño aprobado: ruta propia y no una tab más de la bandeja.
// Las tabs de la bandeja filtran LEADS del segmento activo, así que un
// recordatorio de un cliente quedaría invisible estando en Prospectos —
// justo el problema que esta vista existe para resolver ("si están solo
// dentro de cada lead, nadie los ve").
//
// Arranca con los propios y tiene el filtro de equipo. No contradice el
// criterio compartido de la 2.11: ahí lo compartido era el estado de
// LECTURA de una conversación; un recordatorio tiene un dueño explícito.
export function RecordatoriosPage() {
  const [scope, setScope] = useState<Scope>("mios")
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useProgramados({
    scope: scope === "equipo" ? "equipo" : undefined,
    estados: ["PENDIENTE", "FALLIDO"],
  })

  // Tres grupos, en orden de urgencia: lo que no salió (pide acción
  // ahora), lo que venció sin que nadie lo mire, y lo que viene.
  const { fallidos, vencidos, proximos } = useMemo(() => {
    const rows = data?.results ?? []
    const porFecha = (a: LeadProgramado, b: LeadProgramado) => a.scheduled_at.localeCompare(b.scheduled_at)
    return {
      fallidos: rows.filter((r) => r.estado === "FALLIDO").sort(porFecha),
      vencidos: rows.filter((r) => r.estado === "PENDIENTE" && r.vencido).sort(porFecha),
      proximos: rows.filter((r) => r.estado === "PENDIENTE" && !r.vencido).sort(porFecha),
    }
  }, [data])

  const vacio = fallidos.length === 0 && vencidos.length === 0 && proximos.length === 0

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-y-auto">
      <div className="shrink-0 border-b border-border px-3 py-3">
        <h1 className="text-base font-semibold">Recordatorios</h1>
        <p className="text-xs text-muted-foreground">
          Recordatorios internos y mensajes programados que todavía no se resolvieron.
        </p>
      </div>

      <div className="shrink-0 border-b border-border px-3 pt-2">
        <Tabs value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <TabsList variant="line" className="w-full">
            <TabsTrigger value="mios" className="flex-1 text-sm font-semibold">
              Míos
            </TabsTrigger>
            <TabsTrigger value="equipo" className="flex-1 text-sm font-semibold">
              Del equipo
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2 p-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <p>No se pudieron cargar los recordatorios.</p>
          <button type="button" onClick={() => refetch()} className="text-primary hover:underline">
            Reintentar
          </button>
        </div>
      ) : vacio ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          {scope === "mios"
            ? "No tenés recordatorios pendientes."
            : "El equipo no tiene recordatorios pendientes."}
        </p>
      ) : (
        <>
          <Grupo titulo="No salieron" rows={fallidos} onOpenLead={(id) => navigate(`/bandeja/${id}`)} />
          <Grupo titulo="Vencidos" rows={vencidos} onOpenLead={(id) => navigate(`/bandeja/${id}`)} />
          <Grupo titulo="Próximos" rows={proximos} onOpenLead={(id) => navigate(`/bandeja/${id}`)} />
        </>
      )}
    </div>
  )
}

function Grupo({
  titulo,
  rows,
  onOpenLead,
}: {
  titulo: string
  rows: LeadProgramado[]
  onOpenLead: (leadId: number) => void
}) {
  // Un grupo vacío no se dibuja: "No salieron (0)" es ruido permanente en
  // el caso normal, que es que no haya ninguno.
  if (rows.length === 0) return null
  return (
    <section>
      <h2 className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {titulo} ({rows.length})
      </h2>
      <div className="flex flex-col gap-2 p-3">
        {rows.map((programado) => (
          <ProgramadoRow key={programado.id} programado={programado} showLead onOpenLead={onOpenLead} />
        ))}
      </div>
    </section>
  )
}
