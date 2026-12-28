export const MAX_PHOTOS = 3
const MAX_SIDE = 1280
const QUALITY = 0.75

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Safari sait afficher le WebP mais pas le produire depuis un canvas : il rend alors un PNG. */
async function toWebp(canvas: HTMLCanvasElement) {
  const native = canvas.toDataURL("image/webp", QUALITY)
  if (native.startsWith("data:image/webp")) return native
  // Encodeur WebAssembly, chargé seulement ici et mis en cache pour le hors ligne.
  const { default: encode } = await import("@jsquash/webp/encode")
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height)
  return dataUrl(new Blob([await encode(pixels, { quality: QUALITY * 100 })], { type: "image/webp" }))
}

/** Réduit une photo avant de la ranger dans le dossier : elle part ensuite avec la synchronisation. */
export async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode() // l'orientation EXIF est appliquée par le navigateur
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await toWebp(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}
