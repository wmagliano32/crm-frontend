import { FileText, Mic, Paperclip, Send, Smile, Trash2, X, Zap } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RespuestasRapidasDialog } from "@/components/thread/respuestas-rapidas-dialog"
import { formatoDeSegundos, useGrabadorAudio } from "@/hooks/use-grabador-audio"
import { useRespuestasRapidas } from "@/hooks/use-respuestas-rapidas"
import type { useNow } from "@/hooks/use-now"
import { useTemplates } from "@/hooks/use-templates"
import { validateAttachment } from "@/lib/attachment-limits"
import { formatFileSize } from "@/lib/thread-format"
import type { Lead, SalesTemplate } from "@/lib/types"
import { cn } from "@/lib/utils"
import { computeWindowStatus } from "@/lib/window-format"

interface ThreadComposerProps {
  lead: Lead
  now: ReturnType<typeof useNow>
  onSend: (text: string) => void
  onSendAttachment: (text: string, file: File) => void
  onSendTemplate: (templateLabel: string, templateKey: string, templateVars: Record<string, string>) => void
  // CRM Tanda 4: borrador del copiloto. Cada "Usar borrador" trae un `n` nuevo, así
  // se vuelve a cargar aunque el texto sea el mismo.
  borradorExterno?: { n: number; texto: string } | null
}

export function ThreadComposer({ lead, now, onSend, onSendAttachment, onSendTemplate, borradorExterno }: ThreadComposerProps) {
  const [text, setText] = useState("")
  const [ultimoBorrador, setUltimoBorrador] = useState(0)
  // Ajuste de estado durante el render (patrón de React): no hace falta un efecto.
  if (borradorExterno && borradorExterno.n !== ultimoBorrador) {
    setUltimoBorrador(borradorExterno.n)
    // Si ya había algo escrito no se pisa: el borrador va debajo.
    setText(text.trim() ? `${text.trimEnd()}\n\n${borradorExterno.texto}` : borradorExterno.texto)
  }
  const windowStatus = computeWindowStatus(lead.last_inbound_at, now)

  // CRM Tanda 1a: ya no hace falta "Pasar a HANDOFF" (mismo cambio en
  // _lead_allows_manual_attachment del backend). Con la ventana abierta se
  // escribe y se adjunta en cualquier conversación; cerrada, se elige la
  // plantilla ahí mismo. Lo único que frena es la baja: el contacto pidió no
  // recibir mensajes y el backend rechaza adjuntos y plantillas.
  const pidioLaBaja = lead.stage === "OPTED_OUT" || Boolean(lead.opted_out_at)
  if (windowStatus.isOpen) {
    return (
      <OpenComposer
        text={text}
        setText={setText}
        onSend={onSend}
        onSendAttachment={onSendAttachment}
        canAttach={!pidioLaBaja}
      />
    )
  }
  if (pidioLaBaja) {
    return (
      <div className="shrink-0 border-t border-border bg-muted/40 p-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{windowStatus.label}.</span> Este contacto pidió no recibir más
        mensajes: solo se le puede contestar si vuelve a escribir.
      </div>
    )
  }
  return <TemplateComposer lead={lead} windowLabel={windowStatus.label} onSendTemplate={onSendTemplate} />
}

const MAX_ADJUNTOS = 10

// CRM Tanda 1b: selector de emojis propio y chico (sin librería): los de uso
// diario en una atención comercial. El teclado del sistema sigue andando para
// cualquier otro.
const EMOJIS = [
  "😀", "😃", "😄", "😁", "😅", "😂", "🙂", "😉", "😊", "😍", "🥰", "😘", "🤗", "🤔", "😐", "😕",
  "😢", "😭", "😮", "😱", "😴", "🙄", "😬", "😎", "🙏", "👏", "🙌", "👍", "👎", "👌", "✌️", "🤝",
  "💪", "👋", "👀", "✅", "❌", "⚠️", "❗", "❓", "💯", "🔥", "⭐", "🎉", "❤️", "💙", "💚", "📅",
  "⏰", "📞", "📱", "💻", "📧", "📄", "📎", "📊", "💰", "💵", "🧾", "🏢", "🏠", "🔑", "🚀", "☕",
]

