import { expect, test } from "vitest"
import { STEPS, isVisible, repeatCount } from "../src/lib/schema"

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
