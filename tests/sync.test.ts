import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import { createDossier, db, setField } from "../src/lib/db"
import { syncAll, type Remote, type RemoteDossier } from "../src/lib/sync"

const server = new Map<string, RemoteDossier>()
const remote: Remote = {
  list: async () => [...server.values()].map(({ id, version }) => ({ id, version })),
  get: async (id) => structuredClone(server.get(id) ?? null),
  insert: async (d) => {
    if (server.has(d.id)) throw new Error("duplicate")
    server.set(d.id, { ...structuredClone(d), version: 1, updated_at: "2026-12-28" })
    return 1
  },
  update: async (id, data, base) => {
    const row = server.get(id)
    if (!row || row.version !== base) return null
    server.set(id, { ...row, data: structuredClone(data), version: base + 1 })
    return base + 1
  },
}
const otherDevice = (id: string, value: string) => remote.update(id, { nom: value }, server.get(id)!.version)

beforeEach(async () => { server.clear(); await db.dossiers.clear() })

test("envoie une saisie hors ligne puis reçoit les modifications d'un autre appareil", async () => {
  const id = await createDossier({ nom: "A" })
  await syncAll(db, remote)
  expect(server.get(id)!.data.nom).toBe("A")
  expect((await db.dossiers.get(id))!.dirty).toBe(0)
  await otherDevice(id, "B")
  await syncAll(db, remote)
  expect((await db.dossiers.get(id))!.data.nom).toBe("B")
})

test("conflit : les deux versions sont conservées, sur l'appareil et sur le serveur", async () => {
  const id = await createDossier({ nom: "A" })
  await syncAll(db, remote)
  await otherDevice(id, "serveur")
  await setField(id, "nom", "local")
  expect((await syncAll(db, remote)).conflicts).toBe(1)
  expect(server.get(id)!.data.nom).toBe("local")
  const copy = [...server.values()].find((d) => d.conflict_of === id)!
  expect(copy.data.nom).toBe("serveur")
  expect(await db.dossiers.count()).toBe(2)
  expect(await db.dossiers.where("dirty").equals(1).count()).toBe(0)
})

test("réponse perdue après l'envoi : pas de faux conflit ni de doublon", async () => {
  const id = await createDossier({ nom: "A", b: "1" })
  await remote.insert({ id, data: { b: "1", nom: "A" }, conflict_of: null })
  expect((await syncAll(db, remote)).conflicts).toBe(0)
  expect(server.size).toBe(1)
})

test("une saisie pendant l'envoi reste à envoyer", async () => {
  const id = await createDossier({ nom: "A" })
  await syncAll(db, { ...remote, insert: async (d) => { await setField(id, "nom", "AB"); return remote.insert(d) } })
  expect((await db.dossiers.get(id))!.dirty).toBe(1)
  await syncAll(db, remote)
  expect(server.get(id)!.data.nom).toBe("AB")
})
