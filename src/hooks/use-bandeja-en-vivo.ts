import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { API_BASE, notifyAuthExpired, refreshAccessToken } from "@/lib/api-client"
import { getEnVivo, setEnVivo } from "@/lib/en-vivo"
import { sonarMensajeNuevo } from "@/lib/sonido"
import { getAccessToken } from "@/lib/token-storage"

// CRM Tanda 1a: canal en vivo de la bandeja (GET /api/sales/sse/, ver
// sales_ai/sse.py). Se monta UNA vez, en AppLayout.
//
// Con fetch y no con EventSource: así el token va en el header Authorization y
// no en la dirección (que queda en los logs de nginx).
//
// Cada aviso dice solo qué lead cambió; acá se marcan como viejas las consultas
// de ese lead y TanStack las vuelve a pedir si están en pantalla. Avisos del
// mismo lead que llegan juntos se agrupan (200 ms).
//
// Reconexión:
// - El servidor corta solo cada 5 minutos: se reconecta enseguida.
// - Si falla (servidor reiniciando, sin red): reintenta a los 2, 5, 15 y 30 s.
// - 401: renueva el token una vez; si no se puede, la sesión venció.
// - Al volver a la pestaña o a tener red, reconecta sin esperar.
// - Al (re)conectar se refresca todo una vez: lo que haya pasado mientras
//   estaba caído no llegó como aviso.

interface Aviso {
  tipo: "hola" | "lead" | "mensaje" | "sugerencia" | "agente"
  lead_id?: number
  message_id?: number
  nuevo?: boolean
  direccion?: "IN" | "OUT"
}

const ESPERAS_MS = [2_000, 5_000, 15_000, 30_000]

export function useBandejaEnVivo() {
  const queryClient = useQueryClient()

  useEffect(() => {
    let cerrado = false
    let controlador: AbortController | null = null
    let reintento: ReturnType<typeof setTimeout> | null = null
    let fallos = 0
    const pendientes = new Set<number>()
    let tandaTimer: ReturnType<typeof setTimeout> | null = null

    function refrescarLeads(ids: number[]) {
      queryClient.invalidateQueries({ queryKey: ["leads"] })
      for (const id of ids) {
        queryClient.invalidateQueries({ queryKey: ["lead", id] })
        queryClient.invalidateQueries({ queryKey: ["lead-thread", id] })
        // CRM Tanda 4: el copiloto terminó una sugerencia (sin sonido).
        queryClient.invalidateQueries({ queryKey: ["sugerencia", id] })
        // CRM Tanda 3: el agente terminó un turno.
        queryClient.invalidateQueries({ queryKey: ["turnos-agente", id] })
      }
    }

    function encolar(leadId: number) {
      pendientes.add(leadId)
      if (tandaTimer) return
      tandaTimer = setTimeout(() => {
        tandaTimer = null
        const ids = [...pendientes]
        pendientes.clear()
        refrescarLeads(ids)
      }, 200)
    }

    function procesar(aviso: Aviso) {
      if (aviso.tipo === "hola") {
        fallos = 0
        // Solo si venía caído: en la reconexión normal de cada 5 minutos no
        // se perdió ningún aviso y no hace falta pedir todo de nuevo.
        if (!getEnVivo().conectado) {
          queryClient.invalidateQueries({ queryKey: ["leads"] })
          queryClient.invalidateQueries({ queryKey: ["lead"] })
          queryClient.invalidateQueries({ queryKey: ["lead-thread"] })
          queryClient.invalidateQueries({ queryKey: ["sugerencia"] })
          queryClient.invalidateQueries({ queryKey: ["turnos-agente"] })
        }
        setEnVivo(true)
        return
      }
      if (!aviso.lead_id) return
      encolar(aviso.lead_id)
      if (aviso.tipo === "mensaje" && aviso.nuevo && aviso.direccion === "IN") sonarMensajeNuevo()
    }

    function programarReintento(inmediato = false) {
      if (cerrado) return
      if (reintento) clearTimeout(reintento)
      const espera = inmediato ? 0 : ESPERAS_MS[Math.min(fallos, ESPERAS_MS.length - 1)]
      reintento = setTimeout(conectar, espera)
    }

    async function abrir(token: string | null) {
      controlador = new AbortController()
      return fetch(`${API_BASE}/api/sales/sse/`, {
        headers: { Accept: "text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        signal: controlador.signal,
        cache: "no-store",
      })
    }

    async function conectar() {
      if (cerrado) return
      reintento = null
      let respuesta: Response
      try {
        respuesta = await abrir(getAccessToken())
        if (respuesta.status === 401) {
          const nuevo = await refreshAccessToken()
          if (!nuevo) {
            setEnVivo(false)
            notifyAuthExpired()
            return
          }
          respuesta = await abrir(nuevo)
        }
        if (!respuesta.ok || !respuesta.body) throw new Error(`canal en vivo: ${respuesta.status}`)
      } catch {
        if (cerrado) return
        setEnVivo(false)
        fallos += 1
        programarReintento()
        return
      }

      const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader()
      let resto = ""
      try {
        for (;;) {
          const { value, done } = await lector.read()
          if (done) break
          resto += value
          const bloques = resto.split("\n\n")
          resto = bloques.pop() ?? ""
          for (const bloque of bloques) {
            for (const linea of bloque.split("\n")) {
              if (!linea.startsWith("data: ")) continue
              try {
                procesar(JSON.parse(linea.slice(6)) as Aviso)
              } catch {
                // aviso mal formado: se ignora
              }
            }
          }
        }
        // Corte normal del servidor (cada 5 minutos): reconectar ya.
        if (!cerrado) programarReintento(true)
      } catch {
        if (cerrado) return
        setEnVivo(false)
        fallos += 1
        programarReintento()
      }
    }

    // Solo si está caído: con el canal abierto, reconectar abriría un segundo.
    function alVolver() {
      if (document.visibilityState === "visible" && !getEnVivo().conectado) programarReintento(true)
    }
    const alTenerRed = () => {
      if (!getEnVivo().conectado) programarReintento(true)
    }

    conectar()
    document.addEventListener("visibilitychange", alVolver)
    window.addEventListener("online", alTenerRed)
    return () => {
      cerrado = true
      controlador?.abort()
      if (reintento) clearTimeout(reintento)
      if (tandaTimer) clearTimeout(tandaTimer)
      document.removeEventListener("visibilitychange", alVolver)
      window.removeEventListener("online", alTenerRed)
      setEnVivo(false)
    }
  }, [queryClient])
}
