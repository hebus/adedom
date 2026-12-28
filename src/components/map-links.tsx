import { cn } from "cn"
import { CarIcon, MapIcon, NavigationIcon, Share2Icon } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { appleMapsUrl, googleMapsUrl, mapQuery, wazeUrl } from "@/lib/maps"

/** Liens GPS : l'adresse n'est transmise à Apple, Google ou Waze que si l'on touche un de ces boutons et qu'il y a du réseau. */
export function MapLinks({ label, address }: { label: string; address: string }) {
  const query = mapQuery(address)
  if (!query) return null
  const link = cn(buttonVariants({ variant: "outline" }))

  async function share() {
    const url = googleMapsUrl(query) // s'ouvre sur tous les téléphones
    try {
      if (navigator.share) await navigator.share({ title: query, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.add({ type: "success", title: "Lien copié" })
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.add({ type: "error", title: "Partage impossible" })
    }
  }

  return (
    <div role="group" aria-label={`Itinéraire : ${label}`} className="flex flex-wrap gap-2 print:hidden">
      <a className={link} href={appleMapsUrl(query)} target="_blank" rel="noreferrer"><NavigationIcon data-icon="inline-start" />Plans</a>
      <a className={link} href={googleMapsUrl(query)} target="_blank" rel="noreferrer"><MapIcon data-icon="inline-start" />Google Maps</a>
      <a className={link} href={wazeUrl(query)} target="_blank" rel="noreferrer"><CarIcon data-icon="inline-start" />Waze</a>
      <Button type="button" variant="outline" onClick={() => void share()}><Share2Icon data-icon="inline-start" />Partager</Button>
    </div>
  )
}
