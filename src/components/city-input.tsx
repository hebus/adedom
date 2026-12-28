import { useEffect, useEffectEvent, useState } from "react"
import { Input } from "@/components/ui/input"
import { communesFor } from "@/lib/communes"

/** Liste des communes du code postal ; saisie libre s'il est absent ou inconnu (CEDEX, étranger). */
export function CityInput({ id, zip, value, onChange }: { id: string; zip: string; value: string; onChange: (v: string) => void }) {
  const [found, setFound] = useState<{ zip: string; cities: string[] }>({ zip: "", cities: [] })
  const cities = found.zip === zip ? found.cities : []

  // Une seule commune possible : elle est remplie d'office.
  const prefill = useEffectEvent((list: string[]) => {
    if (list.length === 1 && !value) onChange(list[0])
  })

  useEffect(() => {
    let current = true
    void communesFor(zip).then((list) => {
      if (!current) return
      setFound({ zip, cities: list })
      prefill(list)
    })
    return () => { current = false }
  }, [zip])

  if (!cities.length) return <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} />

  return (
    // Liste native : la molette de l'iPhone reste lisible avec 40 communes.
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
      className="h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
      <option value="">Choisir la ville…</option>
      {value && !cities.includes(value) && <option value={value}>{value}</option>}
      {cities.map((city) => <option key={city} value={city}>{city}</option>)}
    </select>
  )
}
