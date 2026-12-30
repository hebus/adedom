// Le numéro de sécurité sociale ne quitte pas l'appareil : il est chiffré dans la table
// « secrets », que la synchronisation ignore, avec une clé non exportable.
import type { Store } from "./db"
import type { Data } from "./schema"
import { formatNir } from "./validation"

export const NIR_KEY = "id.nss"

export function withoutNir(data: Data): Data {
  const rest = { ...data }
  delete rest[NIR_KEY]
  return rest
}

/** Pour le récapitulatif et le PDF : seuls le premier chiffre et la clé restent lisibles. */
export const maskNir = (value: string) => formatNir(value).replace(/(?<=^.).*(?=..$)/, (middle) => middle.replace(/[^ ]/g, "•"))

async function deviceKey(db: Store) {
  const saved = await db.keys.get("nir")
  if (saved) return saved.key
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"])
  // « add » échoue si une autre fenêtre a créé la clé entre-temps : on reprend alors la sienne.
  await db.keys.add({ id: "nir", key }).catch(() => undefined)
  return (await db.keys.get("nir"))!.key
}

/** Ligne chiffrée prête à écrire dans « secrets ». */
export async function sealNir(db: Store, id: string, value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await deviceKey(db), new TextEncoder().encode(value))
  return { id, iv, cipher }
}

/** undefined : rien n'a été saisi sur cet appareil. */
export async function getNir(db: Store, id: string) {
  const row = await db.secrets.get(id)
  if (!row) return undefined
  const key = (await db.keys.get("nir"))!.key
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv }, key, row.cipher))
}

let writing: Promise<unknown> = Promise.resolve()

/** Les frappes successives sont écrites dans l'ordre. */
export function setNir(db: Store, id: string, value: string) {
  const next = writing.then(async () => { await db.secrets.put(await sealNir(db, id, value)) })
  writing = next.catch(() => undefined)
  return next
}

/** Chiffre un numéro encore en clair dans un dossier, sans remplacer celui déjà saisi ici. */
export async function stashNir(db: Store, id: string, data: Data) {
  const value = data[NIR_KEY]
  if (typeof value === "string" && value && !(await db.secrets.get(id))) await setNir(db, id, value)
}

/** Retire des dossiers les numéros en clair (saisies antérieures) ; ils repartent sans eux au serveur. */
export async function protectNir(db: Store) {
  let moved = 0
  for (const { id, data } of await db.dossiers.filter((d) => NIR_KEY in d.data).toArray()) {
    await stashNir(db, id, data)
    await db.dossiers.where("id").equals(id).modify((d) => {
      d.data = withoutNir(d.data)
      d.dirty = 1
      d.rev += 1
    })
    moved++
  }
  return moved
}
