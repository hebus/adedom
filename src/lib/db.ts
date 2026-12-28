import Dexie, { type EntityTable } from "dexie"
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
}

export type Store = Dexie & {
  dossiers: EntityTable<Dossier, "id">
  /** Numéros de sécurité sociale chiffrés, jamais synchronisés (voir nir.ts). */
  secrets: EntityTable<{ id: string; iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer }, "id">
  keys: EntityTable<{ id: string; key: CryptoKey }, "id">
}

export const db = new Dexie("adedom") as Store
db.version(1).stores({ dossiers: "id, dirty, updatedAt" })
db.version(2).stores({ secrets: "id", keys: "id" })

export async function createDossier(data: Data) {
  const id = crypto.randomUUID()
  await db.dossiers.add({ id, data, baseVersion: null, rev: 1, dirty: 1, updatedAt: new Date().toISOString() })
  return id
}

/** N'écrit que le champ modifié, pour ne jamais écraser le reste avec un écran périmé. */
export async function setField(id: string, key: string, value: Value) {
  if (key === NIR_KEY) {
    await setNir(db, id, String(value))
    return
  }
  await db.dossiers.where("id").equals(id).modify((d) => {
    d.data = { ...upgradeData(d.data), [key]: value }
    d.dirty = 1
    d.rev += 1
    d.updatedAt = new Date().toISOString()
  })
}
