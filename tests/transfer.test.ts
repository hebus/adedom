import "fake-indexeddb/auto"
import { beforeEach, expect, test } from "vitest"
import { createDossier, db, deviceId, setField } from "../src/lib/db"
import { merge, type Side } from "../src/lib/merge"
import { getNir } from "../src/lib/nir"
import { applyImport, buildPackage, parsePackage, planImport } from "../src/lib/transfer"

const NIR = "1 84 01 76 451 089 00"
const PHOTO = "data:image/webp;base64,AAAA"
const A = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
const B = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
const v = (value: string, stamp?: Record<string, number>) => ({ data: { "id.ville": value }, stamps: stamp ? { "id.ville": stamp } : {} })

test("une modification d'un seul côté est reprise, des deux côtés elle est en conflit", () => {
  expect(merge(v("Lyon", { [A]: 1 }), v("Bron", { [A]: 1, [B]: 1 })).data["id.ville"]).toBe("Bron")
  expect(merge(v("Bron", { [A]: 2 }), v("Lyon", { [A]: 1 })).data["id.ville"]).toBe("Bron")
  expect(merge(v("Bron", { [A]: 2 }), v("Caluire", { [A]: 1, [B]: 1 })).conflicts).toHaveLength(1)
  // Un effacement face à une modification est aussi un conflit.
  expect(merge(v("", { [A]: 2 }), v("Caluire", { [A]: 1, [B]: 1 })).conflicts).toHaveLength(1)
})

test("sans marque : la valeur remplie est reprise, deux valeurs différentes sont en conflit", () => {
  expect(merge(v(""), v("Lyon")).data["id.ville"]).toBe("Lyon")
  expect(merge(v("Lyon"), v("")).data["id.ville"]).toBe("Lyon")
  expect(merge(v("Lyon"), v("Bron")).conflicts).toHaveLength(1)
})

const wipe = () => Promise.all([db.dossiers.clear(), db.secrets.clear()])
beforeEach(wipe)

/** Simule l'autre appareil : la base est vidée, puis remplie avec le paquet reçu. */
async function onNewDevice(text: string) {
  await wipe()
  await applyImport(db, await planImport(db, parsePackage(text)), {}, B)
}

test("un dossier arrive avec son numéro rechiffré, sans les photos si elles sont exclues", async () => {
  const id = await createDossier({ "id.nomNaissance": "Martin" })
  await setField(id, "id.nss", NIR)
  await setField(id, "logement.gaz.photos", [PHOTO])
  expect(parsePackage(await buildPackage(db, [id], true)).dossiers[0].data["logement.gaz.photos"]).toEqual([PHOTO])
  const text = await buildPackage(db, [id], false)
  expect(text).not.toContain(PHOTO)
  await onNewDevice(text)
  expect(await getNir(db, id)).toBe(NIR)
  expect(JSON.stringify(await db.dossiers.toArray())).not.toContain("451")
  expect((await db.dossiers.get(id))!.data["id.nomNaissance"]).toBe("Martin")
})

test("conflit résolu, puis retour vers l'émetteur sans nouveau conflit", async () => {
  const id = await createDossier({ "id.nomNaissance": "Martin" })
  await setField(id, "id.ville", "Lyon")
  const original = await db.dossiers.get(id)
  const sent = await buildPackage(db, [id], true)
  await onNewDevice(sent)
  await db.dossiers.where("id").equals(id).modify((d) => {
    d.data = { ...d.data, "id.ville": "Bron" }
    d.stamps = { ...d.stamps, "id.ville": { ...d.stamps!["id.ville"], [B]: 1 } }
  })
  const fromB = await buildPackage(db, [id], true)

  await wipe()
  await db.dossiers.add(original!)
  await setField(id, "id.ville", "Caluire")
  const items = await planImport(db, parsePackage(fromB))
  expect(items[0].conflicts).toEqual([{ key: "id.ville", local: "Caluire", incoming: "Bron" }])
  await expect(applyImport(db, items, {}, await deviceId())).rejects.toThrow()
  expect((await db.dossiers.get(id))!.data["id.ville"]).toBe("Caluire")
  const choices: Record<string, Record<string, Side>> = { [id]: { "id.ville": "incoming" } }
  await applyImport(db, items, choices, await deviceId())
  expect((await db.dossiers.get(id))!.data["id.ville"]).toBe("Bron")
  const back = await buildPackage(db, [id], true)

  await wipe()
  await applyImport(db, await planImport(db, parsePackage(fromB)), {}, B)
  const again = await planImport(db, parsePackage(back))
  expect(again[0].conflicts).toEqual([])
  expect((await planImport(db, parsePackage(fromB)))[0].status).toBe("same")
})

test("le paquet reçu est contrôlé", () => {
  expect(() => parsePackage("{}")).toThrow()
  expect(() => parsePackage("abc")).toThrow()
  const { dossiers } = parsePackage(JSON.stringify({ app: "adedom", v: 1, dossiers: [
    { id: "pas-un-uuid", data: {}, stamps: {} },
    { id: A, stamps: { "id.ville": { [B]: -1 }, inconnu: { [B]: 1 } }, data: {
      "id.ville": "Lyon", inconnu: "x", "__proto__.x": "x", "sig.personne": "https://exemple.fr/pixel.png", "logement.gaz.photos": ["javascript:alert(1)"],
    } },
  ] }))
  expect(dossiers).toEqual([{ id: A, data: { "id.ville": "Lyon" }, stamps: {} }])
})
