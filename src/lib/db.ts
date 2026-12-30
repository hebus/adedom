import Dexie, { type EntityTable } from "dexie"
import { bump, type Stamps } from "./merge"
import { NIR_KEY, setNir } from "./nir"
import { upgradeData, type Data, type Value } from "./schema"

export type Dossier = {
  id: string
  data: Data
  /** Version serveur sur laquelle repose la copie locale ; null tant que le dossier n'a jamais été envoyé. */
  baseVersion: number | null
  /** Compteur de modifications locales, pour détecter une saisie pendant un envoi. */
  rev: number
  dirty: 0 | 1
  updatedAt: string
  /** Renseigné à chaque remplacement des données par le serveur. */
  pulledAt?: string
  /** Identifiant du dossier dont ceci est la version concurrente. */
  conflictOf?: string
  /** Marques de version par champ, pour fusionner les transferts entre appareils (voir merge.ts). */
  stamps?: Stamps
}

export type Store = Dexie & {
  dossiers: EntityTable<Dossier, "id">
  /** Numéros de sécurité sociale chiffrés, jamais synchronisés (voir nir.ts). */
  secrets: EntityTable<{ id: string; iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer }, "id">
  keys: EntityTable<{ id: string; key: CryptoKey }, "id">
  meta: EntityTable<{ id: string; value: string }, "id">
}

export const db = new Dexie("adedom") as Store
db.version(1).stores({ dossiers: "id, dirty, updatedAt" })
db.version(2).stores({ secrets: "id", keys: "id" })
db.version(3).stores({ meta: "id" })

/** Identifiant de cet appareil dans les marques de version. */
export async function deviceId() {
  const saved = await db.meta.get("device")
  if (saved) return saved.value
  // « add » échoue si une autre fenêtre l'a créé entre-temps : on reprend alors le sien.
  await db.meta.add({ id: "device", value: crypto.randomUUID() }).catch(() => undefined)
  return (await db.meta.get("device"))!.value
}

export async function createDossier(data: Data) {
  const id = crypto.randomUUID()
  const device = await deviceId()
  const stamps = Object.fromEntries(Object.keys(data).map((key) => [key, bump({}, device)]))
  await db.dossiers.add({ id, data, stamps, baseVersion: null, rev: 1, dirty: 1, updatedAt: new Date().toISOString() })
  return id
}

/** N'écrit que le champ modifié, pour ne jamais écraser le reste avec un écran périmé. */
export async function setField(id: string, key: string, value: Value) {
  const device = await deviceId()
  const mark = (d: Dossier) => { d.stamps = { ...d.stamps, [key]: bump(d.stamps?.[key], device) } }
  if (key === NIR_KEY) {
    await setNir(db, id, String(value))
    await db.dossiers.where("id").equals(id).modify(mark)
    return
  }
  await db.dossiers.where("id").equals(id).modify((d) => {
    d.data = { ...upgradeData(d.data), [key]: value }
    mark(d)
    d.dirty = 1
    d.rev += 1
    d.updatedAt = new Date().toISOString()
  })
}
