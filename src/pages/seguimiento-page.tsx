import { Clock, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  useDescartarSeguimiento,
  useEnviarLote,
  useLote,
  usePosponerSeguimiento,
  useQuitarDelLote,
  useSeguimiento,
} from "@/hooks/use-seguimiento"
import { apiErrorMessage } from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { formatRelativeTime } from "@/lib/lead-format"
import type { ItemLote, LoteDeHoy, Seguimiento } from "@/lib/types"

// CRM Tanda 5: prospectos para retomar hoy. Es una lista de trabajo: no manda nada. "Abrir" lleva al
// hilo, donde está el borrador del copiloto y, con la ventana cerrada, el selector de plantillas.
export function SeguimientoPage() {
  const { user } = useAuth()
  const esAdmin = user?.crm_rol === "ADMIN_CRM"
  const [todos, setTodos] = useState(false)
  const { data, isLoading, isError, refetch } = useSeguimiento(todos)

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-y-auto">
      <div className="shrink-0 border-b border-border px-3 py-3">
        <h1 className="text-base font-semibold">Seguimiento</h1>
        <p className="text-xs text-muted-foreground">
          Prospectos que conviene retomar: se callaron después de nuestro último mensaje, o hay una demo para
          confirmar o para seguir.
        </p>
      </div>
      {esAdmin && (
        <div className="shrink-0 border-b border-border px-3 pt-2">
          <Tabs value={todos ? "todos" : "mios"} onValueChange={(v) => setTodos(v === "todos")}>
            <TabsList variant="line" className="w-full">
              <TabsTrigger value="mios" className="flex-1 text-sm font-semibold">
                Míos
              </TabsTrigger>
              <TabsTrigger value="todos" className="flex-1 text-sm font-semibold">
                De todo el equipo
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}
      {esAdmin && <LoteDeHoyBloque />}
      <div className="flex flex-col gap-2 p-3">
        {isLoading && (
          <>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </>
        )}
        {isError && (
          <p className="text-sm text-destructive">
            No se pudo cargar.{" "}
            <button type="button" className="underline" onClick={() => refetch()}>
              Reintentar
            </button>
          </p>
        )}
        {data?.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">No hay nadie para retomar ahora. 🎉</p>
        )}
        {data?.map((fila) => (
          <FilaSeguimiento key={fila.id} fila={fila} mostrarDueno={todos} />
        ))}
      </div>
    </div>
  )
}

function textoDeVentana(minutos: number): { texto: string; urgente: boolean } {
  if (minutos <= 0) return { texto: "Ventana cerrada: hace falta una plantilla", urgente: false }
  if (minutos < 120) return { texto: `La ventana cierra en ${minutos} min`, urgente: true }
  return { texto: `La ventana cierra en ${Math.round(minutos / 60)} h`, urgente: false }
}

