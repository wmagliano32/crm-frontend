import { ArrowUp, Calculator, FileText, Mic, Paperclip, Smile, Trash2, X, Zap } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { ComposerPlantillas } from "@/components/thread/composer-plantillas"
import { CotizarDialog } from "@/components/thread/cotizar-dialog"
import { SelectorEmojis } from "@/components/thread/composer-emojis"
import { RespuestasRapidasDialog } from "@/components/thread/respuestas-rapidas-dialog"
import { formatoDeSegundos, useGrabadorAudio } from "@/hooks/use-grabador-audio"
import { useRespuestasRapidas } from "@/hooks/use-respuestas-rapidas"
import type { useNow } from "@/hooks/use-now"
import { validateAttachment } from "@/lib/attachment-limits"
import { formatFileSize } from "@/lib/thread-format"
import type { Lead } from "@/lib/types"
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
        lead={lead}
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
      <div className="shrink-0 border-t border-border p-3">
        <div className="rounded-2xl border border-border bg-muted/50 p-3.5 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{windowStatus.label}.</span> Este contacto pidió no recibir más
          mensajes: solo se le puede contestar si vuelve a escribir.
        </div>
      </div>
    )
  }
  return <ComposerPlantillas lead={lead} windowLabel={windowStatus.label} onSendTemplate={onSendTemplate} />
}

const MAX_ADJUNTOS = 10

