import { useCallback, useEffect, useRef, useState } from "react"

// CRM Tanda 1b: grabar una nota de voz desde el CRM. El navegador graba en su
// formato (Chrome y Firefox: WebM/Opus; Safari: MP4/AAC) y el servidor lo
// convierte al de WhatsApp antes de mandarlo (sales_ai/services/audio.py).
//
// Como WhatsApp: una grabación de menos de 1 segundo se descarta (fue un toque
// sin querer), y hay un tope de 5 minutos, al llegar al cual se manda sola.

export const MAX_SEGUNDOS_AUDIO = 300
const MIN_SEGUNDOS_AUDIO = 1

interface FormatoDeGrabacion {
  mime: string
  // Tipo que se declara al subir: sin parámetros ("audio/webm", no "audio/webm;codecs=opus").
  tipo: string
  extension: string
}

const FORMATOS: FormatoDeGrabacion[] = [
  { mime: "audio/webm;codecs=opus", tipo: "audio/webm", extension: "webm" },
  { mime: "audio/webm", tipo: "audio/webm", extension: "webm" },
  { mime: "audio/mp4", tipo: "audio/mp4", extension: "m4a" },
]

function elegirFormato(): FormatoDeGrabacion | null {
  if (typeof MediaRecorder === "undefined") return null
  return FORMATOS.find((f) => MediaRecorder.isTypeSupported(f.mime)) ?? null
}

export function formatoDeSegundos(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return `${m}:${String(s).padStart(2, "0")}`
}

export function useGrabadorAudio(onGrabado: (archivo: File) => void) {
  const [grabando, setGrabando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const trozosRef = useRef<Blob[]>([])
  const enviarAlTerminarRef = useRef(false)
  const inicioRef = useRef(0)
  const relojRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const alGrabarRef = useRef(onGrabado)
  useEffect(() => {
    alGrabarRef.current = onGrabado
  })

  const disponible =
    typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia)

  const detener = useCallback((enviar: boolean) => {
    const recorder = recorderRef.current
    if (!recorder || recorder.state === "inactive") return
    const duracion = (Date.now() - inicioRef.current) / 1000
    enviarAlTerminarRef.current = enviar && duracion >= MIN_SEGUNDOS_AUDIO
    recorder.stop()
  }, [])

  const iniciar = useCallback(async () => {
    setError(null)
    const formato = elegirFormato()
    if (!formato) {
      setError("Este navegador no puede grabar audio.")
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError("No pude usar el micrófono. Permití el acceso en el navegador y probá de nuevo.")
      return
    }
    const recorder = new MediaRecorder(stream, { mimeType: formato.mime })
    trozosRef.current = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) trozosRef.current.push(e.data)
    }
    recorder.onstop = () => {
      stream.getTracks().forEach((pista) => pista.stop())
      recorderRef.current = null
      if (relojRef.current) {
        clearInterval(relojRef.current)
        relojRef.current = null
      }
      setGrabando(false)
      const enviar = enviarAlTerminarRef.current
      enviarAlTerminarRef.current = false
      if (!enviar || trozosRef.current.length === 0) return
      const blob = new Blob(trozosRef.current, { type: formato.tipo })
      alGrabarRef.current(new File([blob], `nota-de-voz-${Date.now()}.${formato.extension}`, { type: formato.tipo }))
    }
    recorderRef.current = recorder
    inicioRef.current = Date.now()
    recorder.start()
    setSegundos(0)
    setGrabando(true)
    relojRef.current = setInterval(() => {
      const transcurridos = Math.floor((Date.now() - inicioRef.current) / 1000)
      setSegundos(transcurridos)
      if (transcurridos >= MAX_SEGUNDOS_AUDIO) detener(true)
    }, 500)
  }, [detener])

  // Al salir de la pantalla con una grabación en curso: se descarta y se suelta el micrófono.
  useEffect(() => {
    return () => {
      if (relojRef.current) clearInterval(relojRef.current)
      const recorder = recorderRef.current
      if (recorder && recorder.state !== "inactive") {
        enviarAlTerminarRef.current = false
        recorder.stop()
      }
    }
  }, [])

  return {
    disponible,
    grabando,
    segundos,
    error,
    iniciar,
    enviar: () => detener(true),
    cancelar: () => detener(false),
  }
}
