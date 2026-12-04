import { useQuery } from "@tanstack/react-query"
import { Search, X } from "lucide-react"
import { useState } from "react"
import { Input } from "@/components/ui/input"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { searchLeadMessages } from "@/lib/messages-api"
import { formatDaySeparator, formatMessageTime } from "@/lib/thread-format"

// CRM Tanda 1b: buscar dentro del chat. Lista los mensajes que tienen el texto;
// tocar uno lleva hasta él si ya está cargado en el hilo, y si no, avisa que
// hay que cargar los anteriores.
export function BuscarEnChat({ leadId, onCerrar }: { leadId: number; onCerrar: () => void }) {
  const [q, setQ] = useState("")
  const buscado = useDebouncedValue(q.trim(), 300)
  const [aviso, setAviso] = useState<string | null>(null)
  const resultados = useQuery({
    queryKey: ["lead-thread-buscar", leadId, buscado],
    queryFn: () => searchLeadMessages(leadId, buscado),
    enabled: buscado.length >= 2,
    staleTime: 15_000,
  })

  function irA(id: number) {
    const elemento = document.getElementById(`msg-${id}`)
    if (!elemento) {
      setAviso("Ese mensaje es más viejo que lo cargado: usá \"Cargar anteriores\" y volvé a tocarlo.")
      return
    }
    setAviso(null)
    elemento.scrollIntoView({ behavior: "smooth", block: "center" })
    elemento.animate([{ backgroundColor: "rgba(250, 204, 21, 0.35)" }, { backgroundColor: "transparent" }], {
      duration: 1600,
    })
  }

  return (
    <div className="flex max-h-72 shrink-0 flex-col border-b border-border bg-muted/30">
      <div className="flex items-center gap-2 p-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar en este chat…"
            className="pl-8"
            onKeyDown={(e) => e.key === "Escape" && onCerrar()}
          />
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar la búsqueda" className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      {aviso && <p className="px-3 pb-1 text-xs text-amber-700 dark:text-amber-300">{aviso}</p>}
      <div className="overflow-y-auto">
        {buscado.length >= 2 && resultados.isLoading && <p className="px-3 py-2 text-xs text-muted-foreground">Buscando…</p>}
        {resultados.isError && <p className="px-3 py-2 text-xs text-destructive">No se pudo buscar.</p>}
        {resultados.data && resultados.data.results.length === 0 && (
          <p className="px-3 py-2 text-xs text-muted-foreground">Sin resultados.</p>
        )}
        {resultados.data?.results.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => irA(m.id)}
            className="flex w-full flex-col border-t border-border/60 px-3 py-1.5 text-left text-xs hover:bg-muted"
          >
            <span className="text-[10px] text-muted-foreground">
              {m.direction === "IN" ? "Contacto" : m.sent_by_name || "Nosotros"} · {formatDaySeparator(m.created_at)}{" "}
              {formatMessageTime(m.created_at)}
            </span>
            <span className="line-clamp-2">{m.text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
