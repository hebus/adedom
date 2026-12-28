import { expect, test } from "vitest"
import { checkEmail, checkNir, checkZip, formatNir, onlyHours } from "../src/lib/validation"

// Numéros fictifs ; la clé est recalculée ici indépendamment du code testé.
const withKey = (base: string, numeric = base) => base + String(97n - (BigInt(numeric) % 97n)).padStart(2, "0")

test("NIR valide, avec ou sans espaces, Corse comprise", () => {
  const nir = withKey("1840176451089")
  expect(checkNir(nir)).toBeNull()
  expect(checkNir(nir.replace(/(.)(..)(..)(..)(...)(...)/, "$1 $2 $3 $4 $5 $6 "))).toBeNull()
  expect(checkNir(withKey("284012A451089", "2840119451089"))).toBeNull()
  expect(checkNir(withKey("284012B451089", "2840118451089"))).toBeNull()
  expect(checkNir("")).toBeNull()
})

test("NIR incomplet, mal formé ou à clé fausse", () => {
  const nir = withKey("1840176451089")
  expect(checkNir(nir.slice(0, 13))).toMatch(/15 caractères/)
  expect(checkNir("9" + nir.slice(1))).toMatch(/Format/)
  expect(checkNir(nir.slice(0, 9) + "9" + nir.slice(10))).toMatch(/clé/)
})

test("adresse e-mail", () => {
  for (const ok of ["", "nom@domaine.fr", " jean.d-u+x@mail.asso.fr "]) expect(checkEmail(ok)).toBeNull()
  for (const ko of ["nom", "nom@", "nom@domaine", "nom@domaine..fr", "nom @domaine.fr", "a@b.c"]) expect(checkEmail(ko)).not.toBeNull()
})

test("heures : chiffres et une seule virgule", () => {
  for (const [saisie, attendu] of [["12", "12"], ["1,5", "1,5"], ["1.5", "1,5"], ["8h-9h", "89"], ["abc", ""], ["1,,5", "1,5"], ["2,", "2,"]]) {
    expect(onlyHours(saisie)).toBe(attendu)
  }
})

test("NIR : chiffres uniquement, groupés, lettre corse à sa seule place", () => {
  expect(formatNir("184017645108900")).toBe("1 84 01 76 451 089 00")
  expect(formatNir("1a8-4 01x76")).toBe("1 84 01 76")
  expect(formatNir("284012a45108900")).toBe("2 84 01 2A 451 089 00")
  expect(formatNir("1840176451089001234")).toBe("1 84 01 76 451 089 00")
  expect(formatNir("")).toBe("")
})

test("code postal", () => {
  for (const ok of ["", "69003", " 20000 "]) expect(checkZip(ok)).toBeNull()
  for (const ko of ["6900", "690030", "2A000"]) expect(checkZip(ko)).not.toBeNull()
})
