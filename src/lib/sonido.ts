// CRM Tanda 1a: sonido corto cuando entra un mensaje (decisión T1-6: encendido
// por defecto, cada uno lo puede apagar). Se genera con Web Audio, sin archivo.
// El navegador solo deja sonar después de que la persona tocó algo en la
// página; si todavía no lo hizo, falla en silencio.

const CLAVE = "crm:sonido"

export function sonidoActivado(): boolean {
  return localStorage.getItem(CLAVE) !== "no"
}

export function setSonidoActivado(activado: boolean) {
  localStorage.setItem(CLAVE, activado ? "si" : "no")
}

let contexto: AudioContext | null = null

export function sonarMensajeNuevo() {
  if (!sonidoActivado()) return
  try {
    contexto ??= new AudioContext()
    const ahora = contexto.currentTime
    for (const [frecuencia, inicio] of [
      [880, 0],
      [1175, 0.09],
    ] as const) {
      const oscilador = contexto.createOscillator()
      const volumen = contexto.createGain()
      oscilador.type = "sine"
      oscilador.frequency.value = frecuencia
      volumen.gain.setValueAtTime(0.0001, ahora + inicio)
      volumen.gain.exponentialRampToValueAtTime(0.15, ahora + inicio + 0.01)
      volumen.gain.exponentialRampToValueAtTime(0.0001, ahora + inicio + 0.12)
      oscilador.connect(volumen).connect(contexto.destination)
      oscilador.start(ahora + inicio)
      oscilador.stop(ahora + inicio + 0.13)
    }
  } catch {
    // sin permiso de audio todavía: no pasa nada
  }
}