function FilaSeguimiento({ fila, mostrarDueno }: { fila: Seguimiento; mostrarDueno: boolean }) {
  const navigate = useNavigate()
  const posponer = usePosponerSeguimiento()
  const descartar = useDescartarSeguimiento()
  const ventana = textoDeVentana(fila.ventana)
  const error = posponer.error ?? descartar.error
  const ocupado = posponer.isPending || descartar.isPending

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {fila.lead_nombre}
            {fila.empresa && <span className="font-normal text-muted-foreground"> · {fila.empresa}</span>}
          </p>
          <p className="text-xs text-muted-foreground">
            {fila.motivo_label}
            {fila.motivo === "SE_CALLO" && fila.intento > 1 ? ` · intento ${fila.intento}` : ""}
            {" · hace "}
            {formatRelativeTime(fila.created_at)}
            {mostrarDueno && fila.dueno_nombre ? ` · ${fila.dueno_nombre}` : ""}
          </p>
        </div>
        <span
          className={`flex shrink-0 items-center gap-1 text-[11px] ${ventana.urgente ? "font-medium text-amber-700" : "text-muted-foreground"}`}
        >
          <Clock className="h-3 w-3" />
          {ventana.texto}
        </span>
      </div>
      {fila.auto_estado === "ENVIADO" && (
        <p className="mt-2 rounded-md bg-accent px-2 py-1 text-xs">
          Retomado automáticamente{fila.auto_enviado_at ? ` hace ${formatRelativeTime(fila.auto_enviado_at)}` : ""}. Si contesta, lo atiende el agente.
        </p>
      )}
      {fila.sugerir_perder && (
        <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">
          Ya se lo retomó varias veces sin respuesta: conviene darlo por perdido (con motivo) desde el hilo.
        </p>
      )}
      {fila.sugerencia ? (
        <p className="mt-2 text-xs text-foreground">
          <span className="font-medium">Copiloto: {fila.sugerencia.proximo_paso_label}.</span> {fila.sugerencia.resumen}
          {fila.sugerencia.tiene_borrador ? " (hay un borrador)" : ""}
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Sin sugerencia del copiloto todavía.</p>
      )}
      {error && <p className="mt-2 text-xs text-destructive">{apiErrorMessage(error, "No se pudo.")}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button size="xs" onClick={() => navigate(`/bandeja/${fila.lead_id}`)}>
          Abrir
        </Button>
        {([1, 3, 7] as const).map((dias) => (
          <Button
            key={dias}
            size="xs"
            variant="outline"
            disabled={ocupado}
            onClick={() => posponer.mutate({ id: fila.id, dias })}
          >
            {dias === 1 ? "Mañana" : `En ${dias} días`}
          </Button>
        ))}
        <Button size="xs" variant="ghost" disabled={ocupado} onClick={() => descartar.mutate(fila.id)}>
          {descartar.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
          Descartar
        </Button>
      </div>
    </div>
  )
}

// CRM Tanda 7 (solo admin): el lote de hoy de seguimientos por plantilla. En modo "con aprobación" no sale nada
// hasta que se aprieta "Enviar el lote"; cada uno se puede sacar antes.
function LoteDeHoyBloque() {
  const { data } = useLote(true)
  const enviar = useEnviarLote()
  const quitar = useQuitarDelLote()
  const [confirmando, setConfirmando] = useState(false)
  if (!data || (!data.activa && data.items.length === 0)) return null
  const enLote = data.items.filter((i) => i.estado === "EN_LOTE")
  const listos = enLote.filter((i) => !i.problema)
  return (
    <div className="shrink-0 border-b border-border bg-card/40 px-3 py-3">
      <p className="text-sm font-semibold">Lote de hoy</p>
      <p className="text-xs text-muted-foreground">{resumenLote(data)}</p>
      {!data.activa && <p className="mt-1 text-xs text-muted-foreground">Los seguimientos automáticos están apagados (Ajustes).</p>}
      <div className="mt-2 flex flex-col gap-1.5">
        {data.items.length === 0 && <p className="text-xs text-muted-foreground">Hoy no hay nadie en el lote.</p>}
        {data.items.map((item) => (
          <ItemDelLote key={item.id} item={item} quitando={quitar.isPending} onQuitar={() => quitar.mutate(item.id)} />
        ))}
      </div>
      {(enviar.isError || quitar.isError) && (
        <p className="mt-2 text-xs text-destructive">{apiErrorMessage(enviar.error ?? quitar.error, "No se pudo.")}</p>
      )}
      {data.activa && listos.length > 0 && (
        <div className="mt-2.5">
          {confirmando ? (
            <div className="flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-2.5 text-xs">
              <p>Se mandan {listos.length} plantilla(s) por WhatsApp ahora, hasta el tope del día. ¿Enviar?</p>
              <div className="flex gap-2">
                <Button
                  size="xs"
                  disabled={enviar.isPending}
                  onClick={() => enviar.mutate(undefined, { onSettled: () => setConfirmando(false) })}
                >
                  {enviar.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                  Sí, enviar
                </Button>
                <Button size="xs" variant="ghost" disabled={enviar.isPending} onClick={() => setConfirmando(false)}>
                  No
                </Button>
              </div>
            </div>
          ) : (
            <Button size="xs" disabled={!data.en_horario} onClick={() => setConfirmando(true)}>
              Enviar el lote
            </Button>
          )}
          {!data.en_horario && <p className="mt-1 text-xs text-muted-foreground">Fuera del horario de envío: se manda de lunes a viernes dentro del horario de Ajustes.</p>}
        </div>
      )}
    </div>
  )
}

function resumenLote(d: LoteDeHoy): string {
  const modo = d.modo === "AUTOMATICO" ? "Automático" : "Con aprobación"
  return `${modo} · enviadas hoy ${d.enviadas_hoy} de ${d.tope_dia} · este mes ${d.enviadas_mes} de ${d.tope_mes}`
}

const ESTADO_LOTE: Record<ItemLote["estado"], string> = {
  EN_LOTE: "En el lote",
  QUITADO: "Quitado",
  ENVIADO: "Enviado",
  FALLO: "Falló",
}

function ItemDelLote({ item, quitando, onQuitar }: { item: ItemLote; quitando: boolean; onQuitar: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-card p-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">
            {item.lead_nombre} <span className="font-normal text-muted-foreground">· {item.motivo_label}</span>
          </p>
          {item.vista_previa && <p className="mt-0.5 text-xs text-muted-foreground">“{item.vista_previa}”</p>}
          {item.problema && <p className="mt-0.5 text-xs text-amber-800">{item.problema}</p>}
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">{ESTADO_LOTE[item.estado]}</span>
        {item.estado === "EN_LOTE" && (
          <Button size="xs" variant="ghost" disabled={quitando} onClick={onQuitar}>
            Quitar
          </Button>
        )}
      </div>
    </div>
  )
}
