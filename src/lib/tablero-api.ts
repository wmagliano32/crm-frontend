import { apiFetch } from "@/lib/api-client"

// CRM Tanda 6 (entrega B): números del Tablero. Solo lectura, solo admin.
export type ResumenTiempos = { cantidad: number; mediana_min: number | null; p90_min: number | null }

export type Tablero = {
  dias: number
  horario_habil: { desde: number; hasta: number }
  consultas: {
    total: number
    por_origen: Record<string, number>
    por_campana: { campana: string; consultas: number }[]
    por_semana: ({ semana: string } & Record<string, number | string>)[]
  }
  primera_respuesta: ResumenTiempos & {
    con_consulta: number
    sin_respuesta_de_persona: number
    por_persona: ({ usuario: string } & ResumenTiempos)[]
  }
  embudo: {
    etapas: { etapa: string; hoy: number; entraron_en_periodo: number }[]
    historial_desde: string | null
  }
  demos: {
    totales: { hechas: number; no_vino: number; sin_marcar: number; canceladas: number }
    agendadas_a_futuro: number
    por_semana: ({ semana: string } & Record<string, number | string>)[]
  }
  vendedores: {
    usuario: string
    consultas_atendidas: number
    demos_hechas: number
    demos_no_vino: number
    cerrados: number
  }[]
}

export function fetchTablero(dias: number): Promise<Tablero> {
  return apiFetch<Tablero>(`/api/sales/tablero/?dias=${dias}`)
}
