import { Loader2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Segmentado } from "@/components/ui/segmentado"
import { Skeleton } from "@/components/ui/skeleton"
import { useGuardarAjustes } from "@/hooks/use-ajustes"
import { useCalidadAgente } from "@/hooks/use-agente"
import { useTablero } from "@/hooks/use-tablero"
import { useAuth } from "@/lib/auth-context"
import { origenLabel, stageLabel } from "@/lib/lead-format"
import type { CalidadAgente } from "@/lib/agente-api"
import type { Tablero } from "@/lib/tablero-api"
import type { LeadStage } from "@/lib/types"

// CRM Tanda 6 (entrega B): números del negocio en una pantalla, solo para el
// admin. Solo lectura: nada de acá cambia datos.

function duracion(min: number | null): string {
  if (min === null) return "—"
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.split("-")
  return `${dia}/${mes}`
}

function Numero({ titulo, valor, pie }: { titulo: string; valor: string | number; pie?: string }) {
  return (
    <Card className="gap-1 p-4">
      <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
      <p className="text-2xl font-semibold tracking-tight tabular-nums">{valor}</p>
      {pie && <p className="text-xs text-muted-foreground">{pie}</p>}
    </Card>
  )
}

function Seccion({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <Card className="gap-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">{titulo}</h2>
        {nota && <p className="text-xs text-muted-foreground">{nota}</p>}
      </div>
      {children}
    </Card>
  )
}

function Barra({ etiqueta, valor, maximo, extra }: { etiqueta: string; valor: number; maximo: number; extra?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-36 shrink-0 truncate text-muted-foreground" title={etiqueta}>{etiqueta}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className="btn-brand h-full rounded-full" style={{ width: `${maximo ? Math.max(2, (valor / maximo) * 100) : 0}%` }} />
      </div>
      <span className="w-24 shrink-0 text-right tabular-nums">
        {valor}
        {extra && <span className="text-xs text-muted-foreground"> {extra}</span>}
      </span>
    </div>
  )
}

