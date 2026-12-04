import { useSyncExternalStore } from "react"

// CRM Tanda 1a: estado del canal en vivo (/api/sales/sse/), compartido por toda
// la app. Lo escribe useBandejaEnVivo (montado una sola vez en AppLayout) y lo
// leen las consultas para decidir cada cuánto preguntar: con el canal
// conectado casi no hace falta (los avisos llegan solos); sin canal, cada 5
// segundos hasta que vuelva.

export interface EstadoEnVivo {
  conectado: boolean
  // Desde cuándo está desconectado (ms), para mostrar el aviso recién a los
  // 10 segundos y no en cada reconexión normal.
  caidoDesde: number | null
}

let estado: EstadoEnVivo = { conectado: false, caidoDesde: Date.now() }
const oyentes = new Set<() => void>()

export function getEnVivo(): EstadoEnVivo {
  return estado
}

export function setEnVivo(conectado: boolean) {
  if (conectado === estado.conectado) return
  estado = { conectado, caidoDesde: conectado ? null : Date.now() }
  oyentes.forEach((oyente) => oyente())
}

export function useEnVivo(): EstadoEnVivo {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    getEnVivo,
    getEnVivo
  )
}

// Cada cuánto vuelven a preguntar las consultas de la bandeja y del hilo.
export const CON_CANAL_MS = 60_000
export const SIN_CANAL_MS = 5_000

export function intervaloDeConsulta(): number {
  return getEnVivo().conectado ? CON_CANAL_MS : SIN_CANAL_MS
}