function OpenComposer({
  text,
  setText,
  onSend,
  onSendAttachment,
  canAttach,
}: {
  text: string
  setText: (value: string) => void
  onSend: (text: string) => void
  onSendAttachment: (text: string, file: File) => void
  canAttach: boolean
}) {
  const [files, setFiles] = useState<File[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [emojisAbierto, setEmojisAbierto] = useState(false)
  const [respuestasAbierto, setRespuestasAbierto] = useState(false)
  const [sugerida, setSugerida] = useState(0)
  const { data: respuestas } = useRespuestasRapidas()
  // CRM Tanda 1b: nota de voz. La grabación sale sola al tocar "Enviar" (un
  // archivo más, sin texto); el servidor la convierte al formato de WhatsApp.
  const grabador = useGrabadorAudio((archivo) => onSendAttachment("", archivo))

  // CRM Tanda 1b: escribir "/" al principio muestra las respuestas rápidas que
  // empiezan con lo escrito; Enter o Tab la inserta (se puede corregir antes de
  // mandar), Escape la descarta.
  const busquedaAtajo = /^\/([\w-]*)$/.exec(text)?.[1]?.toLowerCase() ?? null
  const sugerencias =
    busquedaAtajo === null ? [] : (respuestas ?? []).filter((r) => r.atajo.startsWith(busquedaAtajo)).slice(0, 8)

  function insertarRespuesta(texto: string) {
    setText(texto)
    setSugerida(0)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  function insertarEmoji(emoji: string) {
    const campo = textareaRef.current
    const desde = campo?.selectionStart ?? text.length
    const hasta = campo?.selectionEnd ?? text.length
    setText(text.slice(0, desde) + emoji + text.slice(hasta))
    requestAnimationFrame(() => {
      campo?.focus()
      campo?.setSelectionRange(desde + emoji.length, desde + emoji.length)
    })
  }

  // CRM Tanda 1a: el campo crece con lo que se escribe, hasta ~8 renglones.
  useEffect(() => {
    const campo = textareaRef.current
    if (!campo) return
    campo.style.height = "auto"
    campo.style.height = `${Math.min(campo.scrollHeight, 160)}px`
  }, [text])

  // CRM Tanda 1a: varios adjuntos a la vez, eligiéndolos, pegándolos (Cmd+V)
  // o arrastrándolos. Cada uno se valida ANTES de subir con los mismos
  // límites que el backend; los que no pasan se informan y no se agregan.
  function agregar(nuevos: File[]) {
    if (!canAttach || nuevos.length === 0) return
    const errores: string[] = []
    const validos: File[] = []
    for (const archivo of nuevos) {
      const error = validateAttachment(archivo)
      if (error) errores.push(`${archivo.name}: ${error}`)
      else validos.push(archivo)
    }
    setFiles((prev) => {
      const juntos = [...prev, ...validos]
      if (juntos.length > MAX_ADJUNTOS) errores.push(`Hasta ${MAX_ADJUNTOS} adjuntos por vez.`)
      return juntos.slice(0, MAX_ADJUNTOS)
    })
    setFileError(errores.length ? errores.join(" ") : null)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const elegidos = Array.from(e.target.files ?? [])
    e.target.value = "" // permite re-elegir el mismo archivo después de sacarlo
    agregar(elegidos)
  }

  function quitar(indice: number) {
    setFiles((prev) => prev.filter((_, i) => i !== indice))
    setFileError(null)
  }

  function submit() {
    if (files.length > 0) {
      // El texto va con el primero, como un epígrafe; el resto sale solo.
      files.forEach((archivo, i) => onSendAttachment(i === 0 ? text : "", archivo))
      setFiles([])
      setText("")
      return
    }
    if (!text.trim()) return
    onSend(text)
    setText("")
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-1.5 border-t border-border p-2.5",
        arrastrando && "bg-primary/5 ring-2 ring-primary/40 ring-inset"
      )}
      onDragOver={(e) => {
        if (!canAttach || !e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        setArrastrando(true)
      }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={(e) => {
        if (!canAttach) return
        e.preventDefault()
        setArrastrando(false)
        agregar(Array.from(e.dataTransfer.files))
      }}
    >
      {!canAttach && (
        <p className="px-1 text-[11px] text-muted-foreground">
          Este contacto pidió no recibir más mensajes: no se le pueden mandar adjuntos.
        </p>
      )}
      {files.length > 0 && (
        <div className="flex flex-col gap-1">
          {files.map((archivo, i) => (
            <AdjuntoElegido key={`${archivo.name}-${i}`} file={archivo} onQuitar={() => quitar(i)} />
          ))}
        </div>
      )}
      {fileError && <p className="px-1 text-[11px] text-destructive">{fileError}</p>}
      {grabador.error && <p className="px-1 text-[11px] text-destructive">{grabador.error}</p>}
      {sugerencias.length > 0 && (
        <div role="listbox" aria-label="Respuestas rápidas" className="flex flex-col overflow-hidden rounded-lg border border-border bg-popover text-sm shadow-sm">
          {sugerencias.map((respuesta, i) => (
            <button
              key={respuesta.id}
              type="button"
              role="option"
              aria-selected={i === sugerida}
              onMouseDown={(e) => {
                e.preventDefault()
                insertarRespuesta(respuesta.texto)
              }}
              className={cn("flex flex-col px-2.5 py-1.5 text-left", i === sugerida ? "bg-muted" : "hover:bg-muted/60")}
            >
              <span className="font-mono text-xs font-semibold">/{respuesta.atajo}</span>
              <span className="truncate text-xs text-muted-foreground">{respuesta.texto}</span>
            </button>
          ))}
        </div>
      )}
      {busquedaAtajo !== null && respuestas && sugerencias.length === 0 && (
        <p className="px-1 text-[11px] text-muted-foreground">
          No hay respuestas rápidas que empiecen con /{busquedaAtajo}.{" "}
          <button type="button" className="underline" onClick={() => setRespuestasAbierto(true)}>
            Administrarlas
          </button>
        </p>
      )}
      {emojisAbierto && (
        <div className="grid grid-cols-8 gap-0.5 rounded-lg border border-border bg-popover p-1.5 shadow-sm sm:grid-cols-16">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="rounded p-1 text-lg leading-none hover:bg-muted"
              onClick={() => insertarEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <RespuestasRapidasDialog open={respuestasAbierto} onOpenChange={setRespuestasAbierto} />
      {grabador.grabando ? (
        <div className="flex items-center gap-2 px-1 py-0.5" role="status" aria-live="polite">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-red-600" aria-hidden />
          <span className="text-sm tabular-nums">Grabando {formatoDeSegundos(grabador.segundos)}</span>
          <span className="flex-1" />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Descartar la grabación"
            title="Descartar la grabación"
            onClick={grabador.cancelar}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" aria-label="Enviar la nota de voz" title="Enviar la nota de voz" onClick={grabador.enviar}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      ) : (
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileChange}
          disabled={!canAttach}
        />
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Adjuntar archivos"
          title={canAttach ? "Adjuntar archivos (también podés pegarlos o arrastrarlos)" : "Este contacto pidió no recibir más mensajes."}
          disabled={!canAttach}
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant={emojisAbierto ? "secondary" : "ghost"}
          aria-label="Emojis"
          aria-pressed={emojisAbierto}
          title="Emojis"
          onClick={() => setEmojisAbierto((abierto) => !abierto)}
        >
          <Smile className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="Respuestas rápidas"
          title="Respuestas rápidas (también escribiendo /)"
          onClick={() => setRespuestasAbierto(true)}
        >
          <Zap className="h-4 w-4" />
        </Button>
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const pegados = Array.from(e.clipboardData.files)
            if (pegados.length === 0) return
            e.preventDefault()
            agregar(pegados)
          }}
          onKeyDown={(e) => {
            if (sugerencias.length > 0) {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault()
                const paso = e.key === "ArrowDown" ? 1 : -1
                setSugerida((i) => (i + paso + sugerencias.length) % sugerencias.length)
                return
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault()
                insertarRespuesta(sugerencias[Math.min(sugerida, sugerencias.length - 1)].texto)
                return
              }
              if (e.key === "Escape") {
                e.preventDefault()
                setText("")
                return
              }
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              setEmojisAbierto(false)
              submit()
            }
          }}
          placeholder={files.length > 0 ? "Agregá un texto (opcional)…" : "Escribí un mensaje…"}
          rows={1}
          className="min-h-8 flex-1 resize-none overflow-y-auto rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        {!text.trim() && files.length === 0 && canAttach && grabador.disponible ? (
          <Button type="button" size="icon" onClick={() => void grabador.iniciar()} aria-label="Grabar una nota de voz" title="Grabar una nota de voz">
            <Mic className="h-4 w-4" />
          </Button>
        ) : (
          <Button size="icon" onClick={submit} disabled={!text.trim() && files.length === 0} aria-label="Enviar">
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
      )}
    </div>
  )
}

// Vista previa de un adjunto antes de mandarlo (foto en miniatura o ícono),
// con opción de quitarlo. El object URL es local y se libera al desmontar.
function AdjuntoElegido({ file, onQuitar }: { file: File; onQuitar: () => void }) {
  const previewUrl = useMemo(() => (file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2 py-1.5 text-xs">
      {previewUrl ? (
        <img src={previewUrl} alt={file.name} className="h-8 w-8 shrink-0 rounded object-cover" />
      ) : (
        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1 truncate">{file.name}</span>
      <span className="shrink-0 text-muted-foreground">{formatFileSize(file.size)}</span>
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar ${file.name}`}
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function TemplateComposer({
  lead,
  windowLabel,
  onSendTemplate,
}: {
  lead: Lead
  windowLabel: string
  onSendTemplate: ThreadComposerProps["onSendTemplate"]
}) {
  const { data: templates, isLoading, isError } = useTemplates(lead.id)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const selected = templates?.find((t) => t.key === selectedKey) ?? null

  if (selectedKey && selected) {
    return (
      <TemplateVariablesForm
        template={selected}
        onCancel={() => setSelectedKey(null)}
        onConfirm={(vars) => {
          onSendTemplate(selected.label, selected.key, vars)
          setSelectedKey(null)
        }}
      />
    )
  }

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-muted/40 p-3 text-sm">
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">{windowLabel}.</span> Enviá una plantilla aprobada para reabrir
        la conversación.
      </p>
      {isLoading && <p className="text-xs text-muted-foreground">Cargando plantillas…</p>}
      {isError && <p className="text-xs text-destructive">No se pudieron cargar las plantillas.</p>}
      {templates && templates.length === 0 && (
        <p className="text-xs text-muted-foreground">No hay plantillas disponibles.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {templates?.map((template) => (
          <Button key={template.key} size="sm" variant="outline" onClick={() => setSelectedKey(template.key)}>
            {template.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

function TemplateVariablesForm({
  template,
  onCancel,
  onConfirm,
}: {
  template: SalesTemplate
  onCancel: () => void
  onConfirm: (vars: Record<string, string>) => void
}) {
  const [vars, setVars] = useState<Record<string, string>>({})
  const missingRequired = template.variables.some((v) => v.required && !(vars[v.key] || "").trim())

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-muted/40 p-3 text-sm">
      <p className="font-medium">{template.label}</p>
      {template.preview_text && <p className="text-xs text-muted-foreground">{template.preview_text}</p>}
      <div className="flex flex-col gap-1.5">
        {template.variables.map((variable) => (
          <div key={variable.key} className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground" htmlFor={`tpl-var-${variable.key}`}>
              {variable.label}
              {variable.required && " *"}
            </label>
            <Input
              id={`tpl-var-${variable.key}`}
              value={vars[variable.key] ?? ""}
              onChange={(e) => setVars((prev) => ({ ...prev, [variable.key]: e.target.value }))}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onConfirm(vars)} disabled={missingRequired}>
          Confirmar envío
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}
