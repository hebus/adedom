// Communes par code postal, embarquées pour fonctionner hors ligne.
// Source : https://geo.api.gouv.fr/communes?fields=nom,codesPostaux (Licence Ouverte), reprise le 28/12/2026.
let table: Promise<Record<string, string[]>> | undefined

export async function communesFor(codePostal: string): Promise<string[]> {
  const code = codePostal.trim()
  if (!/^\d{5}$/.test(code)) return []
  table ??= import("./communes.json").then((m) => m.default as unknown as Record<string, string[]>)
  return (await table)[code] ?? []
}
