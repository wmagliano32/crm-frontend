import { Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Campo as CampoBase } from "@/components/ui/campo"
import { Input } from "@/components/ui/input"
import { FilaInterruptor, OpcionTarjeta } from "@/components/ui/interruptor"
import { SelectNative } from "@/components/ui/select-native"
import { Textarea } from "@/components/ui/textarea"
import {
  useAprobarFicha,
  useCalidadCopiloto,
  useFicha,
  useFichas,
  useGuardarFicha,
} from "@/hooks/use-copiloto"
import {
  useAjustes,
  useBorrarReglaOrigen,
  useGuardarAjustes,
  useGuardarReglaOrigen,
  useReglasOrigen,
} from "@/hooks/use-ajustes"
import { apiErrorMessage } from "@/lib/api-client"
import { useAuth } from "@/lib/auth-context"
import { ORIGENES, origenLabel } from "@/lib/lead-format"
import type { AjustesAgente, AjustesAutonomia, AjustesClientes, AjustesCrm, MotivoSeguimiento, OrigenLead, ReglaOrigen } from "@/lib/types"

// CRM Tanda 2: ajustes del CRM, solo para el admin. Qué recibe quien escribe por
// primera vez, el reparto de leads nuevos, la alarma por demora y las frases que
// identifican cada campaña. El backend rechaza (403) a quien no es admin; acá
// además no se le muestra nada.
export function AjustesPage() {
  const { user } = useAuth()
  if (user?.crm_rol !== "ADMIN_CRM") {
    return <p className="p-6 text-sm text-muted-foreground">Esta pantalla es solo para el admin del CRM.</p>
  }
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-8 p-4 md:p-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Ajustes del CRM</h1>
          <p className="text-sm text-muted-foreground">
            Cómo entran las consultas nuevas, quién las atiende y cuándo se avisa si tardan.
          </p>
        </div>
        <AjustesDeEntrada />
        <AgenteSeccion />
        <AutonomiaSeccion />
        <ClientesSeccion />
        <ReglasDeOrigen />
        <FichaComercialSeccion />
        <CalidadDelCopiloto />
      </div>
    </div>
  )
}

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{descripcion}</p>}
      </div>
      {children}
    </section>
  )
}

function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: React.ReactNode }) {
  return (
    <CampoBase htmlFor={id} etiqueta={etiqueta}>
      {children}
    </CampoBase>
  )
}

