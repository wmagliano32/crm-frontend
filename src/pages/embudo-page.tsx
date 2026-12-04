import { Search } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { MarkLostDialog } from "@/components/leads/mark-lost-dialog"
import { Input } from "@/components/ui/input"
import { Interruptor } from "@/components/ui/interruptor"
import { SelectNative } from "@/components/ui/select-native"
import { Skeleton } from "@/components/ui/skeleton"
import { useMoverEtapa } from "@/hooks/use-embudo"
import { useAllScopeLeads } from "@/hooks/use-leads"
import { useAuth } from "@/lib/auth-context"
import {
  displayNameFor,
  formatRelativeTime,
  initialsFor,
  ORIGENES,
  origenLabel,
  stageColorClass,
  stageLabel,
} from "@/lib/lead-format"
import type { Lead, LeadStage } from "@/lib/types"
import { cn } from "@/lib/utils"

// Orden de izquierda a derecha: el camino de una consulta y, al final, los que salieron.
const COLUMNAS: LeadStage[] = ["NEW", "QUALIFY", "PITCH", "SCHEDULING", "BOOKED", "HANDOFF", "CLOSED", "OPTED_OUT"]

function Tarjeta({
  lead,
  onAbrir,
  onMover,
}: {
  lead: Lead
  onAbrir: () => void
  onMover: (stage: LeadStage) => void
}) {
  const nombre = displayNameFor(lead)
  const actividad = lead.last_message_at ?? lead.created_at
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", String(lead.id))
        e.dataTransfer.effectAllowed = "move"
      }}
      onClick={onAbrir}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onAbrir()
      }}
      className="group relative flex cursor-grab flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left shadow-xs transition-all hover:-translate-y-px hover:shadow-md active:cursor-grabbing"
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ring-2 ring-card",
            stageColorClass(lead.stage)
          )}
          aria-hidden
        >
          {initialsFor(nombre)}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className={cn("truncate text-sm", lead.unread ? "font-bold" : "font-medium")}>{nombre}</p>
          {lead.company && <p className="truncate text-xs text-muted-foreground">{lead.company}</p>}
        </div>
        {lead.unread && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" aria-label="Sin leer" />}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span className="tabular-nums">hace {formatRelativeTime(actividad)}</span>
        {lead.origen && <span>· {origenLabel(lead.origen)}</span>}
        {lead.assigned_to_name && (
          <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 font-medium text-accent-foreground">
            {lead.assigned_to_name.split(" ")[0]}
          </span>
        )}
      </div>
      {/* Pantallas táctiles: arrastrar no anda, se mueve con este selector. */}
      <div className="md:hidden" onClick={(e) => e.stopPropagation()}>
        <SelectNative
          aria-label={`Mover a otra etapa: ${nombre}`}
          value={lead.stage}
          onChange={(e) => onMover(e.target.value as LeadStage)}
          className="h-7 text-xs"
        >
          {COLUMNAS.map((c) => (
            <option key={c} value={c}>
              {stageLabel(c)}
            </option>
          ))}
        </SelectNative>
      </div>
    </div>
  )
}

