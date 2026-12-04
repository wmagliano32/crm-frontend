import { Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { SelectNative } from "@/components/ui/select-native"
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
import type { AjustesCrm, OrigenLead, ReglaOrigen } from "@/lib/types"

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
          <h1 className="text-lg font-semibold">Ajustes del CRM</h1>
          <p className="text-sm text-muted-foreground">
            Cómo entran las consultas nuevas, quién las atiende y cuándo se avisa si tardan.
          </p>
        </div>
        <AjustesDeEntrada />
        <ReglasDeOrigen />
      </div>
    </div>
  )
}

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <div>
        <h2 className="text-sm font-semibold">{titulo}</h2>
        {descripcion && <p className="text-xs text-muted-foreground">{descripcion}</p>}
      </div>
      {children}
    </section>
  )
}

function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {etiqueta}
      </label>
      {children}
    </div>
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
  const [f, setF] = useState<Omit<AjustesCrm, "updated_at">>({
    reparto_activo: inicial.reparto_activo,
    modo_primer_contacto: inicial.modo_primer_contacto,
    texto_acuse: inicial.texto_acuse,
    alarma_activa: inicial.alarma_activa,
    alarma_minutos_dueno: inicial.alarma_minutos_dueno,
    alarma_minutos_admin: inicial.alarma_minutos_admin,
    alarma_hora_desde: inicial.alarma_hora_desde,
    alarma_hora_hasta: inicial.alarma_hora_hasta,
    alarma_max_horas: inicial.alarma_max_horas,
  })
  const cambiar = <K extends keyof typeof f>(campo: K, valor: (typeof f)[K]) => setF((prev) => ({ ...prev, [campo]: valor }))
  const numero = (valor: string) => (valor === "" ? 0 : Number(valor))
  const hayCambios = (Object.keys(f) as (keyof typeof f)[]).some((campo) => f[campo] !== inicial[campo])

  return (
    <>
      <Seccion titulo="Primer contacto" descripcion="Qué recibe quien escribe por primera vez y no es cliente.">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="modo"
            className="mt-1"
            checked={f.modo_primer_contacto === "BOT"}
            onChange={() => cambiar("modo_primer_contacto", "BOT")}
          />
          <span>
            <span className="font-medium">El bot contesta con su menú</span>
            <span className="block text-xs text-muted-foreground">Como hasta ahora: opciones numeradas (cómo funciona, módulos, precios, demo).</span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="modo"
            className="mt-1"
            checked={f.modo_primer_contacto === "ACUSE"}
            onChange={() => cambiar("modo_primer_contacto", "ACUSE")}
          />
          <span>
            <span className="font-medium">Un acuse corto y contesta una persona</span>
            <span className="block text-xs text-muted-foreground">
              El bot se calla en esa conversación y el lead queda a cargo de quien le toque. Si tarda, salta la alarma.
            </span>
          </span>
        </label>
        <Campo id="aj-acuse" etiqueta="Texto del acuse">
          <textarea
            id="aj-acuse"
            value={f.texto_acuse}
            onChange={(e) => cambiar("texto_acuse", e.target.value)}
            rows={3}
            maxLength={600}
            disabled={f.modo_primer_contacto !== "ACUSE"}
            className="resize-y rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          />
        </Campo>
      </Seccion>

      <Seccion
        titulo="Reparto"
        descripcion="Cada prospecto nuevo se le asigna por turno a un comercial activo (ni el admin ni soporte entran en el turno). Asignar no calla al bot."
      >
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={f.reparto_activo} onCheckedChange={(v) => cambiar("reparto_activo", v === true)} />
          Repartir los leads nuevos por turno
        </label>
      </Seccion>

      <Seccion
        titulo="Alarma por demora"
        descripcion="Avisa cuando un prospecto escribió y nadie del equipo le contestó. Cuenta solo minutos hábiles: de lunes a viernes, dentro del horario."
      >
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={f.alarma_activa} onCheckedChange={(v) => cambiar("alarma_activa", v === true)} />
          Avisar por demora
        </label>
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

      {guardar.isError && <p className="text-sm text-destructive">{apiErrorMessage(guardar.error, "No se pudo guardar.")}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={() => guardar.mutate(f)} disabled={guardar.isPending || !hayCambios}>
          {guardar.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Guardar ajustes
        </Button>
        {guardar.isSuccess && !hayCambios && <span className="text-xs text-muted-foreground">Guardado.</span>}
      </div>
    </>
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
    <div className="flex items-start gap-2 rounded-lg border border-border p-2.5 text-sm">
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
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={activa} onCheckedChange={(v) => setActiva(v === true)} />
        Activa
      </label>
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
