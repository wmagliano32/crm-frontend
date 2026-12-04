import { Volume2, VolumeX } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { setSonidoActivado, sonarMensajeNuevo, sonidoActivado } from "@/lib/sonido"

// CRM Tanda 1a (decisión T1-6): sonido al entrar un mensaje, encendido por
// defecto; cada uno lo apaga en su navegador.
export function SonidoButton() {
  const [activado, setActivado] = useState(sonidoActivado)

  function alternar() {
    const siguiente = !activado
    setSonidoActivado(siguiente)
    setActivado(siguiente)
    if (siguiente) sonarMensajeNuevo()
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={alternar}
      aria-label={activado ? "Apagar el sonido de mensajes nuevos" : "Prender el sonido de mensajes nuevos"}
      title={activado ? "Sonido de mensajes nuevos: prendido" : "Sonido de mensajes nuevos: apagado"}
    >
      {activado ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
    </Button>
  )
}
