import type { EstadoProgramado, LeadProgramado, TipoProgramado } from "@/lib/types"

const TIPO_LABEL: Record<TipoProgramado, string> = {
  RECORDATORIO: "Recordatorio",
  MENSAJE: "Mensaje al contacto",
}

export function tipoProgramadoLabel(tipo: TipoProgramado): string {
  return TIPO_LABEL[tipo] ?? tipo
}

const ESTADO_LABEL: Record<EstadoProgramado, string> = {
  PENDIENTE: "Pendiente",
  ENVIADO: "Enviado",
  FALLIDO: "No salió",
  CANCELADO: "Cancelado",
}

export function estadoProgramadoLabel(estado: EstadoProgramado): string {
  return ESTADO_LABEL[estado] ?? estado
}

// "No salió" en rojo, vencido en ámbar, el resto neutro. Un FALLIDO es lo
// único que pide una acción humana ahora.
export function estadoProgramadoClass(programado: LeadProgramado): string {
  if (programado.estado === "FALLIDO") return "text-rose-600 dark:text-rose-500"
  if (programado.vencido) return "text-amber-600 dark:text-amber-500"
  return "text-muted-foreground"
}

// Fecha y hora local, sin segundos. Toda la app muestra hora local del
// navegador (mismo criterio que create-meeting-dialog) y el backend
// interpreta los crontab en America/Argentina/Buenos_Aires.
export function formatProgramadoDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

// Valor para un <input type="datetime-local">, que NO acepta un ISO con
// zona: espera "YYYY-MM-DDTHH:mm" ya en hora local.
export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

// La ventana de 24h de WhatsApp se mide desde el último mensaje ENTRANTE
// (lib/window-format.ts). Acá la pregunta es distinta: no "¿está abierta
// ahora?" sino "¿va a estar abierta CUANDO se mande?". Es una predicción,
// no un hecho: si el lead escribe antes de esa fecha, la ventana se
// reabre y el envío sale bien. Por eso la UI avisa, no bloquea.
export function ventanaProbablementeCerrada(lastInboundAt: string | null, scheduledAt: Date): boolean {
  if (!lastInboundAt) return true
  const cierra = new Date(lastInboundAt).getTime() + 24 * 60 * 60 * 1000
  return scheduledAt.getTime() >= cierra
}
