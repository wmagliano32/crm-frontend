import { WifiOff } from "lucide-react"
import { useEffect, useState } from "react"
import { useEnVivo } from "@/lib/en-vivo"

// CRM Tanda 1a: aviso discreto cuando el canal en vivo lleva más de 10 s caído.
// Mientras tanto la bandeja igual se actualiza cada 5 s (ver lib/en-vivo.ts).
export function EnVivoAviso() {
  const { conectado, caidoDesde } = useEnVivo()
  const [ahora, setAhora] = useState(() => Date.now())

  useEffect(() => {
    if (conectado) return
    const reloj = setInterval(() => setAhora(Date.now()), 2_000)
    return () => clearInterval(reloj)
  }, [conectado])

  if (conectado || caidoDesde === null || ahora - caidoDesde < 10_000) return null
  return (
    <div className="flex shrink-0 items-center justify-center gap-1.5 border-b border-border bg-amber-50 px-3 py-1 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      <WifiOff className="h-3.5 w-3.5" />
      Sin conexión en vivo, reintentando… Los mensajes nuevos pueden tardar unos segundos.
    </div>
  )
}
