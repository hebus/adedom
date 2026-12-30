import { useEffect, useEffectEvent, useRef, useState } from "react"

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
declare const BarcodeDetector: { new (o: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> }

/** Caméra arrière ; BarcodeDetector s'il sait lire les QR, sinon jsQR. La caméra s'arrête à la fermeture. */
export function QrScanner({ onRead }: { onRead: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [message, setMessage] = useState("Visez le QR code affiché sur l'autre appareil.")
  const read = useEffectEvent(onRead)

  useEffect(() => {
    let stream: MediaStream | null = null
    let dead = false
    const stop = () => { dead = true; stream?.getTracks().forEach((t) => t.stop()); stream = null }
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      } catch {
        return setMessage("Caméra indisponible ou refusée : collez le code ci-dessous.")
      }
      const el = video.current
      if (dead || !el) return stop()
      el.srcObject = stream
      await el.play().catch(() => undefined)

      let native: Detector | null = null
      if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats().catch((): string[] => [])).includes("qr_code")) {
        native = new BarcodeDetector({ formats: ["qr_code"] })
      }
      const jsQR = native ? null : (await import("jsqr")).default
      const canvas = document.createElement("canvas")
      const context = canvas.getContext("2d", { willReadFrequently: true })!

      async function detect() {
        if (native) return (await native.detect(el!))[0]?.rawValue
        const scale = Math.min(1, 1280 / el!.videoWidth)
        canvas.width = Math.round(el!.videoWidth * scale)
        canvas.height = Math.round(el!.videoHeight * scale)
        context.drawImage(el!, 0, 0, canvas.width, canvas.height)
        const image = context.getImageData(0, 0, canvas.width, canvas.height)
        return jsQR!(image.data, image.width, image.height, { inversionAttempts: "dontInvert" })?.data
      }
      async function tick() {
        if (dead) return
        const text = el!.readyState >= 2 && el!.videoWidth ? await detect().catch(() => undefined) : undefined
        if (dead) return
        if (text) read(text)
        requestAnimationFrame(() => void tick())
      }
      void tick()
    })()
    return stop
  }, [])

  return (
    <div className="flex flex-col gap-2">
      <video ref={video} playsInline muted aria-label="Image de la caméra" className="aspect-square w-full max-w-sm rounded-lg bg-black object-cover" />
      <p role="status" className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}
