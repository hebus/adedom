import { useRef, useState } from "react"
import { CameraIcon, ImagesIcon, Trash2Icon } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { PhotoViewer } from "@/components/photo-viewer"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { MAX_PHOTOS, shrinkPhoto } from "@/lib/photo"

export function PhotoInput({ label, photos, onChange }: { label: string; photos: string[]; onChange: (photos: string[]) => void }) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)
  const [viewing, setViewing] = useState<number | null>(null)

  async function add(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = "" // permet de reprendre la même photo
    if (!file) return
    setBusy(true)
    try {
      onChange([...photos, await shrinkPhoto(file)])
    } catch {
      toast.add({ type: "error", title: "Photo illisible", description: "Reprenez la photo ou choisissez une autre image." })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {photos.length > 0 && (
        <ul className="grid w-full grid-cols-3 gap-2">
          {photos.map((photo, i) => (
            <li key={i} className="flex flex-col gap-1">
              <button type="button" aria-label={`Agrandir la photo ${i + 1}`} onClick={() => setViewing(i)} className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring">
                <img src={photo} alt={`${label}, photo ${i + 1}`} className="aspect-square w-full rounded-lg border object-cover" />
              </button>
              <Button type="button" variant="ghost" disabled={busy} aria-label={`Supprimer la photo ${i + 1}`} onClick={() => setRemoving(i)}>
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {/* Android n'ouvre que la galerie sans `capture` : il faut un champ par usage. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={add} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" onChange={add} />
      {photos.length < MAX_PHOTOS && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => camera.current?.click()}>
            {busy ? <Spinner data-icon="inline-start" /> : <CameraIcon data-icon="inline-start" />}
            Prendre une photo
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => gallery.current?.click()}>
            <ImagesIcon data-icon="inline-start" />Galerie
          </Button>
        </div>
      )}
      <PhotoViewer label={label} photos={photos} start={viewing} onClose={() => setViewing(null)} />
      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette photo ?</AlertDialogTitle>
            <AlertDialogDescription>Elle sera retirée du dossier.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { onChange(photos.filter((_, i) => i !== removing)); setRemoving(null) }}>Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
