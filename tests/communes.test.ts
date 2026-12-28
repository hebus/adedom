import { expect, test } from "vitest"
import { communesFor } from "../src/lib/communes"

test("communes d'un code postal", async () => {
  expect(await communesFor("69003")).toEqual(["Lyon"])
  expect((await communesFor("01400")).length).toBeGreaterThan(1)
  for (const code of ["", "6900", "00000"]) expect(await communesFor(code)).toEqual([])
})
