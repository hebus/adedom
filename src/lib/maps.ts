/** Texte d'adresse à chercher : sans e-mail ni numéro de téléphone, qui feraient échouer la recherche. */
export function mapQuery(value: string) {
  return value
    .replace(/\S+@\S+/g, " ")
    .replace(/(?:\+33|\b0)\s?[1-9](?:[\s.-]?\d{2}){4}\b/g, " ")
    .replace(/\b(t[ée]l(éphone)?|portable|mail)\s*:/gi, " ")
    .split(/[\n,;]+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(", ")
}

export const appleMapsUrl = (query: string) => `https://maps.apple.com/?q=${encodeURIComponent(query)}`
export const wazeUrl = (query: string) => `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`
export const googleMapsUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
