// Moteur de synchronisation, indépendant du serveur : remplacer `Remote` suffit pour
// envoyer les dossiers vers une autre application (hébergeur HDS par exemple).
import type { Dossier, Store } from "./db"
import { protectNir, stashNir, withoutNir } from "./nir"
import type { Data } from "./schema"

export type RemoteDossier = { id: string; data: Data; version: number; updated_at: string; conflict_of: string | null }

export interface Remote {
  list(): Promise<{ id: string; version: number }[]>
  get(id: string): Promise<RemoteDossier | null>
  insert(d: { id: string; data: Data; conflict_of: string | null }): Promise<number>
  /** Renvoie la nouvelle version, ou null si la version serveur n'est plus `baseVersion`. */
  update(id: string, data: Data, baseVersion: number): Promise<number | null>
}

const stable = (data: Data) => JSON.stringify(Object.keys(data).sort().map((k) => [k, data[k]]))

async function markSent(db: Store, id: string, version: number, sentRev: number) {
  await db.dossiers.where("id").equals(id).modify((d) => {
    d.baseVersion = version
    if (d.rev === sentRev) d.dirty = 0
  })
}

/** Conserve la version serveur sous un nouvel identifiant ; la version locale sera renvoyée sur l'original. */
async function keepBoth(db: Store, local: Dossier, server: RemoteDossier) {
  await db.transaction("rw", db.dossiers, async () => {
    await db.dossiers.add({
      id: crypto.randomUUID(), data: server.data, baseVersion: null, rev: 1, dirty: 1,
      updatedAt: server.updated_at, conflictOf: local.id,
    })
    await db.dossiers.where("id").equals(local.id).modify((d) => { d.baseVersion = server.version })
  })
}

async function push(db: Store, remote: Remote, id: string): Promise<number> {
  let conflicts = 0
  // Deux tours au plus : le second renvoie la version locale après un conflit.
  for (let attempt = 0; attempt < 2; attempt++) {
    const local = await db.dossiers.get(id)
    if (!local || !local.dirty) break
    const data = withoutNir(local.data)
    if (local.baseVersion !== null) {
      const version = await remote.update(id, data, local.baseVersion)
      if (version !== null) { await markSent(db, id, version, local.rev); break }
    }
    const server = await remote.get(id)
    if (!server) {
      const version = await remote.insert({ id, data, conflict_of: local.conflictOf ?? null })
      await markSent(db, id, version, local.rev)
      break
    }
    // Envoi déjà reçu mais dont la réponse s'est perdue : pas un conflit.
    if (stable(withoutNir(server.data)) === stable(data)) { await markSent(db, id, server.version, local.rev); break }
    await keepBoth(db, local, server)
    conflicts++
  }
  return conflicts
}

async function pull(db: Store, remote: Remote) {
  for (const { id, version } of await remote.list()) {
    const local = await db.dossiers.get(id)
    if (local && (local.dirty || local.baseVersion === version)) continue
    const server = await remote.get(id)
    if (!server) continue
    if (local) await stashNir(db, id, local.data)
    await db.transaction("rw", db.dossiers, async () => {
      // Une saisie a pu avoir lieu pendant la requête.
      if ((await db.dossiers.get(id))?.dirty) return
      await db.dossiers.put({
        id, data: server.data, baseVersion: server.version, rev: (local?.rev ?? 0) + 1, dirty: 0,
        updatedAt: server.updated_at, pulledAt: `${server.version}`, conflictOf: server.conflict_of ?? undefined,
      })
    })
  }
}

export async function syncAll(db: Store, remote: Remote) {
  let conflicts = 0
  const dirtyIds = () => db.dossiers.where("dirty").equals(1).primaryKeys()
  for (const id of await dirtyIds()) conflicts += await push(db, remote, id)
  // Les copies créées pendant le premier passage partent immédiatement.
  if (conflicts) for (const id of await dirtyIds()) await push(db, remote, id)
  await pull(db, remote)
  // Les dossiers reçus ou anciens qui portent encore le numéro sont nettoyés, puis renvoyés.
  if (await protectNir(db)) for (const id of await dirtyIds()) await push(db, remote, id)
  return { conflicts }
}