export function EmbudoPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useAllScopeLeads("")
  const mover = useMoverEtapa()
  const [texto, setTexto] = useState("")
  const [soloMios, setSoloMios] = useState(false)
  const [origen, setOrigen] = useState("")
  const [verClientes, setVerClientes] = useState(false)
  const [perdiendo, setPerdiendo] = useState<number | null>(null)
  const [columnaSobre, setColumnaSobre] = useState<LeadStage | null>(null)

  const porColumna = useMemo(() => {
    const q = texto.trim().toLowerCase()
    const grupos = Object.fromEntries(COLUMNAS.map((c) => [c, [] as Lead[]])) as Record<LeadStage, Lead[]>
    for (const lead of data?.results ?? []) {
      if (!verClientes && lead.es_cliente) continue
      if (soloMios && lead.assigned_to_id !== user?.id) continue
      if (origen && lead.origen !== origen) continue
      if (q && ![lead.name, lead.phone_e164, lead.company].some((v) => (v ?? "").toLowerCase().includes(q))) continue
      grupos[lead.stage]?.push(lead)
    }
    // Lo más reciente arriba.
    for (const c of COLUMNAS) {
      grupos[c].sort((a, b) => (b.last_message_at ?? b.created_at).localeCompare(a.last_message_at ?? a.created_at))
    }
    return grupos
  }, [data, texto, soloMios, origen, verClientes, user?.id])

  function pedirMover(lead: Lead, stage: LeadStage) {
    if (stage === lead.stage) return
    // Cerrar pide el motivo (es obligatorio): se usa el mismo formulario de "Marcar como perdido".
    if (stage === "CLOSED") {
      setPerdiendo(lead.id)
      return
    }
    mover.mutate({ leadId: lead.id, stage })
  }

  function alSoltar(stage: LeadStage, e: React.DragEvent) {
    e.preventDefault()
    setColumnaSobre(null)
    const id = Number(e.dataTransfer.getData("text/plain"))
    const lead = data?.results.find((l) => l.id === id)
    if (lead) pedirMover(lead, stage)
  }

  const total = COLUMNAS.reduce((n, c) => n + porColumna[c].length, 0)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-3">
        <div className="mr-auto">
          <h1 className="text-base font-semibold tracking-tight">Embudo</h1>
          <p className="text-xs text-muted-foreground">
            {total} prospectos · arrastrá una tarjeta para cambiar de etapa
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar…" className="h-9 w-44 pl-8" />
        </div>
        <SelectNative value={origen} onChange={(e) => setOrigen(e.target.value)} className="h-9 w-36" aria-label="Origen">
          <option value="">Todos los orígenes</option>
          {ORIGENES.map((o) => (
            <option key={o} value={o}>
              {origenLabel(o)}
            </option>
          ))}
        </SelectNative>
        <label className="flex items-center gap-2 text-sm">
          <Interruptor checked={soloMios} onCheckedChange={setSoloMios} />
          Solo míos
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Interruptor checked={verClientes} onCheckedChange={setVerClientes} />
          Ver clientes
        </label>
      </div>

      {isLoading ? (
        <div className="flex gap-3 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-64 shrink-0" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <p>No se pudo cargar el embudo.</p>
          <button type="button" onClick={() => refetch()} className="text-primary hover:underline">
            Reintentar
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto p-4">
          {COLUMNAS.map((etapa) => {
            const leads = porColumna[etapa]
            return (
              <section
                key={etapa}
                onDragOver={(e) => {
                  e.preventDefault()
                  setColumnaSobre(etapa)
                }}
                onDragLeave={() => setColumnaSobre((c) => (c === etapa ? null : c))}
                onDrop={(e) => alSoltar(etapa, e)}
                className={cn(
                  "flex w-72 shrink-0 flex-col rounded-2xl border bg-muted/40 transition-colors",
                  columnaSobre === etapa ? "border-primary/50 bg-accent/50" : "border-border"
                )}
              >
                <header className="flex items-center gap-2 px-3 py-2.5">
                  <span className={cn("size-2.5 rounded-full", stageColorClass(etapa))} />
                  <h2 className="text-sm font-semibold tracking-tight">{stageLabel(etapa)}</h2>
                  <span className="ml-auto rounded-full bg-card px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground shadow-xs">
                    {leads.length}
                  </span>
                </header>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
                  {leads.length === 0 && (
                    <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                      Sin prospectos acá
                    </p>
                  )}
                  {leads.map((lead) => (
                    <Tarjeta
                      key={lead.id}
                      lead={lead}
                      onAbrir={() => navigate(`/bandeja/${lead.id}`)}
                      onMover={(stage) => pedirMover(lead, stage)}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {mover.isError && (
        <p className="shrink-0 border-t border-border px-4 py-2 text-sm text-destructive">
          No se pudo cambiar la etapa. Volvió a donde estaba.
        </p>
      )}

      {perdiendo !== null && (
        <MarkLostDialog leadId={perdiendo} open onOpenChange={(abierto) => !abierto && setPerdiendo(null)} />
      )}
    </div>
  )
}
