import { QrCodeIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

// Copie de qr-redirect/qrcodes/adedom.png : le code mène à la redirection, dont la cible peut changer
// sans réimprimer. Incluse dans l'application pour s'afficher hors ligne.
const QR_IMAGE = `${import.meta.env.BASE_URL}qr-adedom.png`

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
      </DialogContent>
    </Dialog>
  )
}