function Semanas({ filas, claves }: { filas: Tablero["demos"]["por_semana"]; claves: { clave: string; label: string }[] }) {
  if (!filas.length) return <p className="text-sm text-muted-foreground">Sin datos en el período.</p>
  const maximo = Math.max(...filas.map((f) => claves.reduce((s, c) => s + Number(f[c.clave] ?? 0), 0)), 1)
  return (
    <div className="flex flex-col gap-1.5">
      {filas.map((f) => {
        const total = claves.reduce((s, c) => s + Number(f[c.clave] ?? 0), 0)
        return (
          <div key={f.semana} className="flex items-center gap-3 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">sem. {fechaCorta(f.semana)}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="btn-brand h-full rounded-full" style={{ width: `${Math.max(2, (total / maximo) * 100)}%` }} />
            </div>
            <span className="w-56 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              <span className="text-sm text-foreground">{total}</span>
              {" · "}
              {claves.map((c) => `${Number(f[c.clave] ?? 0)} ${c.label}`).join(" · ")}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Contenido({ t }: { t: Tablero }) {
  const origenes = Object.entries(t.consultas.por_origen).sort((a, b) => b[1] - a[1])
  const maxOrigen = Math.max(...origenes.map(([, n]) => n), 1)
  const entradas = t.embudo.etapas
  const maxHoy = Math.max(...entradas.map((e) => e.hoy), 1)
  const nuevas = entradas.find((e) => e.etapa === "NEW")?.entraron_en_periodo ?? 0
  const demosHechas = t.demos.totales.hechas
  const cerrados = t.vendedores.reduce((s, v) => s + v.cerrados, 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero titulo="Consultas nuevas" valor={t.consultas.total} pie={`últimos ${t.dias} días`} />
        <Numero
          titulo="Primera respuesta (mediana)"
          valor={duracion(t.primera_respuesta.mediana_min)}
          pie={`el 90% antes de ${duracion(t.primera_respuesta.p90_min)} · horario hábil`}
        />
        <Numero
          titulo="Demos hechas"
          valor={demosHechas}
          pie={`${t.demos.totales.no_vino} no vino · ${t.demos.totales.sin_marcar} sin marcar`}
        />
        <Numero titulo="Cerrados (clientes)" valor={cerrados} pie="convertidos en el período" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Consultas por origen" nota="De dónde llegó cada consulta nueva.">
          {origenes.length === 0 && <p className="text-sm text-muted-foreground">Sin consultas en el período.</p>}
          {origenes.map(([o, n]) => (
            <Barra key={o} etiqueta={o === "SIN_DATO" ? "Sin dato" : origenLabel(o)} valor={n} maximo={maxOrigen} />
          ))}
          {t.consultas.por_campana.length > 0 && (
            <div className="mt-2 border-t border-border/70 pt-3">
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Campañas con más consultas</p>
              {t.consultas.por_campana.map((c) => (
                <Barra key={c.campana} etiqueta={c.campana} valor={c.consultas} maximo={t.consultas.por_campana[0].consultas} />
              ))}
            </div>
          )}
        </Seccion>

        <Seccion titulo="Consultas por semana" nota="Semana que empieza el lunes indicado.">
          <Semanas
            filas={t.consultas.por_semana as Tablero["demos"]["por_semana"]}
            claves={Object.keys(t.consultas.por_origen).map((o) => ({ clave: o, label: o === "SIN_DATO" ? "s/d" : origenLabel(o).toLowerCase() }))}
          />
        </Seccion>
      </div>

      <Seccion
        titulo="Embudo"
        nota={
          t.embudo.historial_desde
            ? `"Entraron" cuenta los prospectos que llegaron a cada etapa en el período. Hay historial desde el ${fechaCorta(t.embudo.historial_desde)}: antes de esa fecha los números quedan cortos.`
            : "Todavía no hay historial de cambios de etapa."
        }
      >
        {entradas.map((e) => (
          <Barra
            key={e.etapa}
            etiqueta={stageLabel(e.etapa as LeadStage)}
            valor={e.hoy}
            maximo={maxHoy}
            extra={`hoy · ${e.entraron_en_periodo} entraron${nuevas && e.etapa !== "NEW" ? ` (${Math.round((e.entraron_en_periodo / nuevas) * 100)}%)` : ""}`}
          />
        ))}
      </Seccion>

      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Primera respuesta" nota="Desde la primera consulta hasta que una persona contesta (el bot no cuenta). Solo horario hábil.">
          <p className="text-sm">
            Mediana <b>{duracion(t.primera_respuesta.mediana_min)}</b> · el 90% antes de <b>{duracion(t.primera_respuesta.p90_min)}</b>
          </p>
          <p className="text-xs text-muted-foreground">
            {t.primera_respuesta.cantidad} contestadas por una persona · {t.primera_respuesta.sin_respuesta_de_persona} sin respuesta de una persona
            (de {t.primera_respuesta.con_consulta} consultas)
          </p>
          {t.primera_respuesta.por_persona.map((p) => (
            <div key={p.usuario} className="flex items-center justify-between text-sm">
              <span>{p.usuario}</span>
              <span className="tabular-nums text-muted-foreground">
                {duracion(p.mediana_min)} <span className="text-xs">({p.cantidad})</span>
              </span>
            </div>
          ))}
        </Seccion>

        <Seccion titulo="Demos por semana" nota={`${t.demos.agendadas_a_futuro} agendadas a futuro.`}>
          <Semanas
            filas={t.demos.por_semana}
            claves={[
              { clave: "hechas", label: "hechas" },
              { clave: "no_vino", label: "no vino" },
              { clave: "sin_marcar", label: "sin marcar" },
              { clave: "canceladas", label: "canc." },
            ]}
          />
        </Seccion>
      </div>

      <Seccion titulo="Resultados por vendedor" nota="Según quién tiene asignada la conversación del prospecto.">
        {t.vendedores.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin actividad de vendedores en el período.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1 font-medium">Vendedor</th>
                  <th className="py-1 text-right font-medium">Atendidas</th>
                  <th className="py-1 text-right font-medium">Demos hechas</th>
                  <th className="py-1 text-right font-medium">No vino</th>
                  <th className="py-1 text-right font-medium">Cerrados</th>
                </tr>
              </thead>
              <tbody>
                {t.vendedores.map((v) => (
                  <tr key={v.usuario} className="border-t border-border/70 tabular-nums">
                    <td className="py-1.5">{v.usuario}</td>
                    <td className="py-1.5 text-right">{v.consultas_atendidas}</td>
                    <td className="py-1.5 text-right">{v.demos_hechas}</td>
                    <td className="py-1.5 text-right">{v.demos_no_vino}</td>
                    <td className="py-1.5 text-right">{v.cerrados}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>
    </div>
  )
}

const ESTADOS_AGENTE: { clave: keyof CalidadAgente["por_estado"]; label: string }[] = [
  { clave: "RESPONDIO", label: "Respondió" },
  { clave: "PASO_A_PERSONA", label: "Pasó a una persona" },
  { clave: "DESCARTADO", label: "Respuesta descartada por los controles" },
  { clave: "ERROR", label: "Falló" },
  { clave: "TOPE", label: "Frenado por un tope" },
]

const HERRAMIENTAS_AGENTE: Record<string, string> = {
  guardar_dato: "Guardó datos",
  ofrecer_horarios: "Ofreció horarios",
  agendar_demo: "Agendó demos",
  etiquetar: "Puso etiquetas",
  pasar_a_persona: "Pasó a una persona",
}

// CRM Tanda 3 (entrega D): apagar al agente desde acá, con confirmación. Volver a encenderlo es en Ajustes.
function ApagarAgente() {
  const guardar = useGuardarAjustes()
  const [confirmando, setConfirmando] = useState(false)
  if (!confirmando) {
    return (
      <Button size="sm" variant="outline" onClick={() => setConfirmando(true)}>
        Apagar agente
      </Button>
    )
  }
  return (
    <div className="flex items-center gap-2 text-sm">
      <span>¿Apagarlo? Deja de contestar ahora.</span>
      <Button size="sm" variant="destructive" disabled={guardar.isPending} onClick={() => guardar.mutate({ agente_activo: false })}>
        {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Sí, apagar
      </Button>
      <Button size="sm" variant="ghost" disabled={guardar.isPending} onClick={() => setConfirmando(false)}>
        No
      </Button>
    </div>
  )
}

// CRM Tanda 3 (entrega B): cómo le va al agente que conversa. Sirve para ver dónde
// falla y qué le falta a la ficha comercial. Solo lectura.
function AgenteCalidadSeccion({ dias }: { dias: number }) {
  const { data, isLoading, isError } = useCalidadAgente(dias)
  if (isLoading) return <Skeleton className="h-40 w-full" />
  if (isError || !data) return <p className="text-sm text-destructive">No se pudo cargar la calidad del agente.</p>
  const pasa = data.por_estado.PASO_A_PERSONA
  const maxEstado = Math.max(...ESTADOS_AGENTE.map((e) => data.por_estado[e.clave]), 1)
  const maxMotivo = Math.max(...data.pasos_a_persona_por_motivo.map((m) => m.cantidad), 1)
  const valoradas = data.valoraciones.bien + data.valoraciones.mal

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Agente que conversa</h2>
          <p className="text-sm text-muted-foreground">
            {data.agente_activo ? "Está encendido." : "Está apagado."} Últimos {data.dias} días.
          </p>
        </div>
        {data.agente_activo && <ApagarAgente />}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero titulo="Conversaciones atendidas" valor={data.conversaciones_atendidas} pie={`${data.turnos} turnos`} />
        <Numero
          titulo="Pasó a una persona"
          valor={pasa}
          pie={data.turnos ? `${Math.round((pasa / data.turnos) * 100)}% de los turnos` : undefined}
        />
        <Numero titulo="Demos agendadas por el agente" valor={data.demos_agendadas} />
        <Numero
          titulo="Marcadas bien / mal"
          valor={`${data.valoraciones.bien} / ${data.valoraciones.mal}`}
          pie={`${data.valoraciones.sin_valorar} respuestas sin marcar${valoradas ? "" : " todavía"}`}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Cómo terminó cada turno">
          <div className="flex flex-col gap-2">
            {ESTADOS_AGENTE.map((e) => (
              <Barra key={e.clave} etiqueta={e.label} valor={data.por_estado[e.clave]} maximo={maxEstado} />
            ))}
          </div>
        </Seccion>
        <Seccion titulo="Por qué pasó a una persona" nota="Lo que más se repite es lo que le falta a la ficha comercial.">
          {data.pasos_a_persona_por_motivo.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no pasó ninguno.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {data.pasos_a_persona_por_motivo.map((m) => (
                <Barra key={m.motivo} etiqueta={m.descripcion} valor={m.cantidad} maximo={maxMotivo} />
              ))}
            </div>
          )}
        </Seccion>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Seccion titulo="Qué hizo" nota="Cantidad de veces que usó cada acción.">
          {Object.keys(data.herramientas).length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin acciones todavía.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {Object.entries(data.herramientas).map(([h, n]) => (
                <li key={h} className="flex justify-between">
                  <span className="text-muted-foreground">{HERRAMIENTAS_AGENTE[h] ?? h}</span>
                  <span className="tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <Seccion titulo="Gasto">
          <ul className="flex flex-col gap-1 text-sm">
            <li className="flex justify-between"><span className="text-muted-foreground">En el período</span><span className="tabular-nums">USD {data.gasto_periodo_usd}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">En el mes (tope USD {data.tope_mensual_usd})</span><span className="tabular-nums">USD {data.gasto_mes_usd}</span></li>
            <li className="flex justify-between"><span className="text-muted-foreground">Llamadas hoy (tope {data.max_llamadas_dia})</span><span className="tabular-nums">{data.llamadas_hoy}</span></li>
          </ul>
        </Seccion>
      </div>
      <Seccion titulo="Últimas respuestas marcadas mal" nota="Cada una dice qué falló: es la lista de cosas para corregir en la ficha.">
        {data.ultimas_malas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ninguna marcada mal.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.ultimas_malas.map((m) => (
              <li key={m.turno_id} className="rounded-md border border-border p-2 text-sm">
                <p className="text-xs text-muted-foreground">
                  {m.lead} · {new Date(m.fecha).toLocaleDateString("es-AR")}
                  {m.por ? ` · marcó ${m.por}` : ""}
                </p>
                <p className="whitespace-pre-wrap">{m.texto || "(sin texto)"}</p>
                {m.nota && <p className="mt-1 text-xs text-muted-foreground">Qué falló: {m.nota}</p>}
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  )
}

export function TableroPage() {
  const { user } = useAuth()
  const [dias, setDias] = useState("30")
  const { data, isLoading, isError } = useTablero(Number(dias))

  if (user && user.crm_rol !== "ADMIN_CRM") {
    return <p className="p-6 text-sm text-muted-foreground">El Tablero es solo para el administrador del CRM.</p>
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Tablero</h1>
            <p className="text-sm text-muted-foreground">Cómo viene el negocio. Solo lectura.</p>
          </div>
          <Segmentado
            aria-label="Período"
            value={dias}
            onChange={setDias}
            opciones={[
              { value: "7", label: "7 días" },
              { value: "30", label: "30 días" },
              { value: "90", label: "90 días" },
            ]}
          />
        </div>
        {isLoading && <Skeleton className="h-64 w-full" />}
        {isError && <p className="text-sm text-destructive">No se pudo cargar el Tablero.</p>}
        {data && <Contenido t={data} />}
        <AgenteCalidadSeccion dias={Number(dias)} />
      </div>
    </div>
  )
}
