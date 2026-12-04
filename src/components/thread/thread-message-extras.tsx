import { MapPin, UserRound } from "lucide-react"
import type { ContactoEntrante, ThreadMessage, UbicacionEntrante } from "@/lib/types"
import { cn } from "@/lib/utils"

// CRM Tanda 1b: lo que el contacto manda además del texto y que antes se veía
// como un globo vacío o un archivo .bin: ubicación, tarjetas de contacto y el
// mensaje citado al responder.

function esUbicacion(valor: unknown): valor is UbicacionEntrante {
  return Boolean(valor && typeof valor === "object" && "latitud" in valor && "longitud" in valor)
}

function esListaDeContactos(valor: unknown): valor is ContactoEntrante[] {
  return Array.isArray(valor) && valor.every((c) => c && typeof c === "object" && "nombre" in c)
}

export function MensajeCitado({ message, sobreColor }: { message: ThreadMessage; sobreColor: boolean }) {
  const cita = message.cita
  if (!cita) return null
  return (
    <button
      type="button"
      onClick={() => document.getElementById(`msg-${cita.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
      className={cn(
        "mb-1.5 block w-full rounded-md border-l-4 px-2 py-1 text-left text-xs",
        sobreColor ? "border-primary-foreground/60 bg-primary-foreground/15" : "border-primary/60 bg-background/60"
      )}
      title="Ir al mensaje citado"
    >
      <span className="block font-medium">{cita.direction === "IN" ? "Contacto" : "Nosotros"}</span>
      <span className="line-clamp-2 opacity-80">{cita.text || "Archivo"}</span>
    </button>
  )
}

export function ExtrasDelMensaje({ message }: { message: ThreadMessage }) {
  const ubicacion = message.payload?.ubicacion
  const contactos = message.payload?.contactos
  return (
    <>
      {esUbicacion(ubicacion) && (
        <a
          href={`https://www.google.com/maps?q=${encodeURIComponent(`${ubicacion.latitud},${ubicacion.longitud}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 flex items-start gap-2 rounded-lg border border-border bg-background/70 p-2 text-xs text-foreground hover:bg-background"
        >
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span className="min-w-0">
            <span className="block font-medium">{ubicacion.nombre || "Ubicación"}</span>
            {ubicacion.direccion && <span className="block text-muted-foreground">{ubicacion.direccion}</span>}
            <span className="block text-primary underline">Ver en el mapa</span>
          </span>
        </a>
      )}
      {esListaDeContactos(contactos) &&
        contactos.map((contacto, i) => (
          <div
            key={`${contacto.nombre}-${i}`}
            className="mt-1 flex items-start gap-2 rounded-lg border border-border bg-background/70 p-2 text-xs text-foreground"
          >
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              <span className="block font-medium">{contacto.nombre || "Contacto"}</span>
              {contacto.telefonos.map((telefono) => (
                <a key={telefono} href={`tel:${telefono.replace(/[^\d+]/g, "")}`} className="block text-primary underline">
                  {telefono}
                </a>
              ))}
            </span>
          </div>
        ))}
    </>
  )
}
