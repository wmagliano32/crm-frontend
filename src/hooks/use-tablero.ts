import { useQuery } from "@tanstack/react-query"
import { fetchTablero } from "@/lib/tablero-api"

export function useTablero(dias: number) {
  return useQuery({ queryKey: ["tablero", dias], queryFn: () => fetchTablero(dias), staleTime: 60_000 })
}
