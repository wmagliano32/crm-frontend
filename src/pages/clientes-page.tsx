import { Loader2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientesParaEscribir, useEnviarAClientes, usePreviaClientes } from "@/hooks/use-clientes-envios"
import { apiErrorMessage } from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { formatRelativeTime } from "@/lib/lead-format"
import type { ClienteParaEscribir, PlantillaCliente, PreviaClientes, ResultadoEnvioClientes } from "@/lib/types"

// CRM Tanda 8a (solo admin): escribirle a clientes con una plantilla aprobada por Meta. Se elige a quiénes y con
// cuál plantilla, se ve el mensaje que va a recibir cada uno y recién ahí se aprueba el envío. Nada sale solo.
export function ClientesPage() {
  const { user } = useAuth()
  if (user?.crm_rol !== "ADMIN_CRM") {
    return <p className="p-6 text-sm text-muted-foreground">Esta pantalla es solo para el admin del CRM.</p>
  }
  return <ClientesContenido />
}

function ClientesContenido() {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useClientesParaEscribir()
  const previa = usePreviaClientes()
  const enviar = useEnviarAClientes()
  const [busqueda, setBusqueda] = useState("")
  const [elegidos, setElegidos] = useState<number[]>([])
  const [plantilla, setPlantilla] = useState<PlantillaCliente | "">("")
  const [vista, setVista] = useState<PreviaClientes | null>(null)
  const [resultado, setResultado] = useState<ResultadoEnvioClientes | null>(null)

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const items = data?.items ?? []
    return q ? items.filter((c) => c.nombre.toLowerCase().includes(q) || c.telefono.includes(q)) : items
  }, [data, busqueda])

  if (isLoading) return <Skeleton className="m-4 h-40 w-full max-w-2xl" />
  if (isError || !data) {
    return (
      <p className="p-4 text-sm text-destructive">
        No se pudo cargar.{" "}
        <button type="button" className="underline" onClick={() => refetch()}>
          Reintentar
        </button>
      </p>
    )
  }

  const plantillaElegida = data.plantillas.find((p) => p.clave === plantilla)
  const alternar = (id: number, quiere: boolean) => {
    setVista(null)
    setResultado(null)
    setElegidos((actual) => (quiere ? [...actual.filter((x) => x !== id), id] : actual.filter((x) => x !== id)))
  }
  const puedeVerPrevia = !!plantillaElegida?.cargada && elegidos.length > 0
  const listos = vista?.items.filter((i) => !i.problema) ?? []

  const verPrevia = () => {
    if (!plantilla) return
    setResultado(null)
    previa.mutate({ plantilla, leadIds: elegidos }, { onSuccess: setVista })
  }
  const aprobar = () => {
    if (!plantilla) return
    enviar.mutate(
      { plantilla, leadIds: listos.map((i) => i.lead_id) },
      {
        onSuccess: (r) => {
          setResultado(r)
          setVista(null)
          setElegidos([])
        },
      }
    )
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-y-auto">
      <div className="shrink-0 border-b border-border px-3 py-3">
        <h1 className="text-base font-semibold">Clientes</h1>
        <p className="text-xs text-muted-foreground">
          Elegí a quiénes escribirles y con qué plantilla. Mirás el mensaje de cada uno y lo aprobás: nada sale solo.
          Como máximo un mensaje por cliente cada {data.dias_entre_envios} días.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Enviados hoy: {data.enviados_hoy} de {data.tope_dia}.
        </p>
        {!data.activo && (
          <p className="mt-1 rounded-md bg-accent px-2 py-1 text-xs">
            Los mensajes a clientes están apagados: se encienden en Ajustes.
          </p>
        )}
        {data.activo && data.no_se_puede_enviar_ahora && (
          <p className="mt-1 text-xs text-muted-foreground">{data.no_se_puede_enviar_ahora}</p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-b border-border px-3 py-3">
        <p className="text-sm font-medium">1. Plantilla</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {data.plantillas.map((p) => (
            <button
              key={p.clave}
              type="button"
              disabled={!p.cargada}
              onClick={() => {
                setPlantilla(p.clave)
                setVista(null)
                setResultado(null)
              }}
              className={`rounded-xl border p-2.5 text-left text-sm disabled:opacity-50 ${plantilla === p.clave ? "border-primary bg-accent" : "border-border"}`}
            >
              <span className="block font-medium">{p.etiqueta}</span>
              <span className="block text-xs text-muted-foreground">
                {p.cargada ? p.texto.replace("{1}", "(nombre)") : "Falta cargar el código en Ajustes."}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2 px-3 py-3">
        <p className="text-sm font-medium">2. Clientes ({elegidos.length} elegidos)</p>
        <Input placeholder="Buscar por nombre o teléfono" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        {data.items.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Todavía no hay clientes cargados.</p>}
        <div className="flex flex-col gap-1.5">
          {visibles.map((c) => (
            <FilaCliente
              key={c.lead_id}
              cliente={c}
              elegido={elegidos.includes(c.lead_id)}
              onElegir={(v) => alternar(c.lead_id, v)}
              onAbrir={() => navigate(`/bandeja/${c.lead_id}`)}
            />
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background px-3 py-3">
        {(previa.isError || enviar.isError) && (
          <p className="text-xs text-destructive">{apiErrorMessage(previa.error ?? enviar.error, "No se pudo.")}</p>
        )}
        {resultado && <ResumenEnvio resultado={resultado} />}
        {vista && (
          <div className="flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-2.5 text-xs">
            <p className="font-medium">Así lo va a recibir cada uno</p>
            <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
              {vista.items.map((i) => (
                <div key={i.lead_id} className="rounded-md bg-background/70 p-1.5">
                  <p className="font-medium">{i.nombre}</p>
                  {i.problema ? (
                    <p className="text-destructive">No se le manda: {i.problema}</p>
                  ) : (
                    <p className="text-muted-foreground">{i.texto}</p>
                  )}
                </div>
              ))}
            </div>
            {vista.no_se_puede_enviar_ahora && <p className="text-destructive">{vista.no_se_puede_enviar_ahora}</p>}
            {listos.length > 0 ? (
              <p>Se mandan {listos.length} mensaje(s) por WhatsApp ahora. ¿Enviar?</p>
            ) : (
              <p>Ninguno se puede enviar.</p>
            )}
            <div className="flex gap-2">
              <Button size="xs" disabled={enviar.isPending || listos.length === 0 || !!vista.no_se_puede_enviar_ahora} onClick={aprobar}>
                {enviar.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                Sí, enviar
              </Button>
              <Button size="xs" variant="ghost" disabled={enviar.isPending} onClick={() => setVista(null)}>
                Cancelar
              </Button>
            </div>
          </div>
        )}
        {!vista && (
          <Button size="sm" className="self-start" disabled={!puedeVerPrevia || previa.isPending} onClick={verPrevia}>
            {previa.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Ver el mensaje de cada uno
          </Button>
        )}
      </div>
    </div>
  )
}

function FilaCliente({
  cliente,
  elegido,
  onElegir,
  onAbrir,
}: {
  cliente: ClienteParaEscribir
  elegido: boolean
  onElegir: (v: boolean) => void
  onAbrir: () => void
}) {
  const bloqueado = !!cliente.problema
  return (
    <div className={`flex items-start gap-2 rounded-xl border p-2.5 ${elegido ? "border-primary bg-accent" : "border-border bg-card"}`}>
      <input
        type="checkbox"
        className="mt-1"
        checked={elegido}
        disabled={bloqueado}
        aria-label={`Elegir a ${cliente.nombre}`}
        onChange={(e) => onElegir(e.target.checked)}
      />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onAbrir} className="block max-w-full truncate text-left text-sm font-semibold hover:underline">
          {cliente.nombre}
        </button>
        <p className="text-xs text-muted-foreground">
          {cliente.ultimo_mensaje_del_cliente ? `Te escribió hace ${formatRelativeTime(cliente.ultimo_mensaje_del_cliente)}` : "Nunca te escribió"}
          {cliente.ultimo_envio_plantilla ? ` · última plantilla hace ${formatRelativeTime(cliente.ultimo_envio_plantilla)}` : ""}
        </p>
        {cliente.con_baja && <p className="text-xs text-destructive">Pidió que no lo contactemos.</p>}
        {!cliente.con_baja && bloqueado && <p className="text-xs text-amber-700">{cliente.problema}</p>}
      </div>
    </div>
  )
}

function ResumenEnvio({ resultado }: { resultado: ResultadoEnvioClientes }) {
  return (
    <div className="rounded-md bg-accent px-2 py-1.5 text-xs">
      <p>
        Enviados: {resultado.enviados}
        {resultado.fallaron > 0 ? ` · fallaron: ${resultado.fallaron} (revisá la plantilla en Ajustes)` : ""}
        {resultado.salteados.length > 0 ? ` · no se mandaron: ${resultado.salteados.length}` : ""}
      </p>
      {resultado.salteados.map((s) => (
        <p key={s.lead_id} className="text-muted-foreground">
          {s.motivo}
        </p>
      ))}
    </div>
  )
}
