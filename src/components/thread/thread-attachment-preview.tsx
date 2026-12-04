import { useQueryClient } from "@tanstack/react-query"
import { Download, FileText, Paperclip } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatFileSize } from "@/lib/thread-format"
import type { MessageAttachment } from "@/lib/types"

// Fase 2.10: adjuntos ENTRANTES no tienen whitelist (Frente 1, backend) —
// clasificar acá por prefijo de content_type, nunca contra la lista de
// tipos permitidos para SALIENTES (attachment-limits.ts), que es una
// whitelist de envío, no de render.
function GenericAttachment({ attachment, Icon }: { attachment: MessageAttachment; Icon: typeof Paperclip }) {
  return (
    <a
      href={attachment.download_url}
      target="_blank"
      rel="noreferrer"
      className="flex min-w-0 items-center gap-1.5 rounded-md border border-current/20 bg-background/40 px-2 py-1.5 text-xs underline-offset-2 hover:underline"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{attachment.file_name || "Adjunto"}</span>
      <span className="shrink-0 text-muted-foreground">{formatFileSize(attachment.size_bytes)}</span>
    </a>
  )
}

// CRM Tanda 1b: el enlace firmado de cada archivo vence a las 24 hs. Con el
// hilo abierto mucho tiempo una foto podía romperse: ahora, la primera vez que
// falla, se pide el hilo de nuevo (trae enlaces nuevos) y recién si vuelve a
// fallar se muestra como archivo.
const refrescados = new Set<number>()

function useEnlaceVencido(attachment: MessageAttachment) {
  const queryClient = useQueryClient()
  const [broken, setBroken] = useState(false)
  function alFallar() {
    if (!refrescados.has(attachment.id)) {
      refrescados.add(attachment.id)
      queryClient.invalidateQueries({ queryKey: ["lead-thread"] })
      return
    }
    setBroken(true)
  }
  return { broken, alFallar }
}

// CRM Tanda 1b: visor propio (antes abría la foto en otra pestaña).
function ImageAttachment({ attachment }: { attachment: MessageAttachment }) {
  const { broken, alFallar } = useEnlaceVencido(attachment)
  const [abierta, setAbierta] = useState(false)
  if (broken) return <GenericAttachment attachment={attachment} Icon={Paperclip} />
  const nombre = attachment.file_name || "Imagen adjunta"
  return (
    <>
      <button type="button" onClick={() => setAbierta(true)} className="block min-w-0 max-w-full cursor-zoom-in">
        <img
          src={attachment.download_url}
          alt={nombre}
          loading="lazy"
          onError={alFallar}
          className="max-h-64 w-auto max-w-full rounded-lg object-cover"
        />
      </button>
      <Dialog open={abierta} onOpenChange={setAbierta}>
        <DialogContent className="flex max-h-[95dvh] max-w-[95vw] flex-col items-center gap-2 p-2 sm:max-w-[90vw]">
          <DialogTitle className="sr-only">{nombre}</DialogTitle>
          <DialogDescription className="sr-only">Foto en tamaño completo</DialogDescription>
          <img src={attachment.download_url} alt={nombre} className="max-h-[82dvh] max-w-full object-contain" />
          <a
            href={attachment.download_url}
            download={attachment.file_name || undefined}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-sm text-primary underline"
          >
            <Download className="h-4 w-4" />
            Descargar
          </a>
        </DialogContent>
      </Dialog>
    </>
  )
}

const VELOCIDADES = [1, 1.5, 2] as const

// CRM Tanda 1b: audio con velocidad 1x / 1,5x / 2x, como WhatsApp.
function AudioAttachment({ attachment, contentType }: { attachment: MessageAttachment; contentType: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [velocidad, setVelocidad] = useState<(typeof VELOCIDADES)[number]>(1)
  const { broken, alFallar } = useEnlaceVencido(attachment)
  const fallo = useRef(false)

  // Tras un enlace vencido el hilo se pide de nuevo y llegan <source> nuevos,
  // pero el <audio> no vuelve a elegir fuente solo: hay que mandar load().
  useEffect(() => {
    if (!fallo.current) return
    fallo.current = false
    audioRef.current?.load()
  }, [attachment.download_url])

  if (broken) return <GenericAttachment attachment={attachment} Icon={Paperclip} />

  // CRM Tanda 1b: WhatsApp manda las notas de voz en OGG/Opus, que Safari
  // (iPhone) no siempre reproduce. El servidor genera una copia M4A la primera
  // vez que se pide; se ofrece primero, y si no se puede, el navegador sigue
  // con el original (los <source> se prueban en orden).
  const necesitaCopia = /^audio\/(ogg|opus|amr|webm)/.test(contentType)
  const urlCopia = `${attachment.download_url}${attachment.download_url.includes("?") ? "&" : "?"}formato=m4a`

  function cambiarVelocidad() {
    const siguiente = VELOCIDADES[(VELOCIDADES.indexOf(velocidad) + 1) % VELOCIDADES.length]
    setVelocidad(siguiente)
    if (audioRef.current) audioRef.current.playbackRate = siguiente
  }

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audioRef}
        controls
        preload="metadata"
        className="w-full min-w-0 max-w-full"
        onPlay={(e) => {
          e.currentTarget.playbackRate = velocidad
        }}
      >
        {necesitaCopia && <source src={urlCopia} type="audio/mp4" />}
        {/* El error de un <source> no sube al <audio>: se escucha acá, en el último. */}
        <source
          src={attachment.download_url}
          type={contentType}
          onError={() => {
            fallo.current = true
            alFallar()
          }}
        />
      </audio>
      <button
        type="button"
        onClick={cambiarVelocidad}
        className="shrink-0 rounded-full border border-current/30 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
        title="Velocidad de reproducción"
      >
        {String(velocidad).replace(".", ",")}x
      </button>
    </div>
  )
}

export function ThreadAttachmentPreview({ attachment }: { attachment: MessageAttachment }) {
  const contentType = attachment.content_type || ""

  if (contentType.startsWith("image/")) {
    return <ImageAttachment attachment={attachment} />
  }

  if (contentType.startsWith("video/")) {
    return (
      // eslint-disable-next-line jsx-a11y/media-has-caption
      <video controls preload="metadata" className="max-h-64 w-full min-w-0 max-w-full rounded-lg">
        <source src={attachment.download_url} type={contentType} />
      </video>
    )
  }

  if (contentType.startsWith("audio/")) {
    return <AudioAttachment attachment={attachment} contentType={contentType} />
  }

  const Icon = contentType === "application/pdf" ? FileText : Paperclip
  return <GenericAttachment attachment={attachment} Icon={Icon} />
}
