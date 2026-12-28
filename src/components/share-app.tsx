import { QrCodeIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

// Copie de qr-redirect/qrcodes/adedom.png : le code mène à la redirection, dont la cible peut changer
// sans réimprimer. Incluse dans l'application pour s'afficher hors ligne.
const QR_IMAGE = `${import.meta.env.BASE_URL}qr-adedom.png`
const QR_URL = "https://hebus.github.io/qr-redirect/?r=adedom"

export function ShareApp() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>
        <QrCodeIcon data-icon="inline-start" />Partager
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Partager l'application</DialogTitle>
          <DialogDescription>À scanner avec l'appareil photo d'un autre téléphone ou d'une tablette.</DialogDescription>
        </DialogHeader>
        <img src={QR_IMAGE} alt="QR code d'accès à l'application adédom" className="aspect-square w-full rounded-lg bg-white" />
        <a href={QR_URL} target="_blank" rel="noreferrer" className="text-center break-all underline">{QR_URL}</a>
      </DialogContent>
    </Dialog>
  )
}
