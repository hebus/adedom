import qrcode from "qrcode-generator"

export function QrCode({ text, label }: { text: string; label: string }) {
  const qr = qrcode(0, "M")
  qr.addData(text)
  qr.make()
  const size = qr.getModuleCount()
  let path = ""
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`
  return (
    // Fond blanc même en thème sombre, avec la marge nécessaire à la lecture.
    <svg role="img" aria-label={label} viewBox={`-4 -4 ${size + 8} ${size + 8}`} shapeRendering="crispEdges" className="aspect-square w-full max-w-72 rounded-lg bg-white">
      <path d={path} fill="black" />
    </svg>
  )
}
