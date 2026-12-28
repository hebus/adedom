import { expect, test } from "vitest"
import { STEPS, isVisible, repeatCount, upgradeData } from "../src/lib/schema"

const enfants = { key: "enfants", min: 0, countKey: "social.nbEnfants" }

test("les fiches enfant suivent exactement le nombre saisi", () => {
  const data = { "enfants.2.identite": "ancienne saisie" }
  for (const [saisie, attendu] of [["", 0], ["0", 0], ["-1", 0], ["1", 1], ["4", 4], ["500", 20]] as const) {
    expect(repeatCount({ ...data, "social.nbEnfants": saisie }, enfants)).toBe(attendu)
  }
  expect(repeatCount({}, enfants)).toBe(0)
})

test("les formulaires d'aide n'apparaissent que si leur type est coché", () => {
  const fields = STEPS.flatMap((s) => s.sections).flatMap((s) => (s.type === "planning" ? [] : s.fields))
  const shown = (types: string[]) => fields.filter((f) => f.showIf && isVisible(f, { "plan.types": types })).map((f) => f.key)
  expect(shown([])).toEqual([])
  expect(shown(["Aide à la personne"])).toEqual(["plan.personne", "plan.personneAutres"])
  expect(shown(["Aide pour les activités domestiques"])).toEqual(["plan.domestique", "plan.domestiqueAutres"])
})

test("les anciens champs sont repris dans les nouveaux sans rien écraser", () => {
  const data = upgradeData({
    "id.telephone": "06 12 34 56 78", "entourage.0.telephone": "04 72 00 00 00", "entourage.0.identite": "Jean Martin",
    "tiers.coordonnees": "1 rue A, Lyon", "referent.coordonnees": "ancienne", "referent.adresse": "", "pro.0.telephone": "04 00 00 00 00",
    "protection.representant": "Mme B",
  })
  expect(data).toMatchObject({
    "id.mobile": "06 12 34 56 78", "entourage.0.telephoneFixe": "04 72 00 00 00", "entourage.0.nom": "Jean Martin",
    "tiers.adresse": "1 rue A, Lyon", "referent.adresse": "", "protection.representant.adresse": "Mme B",
  })
  expect(data["pro.0.telephoneFixe"]).toBeUndefined()
})

test("aucune clé de champ n'est en double", () => {
  const keys = STEPS.flatMap((s) => s.sections).flatMap((s) =>
    s.type === "planning" ? [] : s.fields.map((f) => (s.type === "repeat" ? `${s.key}.${f.key}` : f.key)))
  expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
})
