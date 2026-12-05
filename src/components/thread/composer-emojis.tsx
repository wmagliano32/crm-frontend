import { useState } from "react"
import { cn } from "@/lib/utils"

// CRM compositor: selector de emojis propio y chico (sin librería), agrupado
// por categoría, con una pestaña de recientes que se recuerda en el navegador.
// El teclado del sistema sigue andando para cualquier otro emoji.
const CLAVE_RECIENTES = "crm_emojis_recientes"
const MAX_RECIENTES = 16

const CATEGORIAS: { id: string; etiqueta: string; emojis: string[] }[] = [
  {
    id: "caras",
    etiqueta: "Caras",
    emojis: ["😀", "😃", "😄", "😁", "😅", "😂", "🙂", "😉", "😊", "😍", "🥰", "😘", "🤗", "🤔", "😐", "😕", "😢", "😭", "😮", "😱", "😴", "🙄", "😬", "😎"],
  },
  {
    id: "gestos",
    etiqueta: "Gestos",
    emojis: ["🙏", "👏", "🙌", "👍", "👎", "👌", "✌️", "🤝", "💪", "👋", "👀", "✅", "❌", "⚠️", "❗", "❓", "💯", "🔥", "⭐", "🎉", "❤️", "💙", "💚", "🚀"],
  },
  {
    id: "trabajo",
    etiqueta: "Trabajo",
    emojis: ["📅", "⏰", "📞", "📱", "💻", "📧", "📄", "📎", "📊", "💰", "💵", "🧾", "🏢", "🏠", "🔑", "☕"],
  },
]

function leerRecientes(): string[] {
  try {
    const crudo = localStorage.getItem(CLAVE_RECIENTES)
    const lista = crudo ? (JSON.parse(crudo) as unknown) : []
    return Array.isArray(lista) ? lista.filter((e): e is string => typeof e === "string").slice(0, MAX_RECIENTES) : []
  } catch {
    return []
  }
}

function guardarReciente(emoji: string) {
  try {
    const nuevos = [emoji, ...leerRecientes().filter((e) => e !== emoji)].slice(0, MAX_RECIENTES)
    localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(nuevos))
  } catch {
    // sin almacenamiento: simplemente no se recuerdan
  }
}

export function SelectorEmojis({ onElegir }: { onElegir: (emoji: string) => void }) {
  const [recientes, setRecientes] = useState<string[]>(leerRecientes)
  const categorias = recientes.length > 0 ? [{ id: "recientes", etiqueta: "Recientes", emojis: recientes }, ...CATEGORIAS] : CATEGORIAS
  const [activa, setActiva] = useState(categorias[0].id)
  const categoria = categorias.find((c) => c.id === activa) ?? categorias[0]

  function elegir(emoji: string) {
    guardarReciente(emoji)
    setRecientes(leerRecientes())
    onElegir(emoji)
  }

  return (
    <div className="aparecer absolute bottom-full left-0 z-20 mb-2 w-[19.5rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
      <div role="tablist" className="flex gap-0.5 border-b border-border/70 p-1.5">
        {categorias.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === categoria.id}
            onClick={() => setActiva(c.id)}
            className={cn(
              "rounded-md px-2 py-1 text-xs font-medium transition-colors",
              c.id === categoria.id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {c.etiqueta}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-8 gap-0.5 p-1.5">
        {categoria.emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="rounded-md p-1 text-lg leading-none transition-colors hover:bg-muted"
            onClick={() => elegir(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  )
}
