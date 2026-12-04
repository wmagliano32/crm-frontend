import { cn } from "@/lib/utils"

// Selector segmentado para opciones cortas (alternativa moderna al <select>).
function Segmentado<T extends string>({
  value,
  onChange,
  opciones,
  className,
  "aria-label": ariaLabel,
}: {
  value: T
  onChange: (v: T) => void
  opciones: { value: T; label: string }[]
  className?: string
  "aria-label"?: string
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("flex flex-wrap gap-1 rounded-xl bg-muted/70 p-1", className)}>
      {opciones.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
            value === o.value ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/8" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export { Segmentado }
