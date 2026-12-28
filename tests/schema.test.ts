import { expect, test } from "vitest"
import { repeatCount } from "../src/lib/schema"

const enfants = { key: "enfants", min: 0, countKey: "social.nbEnfants" }

test("les fiches enfant suivent exactement le nombre saisi", () => {
  const data = { "enfants.2.identite": "ancienne saisie" }
  for (const [saisie, attendu] of [["", 0], ["0", 0], ["-1", 0], ["1", 1], ["4", 4], ["500", 20]] as const) {
    expect(repeatCount({ ...data, "social.nbEnfants": saisie }, enfants)).toBe(attendu)
  }
  expect(repeatCount({}, enfants)).toBe(0)
})