function AjustesDeEntrada() {
  const { data, isLoading, isError } = useAjustes()
  if (isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>
  if (isError || !data) return <p className="text-sm text-destructive">No se pudieron cargar los ajustes.</p>
  // key: si cambian en el servidor (otra persona guardó), el formulario arranca de nuevo con lo guardado.
  return <FormularioAjustes key={data.updated_at} inicial={data} />
}

function FormularioAjustes({ inicial }: { inicial: AjustesCrm }) {
  const guardar = useGuardarAjustes()
  const [f, setF] = useState<Omit<AjustesCrm, "updated_at" | "copiloto_gastado_mes_usd" | "ficha_activa_version" | keyof AjustesAgente | keyof AjustesAutonomia | keyof AjustesClientes>>({
    reparto_activo: inicial.reparto_activo,
    modo_primer_contacto: inicial.modo_primer_contacto,
    texto_acuse: inicial.texto_acuse,
    alarma_activa: inicial.alarma_activa,
    alarma_minutos_dueno: inicial.alarma_minutos_dueno,
    alarma_minutos_admin: inicial.alarma_minutos_admin,
    alarma_hora_desde: inicial.alarma_hora_desde,
    alarma_hora_hasta: inicial.alarma_hora_hasta,
    alarma_max_horas: inicial.alarma_max_horas,
    copiloto_activo: inicial.copiloto_activo,
    copiloto_tope_mensual_usd: inicial.copiloto_tope_mensual_usd,
    copiloto_max_llamadas_dia: inicial.copiloto_max_llamadas_dia,
    seguimiento_activo: inicial.seguimiento_activo,
    seguimiento_dias_silencio: inicial.seguimiento_dias_silencio,
    seguimiento_max_dias: inicial.seguimiento_max_dias,
  })
  const cambiar = <K extends keyof typeof f>(campo: K, valor: (typeof f)[K]) => setF((prev) => ({ ...prev, [campo]: valor }))
  const numero = (valor: string) => (valor === "" ? 0 : Number(valor))
  const hayCambios = (Object.keys(f) as (keyof typeof f)[]).some((campo) => f[campo] !== inicial[campo])

  return (
    <>
      <Seccion titulo="Primer contacto" descripcion="Qué recibe quien escribe por primera vez y no es cliente.">
        <div role="radiogroup" aria-label="Primer contacto" className="flex flex-col gap-2">
          <OpcionTarjeta
            titulo="El bot contesta con su menú"
            descripcion="Como hasta ahora: opciones numeradas (cómo funciona, módulos, precios, demo)."
            seleccionada={f.modo_primer_contacto === "BOT"}
            onElegir={() => cambiar("modo_primer_contacto", "BOT")}
          />
          <OpcionTarjeta
            titulo="Un acuse corto y contesta una persona"
            descripcion="El bot se calla en esa conversación y el lead queda a cargo de quien le toque. Si tarda, salta la alarma."
            seleccionada={f.modo_primer_contacto === "ACUSE"}
            onElegir={() => cambiar("modo_primer_contacto", "ACUSE")}
          />
        </div>
        <Campo id="aj-acuse" etiqueta="Texto del acuse">
          <Textarea
            id="aj-acuse"
            value={f.texto_acuse}
            onChange={(e) => cambiar("texto_acuse", e.target.value)}
            rows={3}
            maxLength={600}
            disabled={f.modo_primer_contacto !== "ACUSE"}
          />
        </Campo>
      </Seccion>

      <Seccion
        titulo="Reparto"
        descripcion="Cada prospecto nuevo se le asigna por turno a un comercial activo (ni el admin ni soporte entran en el turno). Asignar no calla al bot."
      >
        <FilaInterruptor titulo="Repartir los leads nuevos por turno" checked={f.reparto_activo} onCheckedChange={(v) => cambiar("reparto_activo", v)} />
      </Seccion>

      <Seccion
        titulo="Alarma por demora"
        descripcion="Avisa cuando un prospecto escribió y nadie del equipo le contestó. Cuenta solo minutos hábiles: de lunes a viernes, dentro del horario."
      >
        <FilaInterruptor titulo="Avisar por demora" checked={f.alarma_activa} onCheckedChange={(v) => cambiar("alarma_activa", v)} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Campo id="aj-dueno" etiqueta="Avisar al dueño (min)">
            <Input id="aj-dueno" type="number" min={1} value={f.alarma_minutos_dueno} onChange={(e) => cambiar("alarma_minutos_dueno", numero(e.target.value))} />
          </Campo>
          <Campo id="aj-admin" etiqueta="Avisar al admin (min)">
            <Input id="aj-admin" type="number" min={1} value={f.alarma_minutos_admin} onChange={(e) => cambiar("alarma_minutos_admin", numero(e.target.value))} />
          </Campo>
          <Campo id="aj-desde" etiqueta="Horario desde (h)">
            <Input id="aj-desde" type="number" min={0} max={23} value={f.alarma_hora_desde} onChange={(e) => cambiar("alarma_hora_desde", numero(e.target.value))} />
          </Campo>
          <Campo id="aj-hasta" etiqueta="Horario hasta (h)">
            <Input id="aj-hasta" type="number" min={1} max={24} value={f.alarma_hora_hasta} onChange={(e) => cambiar("alarma_hora_hasta", numero(e.target.value))} />
          </Campo>
        </div>
        <Campo id="aj-max" etiqueta="No avisar por mensajes de más de (horas)">
          <Input id="aj-max" type="number" min={1} className="max-w-40" value={f.alarma_max_horas} onChange={(e) => cambiar("alarma_max_horas", numero(e.target.value))} />
        </Campo>
      </Seccion>

      <Seccion
        titulo="Seguimiento"
        descripcion="Arma la lista de prospectos para retomar (página Seguimiento) y avisa una vez por día hábil. Nunca manda mensajes."
      >
        <FilaInterruptor titulo="Seguimiento encendido" checked={f.seguimiento_activo} onCheckedChange={(v) => cambiar("seguimiento_activo", v)} />
        <div className="grid grid-cols-2 gap-3">
          <Campo id="aj-silencio" etiqueta="Se considera que se calló después de (días hábiles)">
            <Input id="aj-silencio" type="number" min={1} max={15} value={f.seguimiento_dias_silencio} onChange={(e) => cambiar("seguimiento_dias_silencio", numero(e.target.value))} />
          </Campo>
          <Campo id="aj-maxdias" etiqueta="No retomar mensajes de más de (días)">
            <Input id="aj-maxdias" type="number" min={3} max={120} value={f.seguimiento_max_dias} onChange={(e) => cambiar("seguimiento_max_dias", numero(e.target.value))} />
          </Campo>
        </div>
      </Seccion>

      <Seccion
        titulo="Copiloto del vendedor"
        descripcion="Lee cada conversación con un prospecto y le sugiere a quien atiende un resumen, el próximo paso y un borrador. Nunca manda nada solo. Solo funciona con una ficha comercial aprobada."
      >
        <FilaInterruptor titulo="Copiloto encendido" checked={f.copiloto_activo} onCheckedChange={(v) => cambiar("copiloto_activo", v)} />
        <div className="grid grid-cols-2 gap-3">
          <Campo id="aj-tope" etiqueta="Tope de gasto por mes (USD)">
            <Input
              id="aj-tope"
              type="number"
              min={0}
              step="1"
              value={f.copiloto_tope_mensual_usd}
              onChange={(e) => cambiar("copiloto_tope_mensual_usd", e.target.value)}
            />
          </Campo>
          <Campo id="aj-llamadas" etiqueta="Llamadas por día (máximo)">
            <Input
              id="aj-llamadas"
              type="number"
              min={1}
              value={f.copiloto_max_llamadas_dia}
              onChange={(e) => cambiar("copiloto_max_llamadas_dia", numero(e.target.value))}
            />
          </Campo>
        </div>
        <p className="text-xs text-muted-foreground">
          Gastado este mes: USD {inicial.copiloto_gastado_mes_usd}.{" "}
          {inicial.ficha_activa_version === null
            ? "Todavía no hay una ficha aprobada."
            : `Usa la ficha comercial v${inicial.ficha_activa_version}.`}
        </p>
      </Seccion>

      {guardar.isError && <p className="text-sm text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <div className="glass sticky bottom-0 -mx-1 flex items-center gap-3 rounded-xl border border-border/70 px-4 py-3 shadow-md">
        <Button onClick={() => guardar.mutate(f)} disabled={guardar.isPending || !hayCambios}>
          {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Guardar ajustes
        </Button>
        {hayCambios && <span className="text-xs text-muted-foreground">Hay cambios sin guardar.</span>}
        {guardar.isSuccess && !hayCambios && <span className="text-xs text-success">Guardado.</span>}
      </div>
    </>
  )
}

// CRM Tanda 3 (entrega D): el agente que conversa. El interruptor guarda al instante (no espera al botón de
// abajo) y al ENCENDER pide confirmación: desde ese momento contesta solo a prospectos reales.
function AgenteSeccion() {
  const { data } = useAjustes()
  if (!data) return null
  return <FormularioAgente key={data.updated_at} inicial={data} />
}

function FormularioAgente({ inicial }: { inicial: AjustesCrm }) {
  const guardar = useGuardarAjustes()
  const [confirmando, setConfirmando] = useState(false)
  const [tope, setTope] = useState(inicial.agente_tope_mensual_usd)
  const [llamadas, setLlamadas] = useState(String(inicial.agente_max_llamadas_dia))
  const [nuevas, setNuevas] = useState(inicial.agente_max_conversaciones_nuevas_dia === null ? "" : String(inicial.agente_max_conversaciones_nuevas_dia))
  const [soloFuera, setSoloFuera] = useState(inicial.agente_solo_fuera_de_horario)
  const bloqueo = inicial.agente_no_se_puede_encender
  const encendido = inicial.agente_activo
  const hayCambios =
    tope !== inicial.agente_tope_mensual_usd ||
    llamadas !== String(inicial.agente_max_llamadas_dia) ||
    nuevas !== (inicial.agente_max_conversaciones_nuevas_dia === null ? "" : String(inicial.agente_max_conversaciones_nuevas_dia)) ||
    soloFuera !== inicial.agente_solo_fuera_de_horario

  const alternar = (quiere: boolean) => {
    if (quiere) setConfirmando(true)
    else guardar.mutate({ agente_activo: false })
  }
  const guardarTopes = () =>
    guardar.mutate({
      agente_tope_mensual_usd: tope,
      agente_max_llamadas_dia: Number(llamadas || 0),
      agente_max_conversaciones_nuevas_dia: nuevas === "" ? null : Number(nuevas),
      agente_solo_fuera_de_horario: soloFuera,
    })

  return (
    <Seccion
      titulo="Agente que conversa"
      descripcion="Contesta por WhatsApp a los prospectos (nunca a clientes) usando solo la ficha comercial activa. Pasa a una persona cuando no sabe, hay enojo, piden descuento o mandan algo que no puede ver."
    >
      <FilaInterruptor
        titulo={encendido ? "Agente encendido" : "Agente apagado"}
        descripcion={encendido ? "Está contestando a los prospectos que escriben." : bloqueo || "Apagado: contesta el bot de siempre (o una persona)."}
        checked={encendido}
        onCheckedChange={alternar}
        disabled={guardar.isPending || (!encendido && bloqueo !== "")}
      />
      {confirmando && (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
          <p>
            Desde que lo enciendas, el agente le contesta solo a cualquier prospecto real que escriba, hasta los topes de abajo. Una
            persona que escribe en el hilo lo calla. ¿Encender ahora?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => guardar.mutate({ agente_activo: true }, { onSettled: () => setConfirmando(false) })}
              disabled={guardar.isPending}
            >
              {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Sí, encender
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmando(false)} disabled={guardar.isPending}>
              No
            </Button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Campo id="ag-tope" etiqueta="Tope de gasto por mes (USD)">
          <Input id="ag-tope" type="number" min={0} step="1" value={tope} onChange={(e) => setTope(e.target.value)} />
        </Campo>
        <Campo id="ag-llamadas" etiqueta="Llamadas por día (máximo)">
          <Input id="ag-llamadas" type="number" min={1} value={llamadas} onChange={(e) => setLlamadas(e.target.value)} />
        </Campo>
        <Campo id="ag-nuevas" etiqueta="Conversaciones nuevas por día (vacío = sin tope)">
          <Input id="ag-nuevas" type="number" min={1} value={nuevas} onChange={(e) => setNuevas(e.target.value)} />
        </Campo>
      </div>
      <FilaInterruptor
        titulo="Contestar solo fuera del horario hábil"
        descripcion="De lunes a viernes dentro del horario de la alarma por demora atiende una persona; el resto del tiempo, el agente."
        checked={soloFuera}
        onCheckedChange={setSoloFuera}
      />
      <p className="text-xs text-muted-foreground">
        Este mes: USD {inicial.agente_gastado_mes_usd} de {inicial.agente_tope_mensual_usd}. Hoy: {inicial.agente_conversaciones_nuevas_hoy} conversaciones
        nuevas
        {inicial.agente_max_conversaciones_nuevas_dia !== null ? ` de ${inicial.agente_max_conversaciones_nuevas_dia}` : ""} y {inicial.agente_llamadas_hoy} llamadas
        de {inicial.agente_max_llamadas_dia}. La calidad está en el Tablero.
      </p>
      {guardar.isError && <p className="text-sm text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <Button size="sm" className="self-start" onClick={guardarTopes} disabled={guardar.isPending || !hayCambios}>
        {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Guardar topes
      </Button>
    </Seccion>
  )
}

// CRM Tanda 7: seguimientos que salen solos por plantilla aprobada por Meta. Apagada de fábrica. Encender y pasar
// a "automático" piden confirmación; el interruptor guarda al instante.
const MOTIVOS_AUTONOMIA: { valor: MotivoSeguimiento; titulo: string }[] = [
  { valor: "DEMO_SIN_CONFIRMAR", titulo: "Demo sin confirmar (en menos de 24 h)" },
  { valor: "DEMO_SIN_CONTACTO", titulo: "Demo que pasó y nadie escribió" },
  { valor: "SE_CALLO", titulo: "Se calló (el que más puede molestar)" },
]

function AutonomiaSeccion() {
  const { data } = useAjustes()
  if (!data) return null
  return <FormularioAutonomia key={data.updated_at} inicial={data} />
}

function FormularioAutonomia({ inicial }: { inicial: AjustesCrm }) {
  const guardar = useGuardarAjustes()
  const [confirmando, setConfirmando] = useState<"encender" | "automatico" | null>(null)
  const [porDia, setPorDia] = useState(String(inicial.autonomia_max_por_dia))
  const [porMes, setPorMes] = useState(String(inicial.autonomia_max_plantillas_mes))
  const [desde, setDesde] = useState(String(inicial.autonomia_hora_desde))
  const [hasta, setHasta] = useState(String(inicial.autonomia_hora_hasta))
  const [motivos, setMotivos] = useState<MotivoSeguimiento[]>(inicial.autonomia_motivos)
  const [sidRetomar, setSidRetomar] = useState(inicial.autonomia_sid_retomar)
  const [sidConfirmar, setSidConfirmar] = useState(inicial.autonomia_sid_confirmar_demo)
  const [sidPost, setSidPost] = useState(inicial.autonomia_sid_post_demo)
  const encendida = inicial.autonomia_activa
  const automatico = inicial.autonomia_modo === "AUTOMATICO"
  const hayCambios =
    porDia !== String(inicial.autonomia_max_por_dia) ||
    porMes !== String(inicial.autonomia_max_plantillas_mes) ||
    desde !== String(inicial.autonomia_hora_desde) ||
    hasta !== String(inicial.autonomia_hora_hasta) ||
    motivos.slice().sort().join() !== inicial.autonomia_motivos.slice().sort().join() ||
    sidRetomar !== inicial.autonomia_sid_retomar ||
    sidConfirmar !== inicial.autonomia_sid_confirmar_demo ||
    sidPost !== inicial.autonomia_sid_post_demo

  const alternarMotivo = (m: MotivoSeguimiento, quiere: boolean) =>
    setMotivos((actual) => (quiere ? [...actual.filter((x) => x !== m), m] : actual.filter((x) => x !== m)))
  const guardarCambios = () =>
    guardar.mutate({
      autonomia_max_por_dia: Number(porDia || 0),
      autonomia_max_plantillas_mes: Number(porMes || 0),
      autonomia_hora_desde: Number(desde || 0),
      autonomia_hora_hasta: Number(hasta || 0),
      autonomia_motivos: motivos,
      autonomia_sid_retomar: sidRetomar.trim(),
      autonomia_sid_confirmar_demo: sidConfirmar.trim(),
      autonomia_sid_post_demo: sidPost.trim(),
    })

  return (
    <Seccion
      titulo="Seguimientos automáticos"
      descripcion="Retoma a prospectos que se callaron o con demo pendiente, con una plantilla aprobada por Meta (nunca texto inventado). Nunca a clientes, ni a hilos que una persona tomó. Un envío por renglón y como máximo 2 por prospecto cada 30 días."
    >
      <FilaInterruptor
        titulo={encendida ? "Seguimientos automáticos encendidos" : "Seguimientos automáticos apagados"}
        descripcion={encendida ? "Arma el lote de cada día hábil." : "Apagado: Seguimiento queda como lista de trabajo manual."}
        checked={encendida}
        onCheckedChange={(v) => (v ? setConfirmando("encender") : guardar.mutate({ autonomia_activa: false }))}
        disabled={guardar.isPending}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          className={`rounded-xl border p-3 text-left text-sm ${!automatico ? "border-primary bg-accent" : "border-border"}`}
          onClick={() => automatico && guardar.mutate({ autonomia_modo: "APROBACION" })}
          disabled={guardar.isPending}
        >
          <span className="block font-medium">Con aprobación del lote</span>
          <span className="block text-xs text-muted-foreground">Cada mañana ves el lote en Seguimiento y lo mandás con un botón. Recomendado para empezar.</span>
        </button>
        <button
          type="button"
          className={`rounded-xl border p-3 text-left text-sm ${automatico ? "border-primary bg-accent" : "border-border"}`}
          onClick={() => !automatico && setConfirmando("automatico")}
          disabled={guardar.isPending}
        >
          <span className="block font-medium">Automático</span>
          <span className="block text-xs text-muted-foreground">El lote sale solo dentro del horario y de los topes.</span>
        </button>
      </div>
      {confirmando && (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
          <p>
            {confirmando === "encender"
              ? "Desde que lo enciendas se arma el lote de cada día hábil con prospectos reales. Mandar plantillas a quien no las espera puede dañar la calidad del número en Meta. ¿Encender ahora?"
              : "En automático los mensajes salen sin que nadie los apruebe. ¿Pasar a automático?"}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() =>
                guardar.mutate(confirmando === "encender" ? { autonomia_activa: true } : { autonomia_modo: "AUTOMATICO" }, {
                  onSettled: () => setConfirmando(null),
                })
              }
              disabled={guardar.isPending}
            >
              {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Sí, confirmo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmando(null)} disabled={guardar.isPending}>
              No
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Qué retoma</p>
        {MOTIVOS_AUTONOMIA.map((m) => (
          <label key={m.valor} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={motivos.includes(m.valor)} onChange={(e) => alternarMotivo(m.valor, e.target.checked)} />
            {m.titulo}
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Campo id="au-dia" etiqueta="Máximo por día">
          <Input id="au-dia" type="number" min={1} value={porDia} onChange={(e) => setPorDia(e.target.value)} />
        </Campo>
        <Campo id="au-mes" etiqueta="Máximo por mes">
          <Input id="au-mes" type="number" min={1} value={porMes} onChange={(e) => setPorMes(e.target.value)} />
        </Campo>
        <Campo id="au-desde" etiqueta="Desde (hora)">
          <Input id="au-desde" type="number" min={0} max={23} value={desde} onChange={(e) => setDesde(e.target.value)} />
        </Campo>
        <Campo id="au-hasta" etiqueta="Hasta (hora)">
          <Input id="au-hasta" type="number" min={1} max={24} value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </Campo>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Campo id="au-sid-r" etiqueta="Plantilla seguimiento_retomar (HX…)">
          <Input id="au-sid-r" value={sidRetomar} onChange={(e) => setSidRetomar(e.target.value)} placeholder="HX..." />
        </Campo>
        <Campo id="au-sid-c" etiqueta="Plantilla seguimiento_confirmar_demo (HX…)">
          <Input id="au-sid-c" value={sidConfirmar} onChange={(e) => setSidConfirmar(e.target.value)} placeholder="HX..." />
        </Campo>
        <Campo id="au-sid-p" etiqueta="Plantilla seguimiento_post_demo (HX…)">
          <Input id="au-sid-p" value={sidPost} onChange={(e) => setSidPost(e.target.value)} placeholder="HX..." />
        </Campo>
      </div>
      <p className="text-xs text-muted-foreground">
        Enviadas hoy: {inicial.autonomia_enviadas_hoy} de {inicial.autonomia_max_por_dia}. Este mes: {inicial.autonomia_enviadas_mes} de{" "}
        {inicial.autonomia_max_plantillas_mes}. Lunes a viernes, de {inicial.autonomia_hora_desde} a {inicial.autonomia_hora_hasta} h. El lote se ve en Seguimiento.
      </p>
      {guardar.isError && <p className="text-sm text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <Button size="sm" className="self-start" onClick={guardarCambios} disabled={guardar.isPending || !hayCambios}>
        {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Guardar
      </Button>
    </Seccion>
  )
}

function ClientesSeccion() {
  const { data } = useAjustes()
  if (!data) return null
  return <FormularioClientes key={data.updated_at} inicial={data} />
}

// CRM Tanda 8a: mensajes a clientes por plantilla. Nada sale solo: un admin elige a quiénes en la pantalla Clientes.
function FormularioClientes({ inicial }: { inicial: AjustesCrm }) {
  const guardar = useGuardarAjustes()
  const [confirmando, setConfirmando] = useState(false)
  const [porDia, setPorDia] = useState(String(inicial.clientes_max_por_dia))
  const [dias, setDias] = useState(String(inicial.clientes_dias_entre_envios))
  const [sidNovedad, setSidNovedad] = useState(inicial.clientes_sid_novedad)
  const [sidUso, setSidUso] = useState(inicial.clientes_sid_uso)
  const [sidSoporte, setSidSoporte] = useState(inicial.clientes_sid_soporte)
  const [sidCapacitacion, setSidCapacitacion] = useState(inicial.clientes_sid_capacitacion)
  const encendido = inicial.clientes_activo
  const hayCambios =
    porDia !== String(inicial.clientes_max_por_dia) ||
    dias !== String(inicial.clientes_dias_entre_envios) ||
    sidNovedad !== inicial.clientes_sid_novedad ||
    sidUso !== inicial.clientes_sid_uso ||
    sidSoporte !== inicial.clientes_sid_soporte ||
    sidCapacitacion !== inicial.clientes_sid_capacitacion

  return (
    <Seccion
      titulo="Mensajes a clientes"
      descripcion="Escribile a tus clientes con una plantilla aprobada por Meta (nunca texto inventado). Nada sale solo: vos elegís a quiénes en la pantalla Clientes, ves el mensaje y lo aprobás. Nunca a quien pidió la baja, y como máximo un mensaje por cliente cada cierta cantidad de días."
    >
      <FilaInterruptor
        titulo={encendido ? "Mensajes a clientes encendidos" : "Mensajes a clientes apagados"}
        descripcion={encendido ? "Podés enviar desde la pantalla Clientes." : "Apagado: la pantalla Clientes solo muestra la lista."}
        checked={encendido}
        onCheckedChange={(v) => (v ? setConfirmando(true) : guardar.mutate({ clientes_activo: false }))}
        disabled={guardar.isPending}
      />
      {confirmando && (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm">
          <p>
            Desde que lo enciendas se pueden mandar plantillas a clientes reales. Mandarlas a quien no las espera puede
            dañar la calidad del número en Meta. ¿Encender ahora?
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => guardar.mutate({ clientes_activo: true }, { onSettled: () => setConfirmando(false) })}
              disabled={guardar.isPending}
            >
              {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Sí, confirmo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmando(false)} disabled={guardar.isPending}>
              No
            </Button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Campo id="cl-dia" etiqueta="Máximo por día">
          <Input id="cl-dia" type="number" min={1} value={porDia} onChange={(e) => setPorDia(e.target.value)} />
        </Campo>
        <Campo id="cl-dias" etiqueta="Días entre mensajes a un cliente">
          <Input id="cl-dias" type="number" min={1} value={dias} onChange={(e) => setDias(e.target.value)} />
        </Campo>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo id="cl-sid-n" etiqueta="Plantilla cliente_novedad (HX…)">
          <Input id="cl-sid-n" value={sidNovedad} onChange={(e) => setSidNovedad(e.target.value)} placeholder="HX..." />
        </Campo>
        <Campo id="cl-sid-u" etiqueta="Plantilla cliente_seguimiento_uso (HX…)">
          <Input id="cl-sid-u" value={sidUso} onChange={(e) => setSidUso(e.target.value)} placeholder="HX..." />
        </Campo>
        <Campo id="cl-sid-s" etiqueta="Plantilla cliente_aviso_soporte (HX…)">
          <Input id="cl-sid-s" value={sidSoporte} onChange={(e) => setSidSoporte(e.target.value)} placeholder="HX..." />
        </Campo>
        <Campo id="cl-sid-c" etiqueta="Plantilla cliente_capacitacion (HX…)">
          <Input id="cl-sid-c" value={sidCapacitacion} onChange={(e) => setSidCapacitacion(e.target.value)} placeholder="HX..." />
        </Campo>
      </div>
      <p className="text-xs text-muted-foreground">
        Enviados hoy: {inicial.clientes_enviados_hoy} de {inicial.clientes_max_por_dia}. Lunes a viernes, dentro del mismo horario de
        los seguimientos automáticos ({inicial.autonomia_hora_desde} a {inicial.autonomia_hora_hasta} h).
      </p>
      {guardar.isError && <p className="text-sm text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <Button
        size="sm"
        className="self-start"
        disabled={guardar.isPending || !hayCambios}
        onClick={() =>
          guardar.mutate({
            clientes_max_por_dia: Number(porDia || 0),
            clientes_dias_entre_envios: Number(dias || 0),
            clientes_sid_novedad: sidNovedad.trim(),
            clientes_sid_uso: sidUso.trim(),
            clientes_sid_soporte: sidSoporte.trim(),
            clientes_sid_capacitacion: sidCapacitacion.trim(),
          })
        }
      >
        {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Guardar
      </Button>
    </Seccion>
  )
}

function ReglasDeOrigen() {
  const { data: reglas, isLoading, isError } = useReglasOrigen()
  const [editando, setEditando] = useState<ReglaOrigen | "nueva" | null>(null)

  return (
    <Seccion
      titulo="Campañas"
      descripcion='Cada anuncio abre WhatsApp con un texto precargado distinto. Si el primer mensaje contiene la frase (sin importar mayúsculas ni acentos), el lead queda con esa campaña.'
    >
      {editando ? (
        <FormularioRegla regla={editando === "nueva" ? null : editando} onListo={() => setEditando(null)} />
      ) : (
        <>
          <Button size="sm" variant="outline" className="self-start" onClick={() => setEditando("nueva")}>
            <Plus className="h-3.5 w-3.5" />
            Nueva campaña
          </Button>
          {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {isError && <p className="text-sm text-destructive">No se pudieron cargar las campañas.</p>}
          {reglas?.length === 0 && <p className="text-sm text-muted-foreground">Todavía no cargaste ninguna.</p>}
          {reglas?.map((regla) => (
            <FilaRegla key={regla.id} regla={regla} onEditar={() => setEditando(regla)} />
          ))}
        </>
      )}
    </Seccion>
  )
}

function FilaRegla({ regla, onEditar }: { regla: ReglaOrigen; onEditar: () => void }) {
  const borrar = useBorrarReglaOrigen()
  const [confirmando, setConfirmando] = useState(false)
  return (
    <div className="flex items-start gap-2 rounded-xl border border-border bg-card/60 p-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {origenLabel(regla.origen)} · {regla.campana} {!regla.activa && <span className="text-xs text-muted-foreground">(apagada)</span>}
        </p>
        <p className="text-xs text-muted-foreground">Si el primer mensaje contiene: “{regla.frase}”</p>
      </div>
      {confirmando ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button size="xs" variant="destructive" onClick={() => borrar.mutate(regla.id)} disabled={borrar.isPending}>
            Borrar
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setConfirmando(false)}>
            No
          </Button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-0.5">
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Editar ${regla.campana}`} onClick={onEditar}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Borrar ${regla.campana}`} onClick={() => setConfirmando(true)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  )
}

function FormularioRegla({ regla, onListo }: { regla: ReglaOrigen | null; onListo: () => void }) {
  const guardar = useGuardarReglaOrigen()
  const [frase, setFrase] = useState(regla?.frase ?? "")
  const [campana, setCampana] = useState(regla?.campana ?? "")
  const [origen, setOrigen] = useState<OrigenLead>(regla?.origen ?? "META")
  const [activa, setActiva] = useState(regla?.activa ?? true)

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        guardar.mutate({ id: regla?.id ?? null, frase, campana, origen, activa, orden: regla?.orden ?? 100 }, { onSuccess: onListo })
      }}
    >
      <Campo id="rg-frase" etiqueta="Frase del primer mensaje (al menos 4 letras)">
        <Input id="rg-frase" value={frase} onChange={(e) => setFrase(e.target.value)} placeholder="vi el video de Contabilidad" autoFocus />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo id="rg-campana" etiqueta="Nombre de la campaña">
          <Input id="rg-campana" value={campana} onChange={(e) => setCampana(e.target.value)} placeholder="Contabilidad" />
        </Campo>
        <Campo id="rg-origen" etiqueta="Origen">
          <SelectNative id="rg-origen" value={origen} onChange={(e) => setOrigen(e.target.value as OrigenLead)}>
            {ORIGENES.map((o) => (
              <option key={o} value={o}>
                {origenLabel(o)}
              </option>
            ))}
          </SelectNative>
        </Campo>
      </div>
      <FilaInterruptor titulo="Activa" descripcion="Si se apaga, la frase deja de asignar esta campaña." checked={activa} onCheckedChange={setActiva} />
      {guardar.isError && <p className="text-xs text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!frase.trim() || !campana.trim() || guardar.isPending}>
          {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onListo}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

// CRM Tanda 4: la ficha comercial es el único texto del que el copiloto saca precios y
// condiciones. Cada versión se escribe como borrador, se corrige mientras es borrador y,
// al aprobarla, pasa a ser la activa y queda de solo lectura (cambiarla es hacer otra
// versión): así cada sugerencia sabe con qué texto se hizo.
function FichaComercialSeccion() {
  const { data: fichas, isLoading, isError } = useFichas()
  const [elegida, setElegida] = useState<number | "nueva" | null>(null)
  const activa = fichas?.find((ficha) => ficha.activa)

  return (
    <Seccion
      titulo="Ficha comercial"
      descripcion="Precios, qué incluye cada módulo y qué no se ofrece. Lo que no esté acá, el copiloto no lo afirma."
    >
      {elegida !== null ? (
        <EditorDeFicha
          key={elegida}
          id={elegida === "nueva" ? null : elegida}
          base={activa?.id ?? null}
          onListo={() => setElegida(null)}
        />
      ) : (
        <>
          <Button size="sm" variant="outline" className="self-start" onClick={() => setElegida("nueva")}>
            <Plus className="h-3.5 w-3.5" />
            Nueva versión
          </Button>
          {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {isError && <p className="text-sm text-destructive">No se pudieron cargar las fichas.</p>}
          {fichas?.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay ninguna versión.</p>}
          {fichas?.map((ficha) => (
            <button
              key={ficha.id}
              type="button"
              onClick={() => setElegida(ficha.id)}
              className="flex items-start gap-2 rounded-xl border border-border bg-card/60 p-3 text-left text-sm transition-colors hover:bg-accent/50"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  Versión {ficha.version}{" "}
                  {ficha.activa ? (
                    <Badge className="ml-1">En uso</Badge>
                  ) : ficha.aprobada ? (
                    <Badge variant="outline" className="ml-1">Reemplazada</Badge>
                  ) : (
                    <Badge variant="secondary" className="ml-1">Borrador</Badge>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ficha.largo.toLocaleString("es-AR")} caracteres
                  {ficha.aprobada_por_nombre ? ` · aprobada por ${ficha.aprobada_por_nombre}` : ""}
                  {ficha.notas ? ` · ${ficha.notas}` : ""}
                </p>
              </div>
              <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </>
      )}
    </Seccion>
  )
}

function EditorDeFicha({ id, base, onListo }: { id: number | null; base: number | null; onListo: () => void }) {
  // Una versión nueva arranca con el texto de la que está en uso, para corregirla.
  const origen = useFicha(id ?? base)
  if ((id !== null || base !== null) && origen.isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>
  return (
    <FormularioFicha
      id={id}
      inicial={origen.data ?? null}
      desdeOtra={id === null && origen.data != null}
      onListo={onListo}
    />
  )
}

function FormularioFicha({
  id,
  inicial,
  desdeOtra,
  onListo,
}: {
  id: number | null
  inicial: { contenido: string; notas: string; aprobada: boolean; version: number } | null
  desdeOtra: boolean
  onListo: () => void
}) {
  const guardar = useGuardarFicha()
  const aprobar = useAprobarFicha()
  const [contenido, setContenido] = useState(inicial?.contenido ?? "")
  const [notas, setNotas] = useState(desdeOtra ? "" : (inicial?.notas ?? ""))
  const [idActual, setIdActual] = useState<number | null>(id)
  const soloLectura = idActual !== null && inicial?.aprobada === true
  const ocupado = guardar.isPending || aprobar.isPending

  function guardarBorrador(luego?: (nuevoId: number) => void) {
    guardar.mutate(
      { id: idActual, contenido, notas },
      {
        onSuccess: (ficha) => {
          setIdActual(ficha.id)
          if (luego) luego(ficha.id)
        },
      }
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {desdeOtra && (
        <p className="text-xs text-muted-foreground">
          Se copió el texto de la versión {inicial?.version}. Al guardar se crea una versión nueva; la actual sigue en uso hasta que apruebes la nueva.
        </p>
      )}
      {soloLectura && (
        <p className="text-xs text-muted-foreground">Esta versión ya está aprobada y no se edita. Para cambiarla, hacé una versión nueva.</p>
      )}
      <Campo id="fi-contenido" etiqueta="Texto de la ficha">
        <Textarea
          id="fi-contenido"
          value={contenido}
          onChange={(e) => setContenido(e.target.value)}
          rows={18}
          readOnly={soloLectura}
          className="font-mono text-xs"
        />
      </Campo>
      <Campo id="fi-notas" etiqueta="Qué cambió en esta versión (opcional)">
        <Input id="fi-notas" value={notas} onChange={(e) => setNotas(e.target.value)} readOnly={soloLectura} maxLength={300} />
      </Campo>
      {guardar.isError && <p className="text-xs text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      {aprobar.isError && <p className="text-xs text-destructive">{apiErrorMessage(aprobar.error, "No se pudo aprobar.")}</p>}
      <div className="flex flex-wrap gap-2">
        {!soloLectura && (
          <>
            <Button size="sm" variant="outline" disabled={ocupado || contenido.trim().length < 200} onClick={() => guardarBorrador()}>
              {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Guardar borrador
            </Button>
            <Button
              size="sm"
              disabled={ocupado || contenido.trim().length < 200}
              onClick={() => guardarBorrador((nuevoId) => aprobar.mutate(nuevoId, { onSuccess: onListo }))}
            >
              {aprobar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Aprobar y usar
            </Button>
          </>
        )}
        <Button size="sm" variant="ghost" onClick={onListo}>
          {soloLectura ? "Volver" : "Cerrar"}
        </Button>
      </div>
      {!soloLectura && (
        <p className="text-xs text-muted-foreground">
          “Aprobar y usar” guarda el texto y lo deja como la ficha que lee el copiloto desde ese momento. Revisá
          cada precio antes: el copiloto no puede decir uno que no esté escrito acá.
        </p>
      )}
    </div>
  )
}

// CRM Tanda 4: cuánto sirve lo que sugiere el copiloto (últimos 30 días).
function CalidadDelCopiloto() {
  const { data, isLoading, isError } = useCalidadCopiloto()
  if (isLoading || isError || !data) return null
  if (data.sugerencias === 0) return null
  const por = data.borrador_por_accion
  const usados = (por.USADO ?? 0) + (por.EDITADO ?? 0)
  return (
    <Seccion titulo="Calidad del copiloto" descripcion={`Últimos ${data.dias} días.`}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Sugerencias", data.sugerencias],
          ["Con borrador", data.con_borrador],
          ["Usados tal cual", por.USADO ?? 0],
          ["Usados con cambios", por.EDITADO ?? 0],
          ["Descartados", por.DESCARTADO ?? 0],
          ["Ignorados", por.IGNORADO ?? 0],
          ["Pendientes", por.PENDIENTE ?? 0],
          ["Datos aceptados", `${data.datos_aceptados}/${data.datos_propuestos}`],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="rounded-xl border border-border bg-card/60 px-3 py-2.5">
            <p className="text-lg font-semibold tabular-nums">{valor}</p>
            <p className="text-[11px] text-muted-foreground">{etiqueta}</p>
          </div>
        ))}
      </div>
      {data.con_borrador > 0 && (
        <p className="text-xs text-muted-foreground">
          Se usó el {Math.round((usados / data.con_borrador) * 100)} % de los borradores.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Gasto del mes: USD {data.gastado_mes_usd} de USD {data.tope_mensual_usd}. Llamadas de hoy: {data.llamadas_hoy} de {data.max_llamadas_dia}.
      </p>
    </Seccion>
  )
}
