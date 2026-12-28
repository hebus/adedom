import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import { createDossier, db, setField } from "../src/lib/db"
import { getNir, maskNir } from "../src/lib/nir"
import { syncAll, type Remote, type RemoteDossier } from "../src/lib/sync"

const NIR = "1 84 01 76 451 089 00"
const server = new Map<string, RemoteDossier>()
const sent: unknown[] = []
const remote: Remote = {
  list: async () => [...server.values()].map(({ id, version }) => ({ id, version })),
  get: async (id) => structuredClone(server.get(id) ?? null),
  insert: async (d) => {
    sent.push(d.data)
    server.set(d.id, { ...structuredClone(d), version: 1, updated_at: "2026-12-28" })
    return 1
  },
  update: async (id, data, base) => {
    const row = server.get(id)
    if (!row || row.version !== base) return null
    sent.push(data)
    server.set(id, { ...row, data: structuredClone(data), version: base + 1 })
    return base + 1
  },
}

beforeEach(async () => { server.clear(); sent.length = 0; await Promise.all([db.dossiers.clear(), db.secrets.clear()]) })

test("le numéro est chiffré sur l'appareil et n'est jamais envoyé", async () => {
  const id = await createDossier({ nom: "A" })
  await setField(id, "id.nss", NIR)
  await syncAll(db, remote)
  expect(await getNir(db, id)).toBe(NIR)
  expect(JSON.stringify([sent, await db.dossiers.toArray()])).not.toContain("451")
  expect(new TextDecoder().decode((await db.secrets.get(id))!.cipher)).not.toContain("451")
  expect((await db.keys.get("nir"))!.key.extractable).toBe(false)
})

test("un numéro resté en clair est retiré du dossier et du serveur, sans conflit", async () => {
  server.set("x", { id: "x", data: { nom: "A", "id.nss": NIR }, version: 3, updated_at: "2026-12-28", conflict_of: null })
  const { conflicts } = await syncAll(db, remote)
  expect(conflicts).toBe(0)
  expect(server.get("x")!.data).toEqual({ nom: "A" })
  expect((await db.dossiers.get("x"))!.data).toEqual({ nom: "A" })
  expect(await getNir(db, "x")).toBe(NIR)
})

test("saisies successives et masquage", async () => {
  const id = await createDossier({})
  await Promise.all(["1", "1 8", "1 84"].map((value) => setField(id, "id.nss", value)))
  expect(await getNir(db, id)).toBe("1 84")
  expect(maskNir(NIR)).toBe("1 •• •• •• ••• ••• 00")
  expect(maskNir("")).toBe("")
})
