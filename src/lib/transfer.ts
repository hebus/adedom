// Contenu d'un transfert entre appareils : préparation, contrôle à la réception et import.
import type { Dossier, Store } from "./db"
import { merge, resolve, type Conflict, type Side, type Stamps, type Version } from "./merge"
import { NIR_KEY, getNir, sealNir, withoutNir } from "./nir"
import { CRENEAUX, JOURS, STEPS, displayName, planningKey, upgradeData, type Data, type Field, type Value } from "./schema"

export const MAX_BYTES = 100 * 1024 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/

type Info = { kind: Field["kind"] | "count"; label: string }

/** Libellé et nature d'une clé de dossier ; undefined pour une clé inconnue. */
export function fieldInfo(key: string): Info | undefined {
  for (const step of STEPS) {
    for (const section of step.sections) {
      if (section.type === "planning") {
        for (const jour of JOURS) {
          const creneau = CRENEAUX.find((c) => planningKey(jour, c) === key)
          if (creneau) return { kind: "hours", label: `${section.title} · ${jour} · ${creneau}` }
        }
      } else if (section.type === "repeat") {
        if (key === `${section.key}.count`) return { kind: "count", label: section.title }
        const [, prefix, index, name] = /^([^.]+)\.(\d{1,2})\.(.+)$/.exec(key) ?? []
        const field = prefix === section.key ? section.fields.find((f) => f.key === name) : undefined
        if (field) return { kind: field.kind, label: `${section.itemLabel} ${Number(index) + 1} · ${field.label}` }
      } else {
        const field = section.fields.find((f) => f.key === key)
        if (field) return { kind: field.kind, label: `${section.title} · ${field.label}` }
      }
    }
  }
}

function isValid(kind: Info["kind"], value: unknown): value is Value {
  if (kind === "photos") return Array.isArray(value) && value.length <= 10 && value.every((v) => typeof v === "string" && IMAGE.test(v))
  if (kind === "signature") return typeof value === "string" && (value === "" || IMAGE.test(value))
  if (kind === "multi") return Array.isArray(value) && value.length <= 100 && value.every((v) => typeof v === "string" && v.length <= 500)
  return typeof value === "string" && value.length <= 20_000
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)

/** Ne garde que les champs du formulaire, avec des valeurs et des marques bien formées. */
function clean(data: Record<string, unknown>, stamps: Record<string, unknown>): Version {
  const out: Version = { data: {}, stamps: {} }
  for (const [key, value] of Object.entries(data)) {
    const info = fieldInfo(key)
    if (info && isValid(info.kind, value)) out.data[key] = value
  }
  for (const [key, stamp] of Object.entries(stamps)) {
    if (!fieldInfo(key) || !isObject(stamp)) continue
    const entries = Object.entries(stamp).filter(([device, n]) => UUID.test(device) && Number.isSafeInteger(n) && (n as number) > 0)
    if (entries.length) out.stamps[key] = Object.fromEntries(entries) as Stamps[string]
  }
  return out
}

/** La version d'un dossier telle qu'elle s'échange : champs découpés, numéro déchiffré. */
async function versionOf(db: Store, dossier: Dossier): Promise<Version> {
  const data: Data = upgradeData(dossier.data)
  const nir = await getNir(db, dossier.id)
  if (nir !== undefined) data[NIR_KEY] = nir
  return clean(data, dossier.stamps ?? {})
}

export type Package = { dossiers: (Version & { id: string })[] }

export async function buildPackage(db: Store, ids: string[], withPhotos: boolean): Promise<string> {
  const dossiers = []
  for (const dossier of await db.dossiers.bulkGet(ids)) {
    if (!dossier) continue
    const version = await versionOf(db, dossier)
    if (!withPhotos) {
      for (const key of new Set([...Object.keys(version.data), ...Object.keys(version.stamps)])) {
        if (fieldInfo(key)?.kind !== "photos") continue
        delete version.data[key]
        delete version.stamps[key]
      }
    }
    dossiers.push({ id: dossier.id, ...version })
  }
  return JSON.stringify({ app: "adedom", v: 1, dossiers })
}

/** Le paquet vient d'un autre appareil : tout est vérifié. */
export function parsePackage(text: string): Package {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { raw = null }
  if (!isObject(raw) || raw.app !== "adedom" || !Array.isArray(raw.dossiers) || raw.dossiers.length > 1000) {
    throw new Error("Transfert illisible : ce n'est pas un export de cette application.")
  }
  if (raw.v !== 1) throw new Error("Version d'export inconnue : mettez à jour les deux appareils.")
  const seen = new Set<string>()
  const dossiers = raw.dossiers.flatMap((d: unknown) => {
    if (!isObject(d) || typeof d.id !== "string" || !UUID.test(d.id) || seen.has(d.id) || !isObject(d.data) || !isObject(d.stamps)) return []
    seen.add(d.id)
    return [{ id: d.id, ...clean(d.data, d.stamps) }]
  })
  return { dossiers }
}

export type ImportItem = {
  id: string
  name: string
  status: "new" | "changed" | "same"
  incoming: Version
  merged: Version
  conflicts: Conflict[]
}

const serialize = ({ data, stamps }: Version) => JSON.stringify([data, stamps], (_, v) =>
  isObject(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v)

export async function planImport(db: Store, { dossiers }: Package): Promise<ImportItem[]> {
  const items: ImportItem[] = []
  for (const { id, ...incoming } of dossiers) {
    const local = await db.dossiers.get(id)
    if (!local) {
      items.push({ id, name: displayName(incoming.data), status: "new", incoming, merged: incoming, conflicts: [] })
      continue
    }
    const mine = await versionOf(db, local)
    const { conflicts, ...merged } = merge(mine, incoming)
    const status = conflicts.length || serialize(mine) !== serialize(merged) ? "changed" : "same"
    items.push({ id, name: displayName(mine.data), status, incoming, merged, conflicts })
  }
  return items
}

/** `choices[id du dossier][clé]` : la valeur retenue pour chaque conflit. Tout est écrit, ou rien. */
export async function applyImport(db: Store, items: ImportItem[], choices: Record<string, Record<string, Side>>, device: string) {
  const writes: { id: string; version: Version; secret: Awaited<ReturnType<typeof sealNir>> | null }[] = []
  for (const item of items) {
    if (item.status === "same") continue
    const version = resolve(item.merged, item.incoming, item.conflicts, choices[item.id] ?? {}, device)
    const nir = version.data[NIR_KEY]
    // Le chiffrement se fait avant la transaction, qu'un appel à Web Crypto refermerait.
    writes.push({ id: item.id, version, secret: typeof nir === "string" ? await sealNir(db, item.id, nir) : null })
  }
  await db.transaction("rw", db.dossiers, db.secrets, async () => {
    for (const { id, version, secret } of writes) {
      const local = await db.dossiers.get(id)
      const now = new Date().toISOString()
      await db.dossiers.put({
        ...local, id, data: { ...local?.data, ...withoutNir(version.data) }, stamps: { ...local?.stamps, ...version.stamps },
        baseVersion: local?.baseVersion ?? null, rev: (local?.rev ?? 0) + 1, dirty: 1, updatedAt: now,
        // Réaffiche un formulaire resté ouvert.
        pulledAt: now,
      })
      if (secret) await db.secrets.put(secret)
    }
  })
}
