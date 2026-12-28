import { useRef } from "react"
import { EraserIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export function SignaturePad({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const drawing = useRef(false)

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget
    const box = canvas.getBoundingClientRect()
    return [((e.clientX - box.left) * canvas.width) / box.width, ((e.clientY - box.top) * canvas.height) / box.height] as const
  }

  function end(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    drawing.current = false
    onChange(e.currentTarget.toDataURL("image/png"))
  }

  if (value) {
    return (
      <div className="flex flex-col items-start gap-2">
        <img src={value} alt={`${label} enregistrée`} className="aspect-3/1 w-full max-w-xl rounded-lg border bg-white" />
        <Button variant="outline" onClick={() => onChange("")}><EraserIcon data-icon="inline-start" />Effacer et signer à nouveau</Button>
      </div>
    )
  }

  return (
    <canvas
      width={600}
      height={200}
      role="img"
      aria-label={`${label} : zone à signer au doigt ou au stylet`}
      className="aspect-3/1 w-full max-w-xl touch-none rounded-lg border-2 border-dashed border-input bg-white"
      onPointerDown={(e) => {
        drawing.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        const ctx = e.currentTarget.getContext("2d")!
        ctx.lineWidth = 2.5
        ctx.lineCap = "round"
        ctx.beginPath()
        ctx.moveTo(...point(e))
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return
        const ctx = e.currentTarget.getContext("2d")!
        ctx.lineTo(...point(e))
        ctx.stroke()
      }}
      onPointerUp={end}
      onPointerCancel={end}
    />
  )
}