function OpenComposer({
  lead,
  text,
  setText,
  onSend,
  onSendAttachment,
  canAttach,
}: {
  lead: Lead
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
  const emojisRef = useRef<HTMLDivElement>(null)
  const [respuestasAbierto, setRespuestasAbierto] = useState(false)
  const [cotizarAbierto, setCotizarAbierto] = useState(false)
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

  // El selector de emojis se cierra al hacer clic afuera o con Escape.
  useEffect(() => {
    if (!emojisAbierto) return
    function afuera(e: MouseEvent) {
      if (!emojisRef.current?.contains(e.target as Node)) setEmojisAbierto(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setEmojisAbierto(false)
    }
    document.addEventListener("mousedown", afuera)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("mousedown", afuera)
      document.removeEventListener("keydown", escape)
    }
  }, [emojisAbierto])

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

  const puedeEnviar = Boolean(text.trim()) || files.length > 0
  const mostrarMicro = !puedeEnviar && canAttach && grabador.disponible

  return (
    <div
      className="relative shrink-0 border-t border-border/70 px-3 pb-3 pt-2.5"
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
        <p className="mb-1.5 px-1 text-[11px] text-muted-foreground">
          Este contacto pidió no recibir más mensajes: no se le pueden mandar adjuntos.
        </p>
      )}
      {fileError && <p className="mb-1.5 px-1 text-[11px] text-destructive">{fileError}</p>}
      {grabador.error && <p className="mb-1.5 px-1 text-[11px] text-destructive">{grabador.error}</p>}

      {sugerencias.length > 0 && (
        <div
          role="listbox"
          aria-label="Respuestas rápidas"
          className="aparecer absolute inset-x-3 bottom-full z-20 mb-2 flex max-h-64 flex-col overflow-y-auto rounded-xl border border-border bg-popover p-1 text-sm shadow-lg"
        >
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
              className={cn("flex flex-col rounded-lg px-2.5 py-1.5 text-left", i === sugerida ? "bg-accent" : "hover:bg-muted/60")}
            >
              <span className="font-mono text-xs font-semibold text-accent-foreground">/{respuesta.atajo}</span>
              <span className="truncate text-xs text-muted-foreground">{respuesta.texto}</span>
            </button>
          ))}
        </div>
      )}
      {busquedaAtajo !== null && respuestas && sugerencias.length === 0 && (
        <p className="mb-1.5 px-1 text-[11px] text-muted-foreground">
          No hay respuestas rápidas que empiecen con /{busquedaAtajo}.{" "}
          <button type="button" className="underline" onClick={() => setRespuestasAbierto(true)}>
            Administrarlas
          </button>
        </p>
      )}
      <RespuestasRapidasDialog open={respuestasAbierto} onOpenChange={setRespuestasAbierto} />
      <CotizarDialog
        lead={lead}
        open={cotizarAbierto}
        onOpenChange={setCotizarAbierto}
        // Si ya había algo escrito no se pisa: el presupuesto va debajo.
        onUsar={(texto) => {
          setText(text.trim() ? `${text.trimEnd()}\n\n${texto}` : texto)
          requestAnimationFrame(() => textareaRef.current?.focus())
        }}
      />

      <div
        className={cn(
          "flex flex-col rounded-2xl border border-input bg-card shadow-xs transition-[box-shadow,border-color]",
          "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25",
          arrastrando && "border-primary bg-primary/5 ring-2 ring-primary/40"
        )}
      >
        {grabador.grabando ? (
          <div className="flex items-center gap-2.5 px-2.5 py-2" role="status" aria-live="polite">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Descartar la grabación"
              title="Descartar la grabación"
              onClick={grabador.cancelar}
            >
              <Trash2 className="size-4" />
            </Button>
            <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-destructive" aria-hidden />
            <span className="text-sm tabular-nums">Grabando {formatoDeSegundos(grabador.segundos)}</span>
            <span className="flex h-5 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden>
              {Array.from({ length: 28 }, (_, i) => (
                <span
                  key={i}
                  className="w-[3px] shrink-0 animate-pulse rounded-full bg-primary/50"
                  style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 110}ms` }}
                />
              ))}
            </span>
            <Button
              type="button"
              size="icon"
              className="btn-brand rounded-full"
              aria-label="Enviar la nota de voz"
              title="Enviar la nota de voz"
              onClick={grabador.enviar}
            >
              <ArrowUp className="size-4" />
            </Button>
          </div>
        ) : (
          <>
            {files.length > 0 && (
              <div className="flex flex-wrap gap-1.5 px-2.5 pt-2.5">
                {files.map((archivo, i) => (
                  <AdjuntoElegido key={`${archivo.name}-${i}`} file={archivo} onQuitar={() => quitar(i)} />
                ))}
              </div>
            )}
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
              className="min-h-10 w-full resize-none overflow-y-auto bg-transparent px-3.5 pb-1 pt-2.5 text-sm outline-none placeholder:text-muted-foreground/80"
            />
            <div className="flex items-center gap-0.5 px-1.5 pb-1.5">
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileChange} disabled={!canAttach} />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Adjuntar archivos"
                title={canAttach ? "Adjuntar archivos (también podés pegarlos o arrastrarlos)" : "Este contacto pidió no recibir más mensajes."}
                disabled={!canAttach}
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="size-4" />
              </Button>
              <div ref={emojisRef} className="relative">
                <Button
                  type="button"
                  size="icon"
                  variant={emojisAbierto ? "secondary" : "ghost"}
                  aria-label="Emojis"
                  aria-pressed={emojisAbierto}
                  title="Emojis"
                  onClick={() => setEmojisAbierto((abierto) => !abierto)}
                >
                  <Smile className="size-4" />
                </Button>
                {emojisAbierto && <SelectorEmojis onElegir={insertarEmoji} />}
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Respuestas rápidas"
                title="Respuestas rápidas (también escribiendo /)"
                onClick={() => setRespuestasAbierto(true)}
              >
                <Zap className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Cotizar"
                title="Cotizar: arma el presupuesto según las UF"
                onClick={() => setCotizarAbierto(true)}
              >
                <Calculator className="size-4" />
              </Button>
              <span className="ml-auto mr-2 hidden text-[11px] text-muted-foreground lg:inline">
                Enter envía · Shift+Enter nueva línea · / respuestas
              </span>
              {mostrarMicro ? (
                <Button
                  type="button"
                  size="icon"
                  className="btn-brand ml-auto rounded-full lg:ml-0"
                  onClick={() => void grabador.iniciar()}
                  aria-label="Grabar una nota de voz"
                  title="Grabar una nota de voz"
                >
                  <Mic className="size-4" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  className="btn-brand ml-auto rounded-full lg:ml-0"
                  onClick={submit}
                  disabled={!puedeEnviar}
                  aria-label="Enviar"
                  title="Enviar"
                >
                  <ArrowUp className="size-4" />
                </Button>
              )}
            </div>
          </>
        )}
      </div>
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
    <div className="flex max-w-[15rem] items-center gap-2 rounded-xl border border-border bg-muted/50 p-1.5 pr-2 text-xs">
      {previewUrl ? (
        <img src={previewUrl} alt={file.name} className="size-9 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
          <FileText className="size-4" />
        </span>
      )}
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-medium">{file.name}</span>
        <span className="text-muted-foreground">{formatFileSize(file.size)}</span>
      </span>
      <button
        type="button"
        onClick={onQuitar}
        aria-label={`Quitar ${file.name}`}
        className="shrink-0 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}
