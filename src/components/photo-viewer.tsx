import { useEffect, useState } from "react"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog"

/** Photo en plein écran ; on passe de l'une à l'autre en glissant le doigt. `start` vaut null quand c'est fermé. */
export function PhotoViewer({ label, photos, start, onClose }: { label: string; photos: string[]; start: number | null; onClose: () => void }) {
  return (
    <Dialog open={start !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col rounded-none bg-background pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-none">
        {start !== null && <Slides label={label} photos={photos} start={start} />}
      </DialogContent>
    </Dialog>
  )
}

function Slides({ label, photos, start }: { label: string; photos: string[]; start: number }) {
  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(start)

  useEffect(() => {
    if (!api) return
    const select = () => setCurrent(api.selectedScrollSnap())
    api.on("select", select)
    return () => { api.off("select", select) }
  }, [api])

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <DialogTitle>{label} ({current + 1} / {photos.length})</DialogTitle>
        <DialogClose render={<Button variant="ghost" size="icon" aria-label="Fermer" />}><XIcon /></DialogClose>
      </div>
      <Carousel opts={{ startIndex: start }} setApi={setApi} className="flex min-h-0 flex-1 flex-col justify-center gap-3">
        <CarouselContent className="h-full">
          {photos.map((photo, i) => (
            <CarouselItem key={i} className="flex h-[75dvh] items-center justify-center">
              <img src={photo} alt={`${label}, photo ${i + 1} en grand`} draggable={false} className="max-h-full max-w-full object-contain select-none" />
            </CarouselItem>
          ))}
        </CarouselContent>
        {photos.length > 1 && (
          <div className="flex justify-center gap-6">
            <CarouselPrevious size="icon" className="static my-0" />
            <CarouselNext size="icon" className="static my-0" />
          </div>
        )}
      </Carousel>
    </>
  )
}
