import { expect, test } from "vitest"
import { googleMapsUrl, mapQuery, wazeUrl } from "../src/lib/maps"

test("seule l'adresse est cherchée", () => {
  expect(mapQuery("12 rue des Lilas\n69003 Lyon\nTél : 06 12 34 56 78\njean@exemple.fr")).toBe("12 rue des Lilas, 69003 Lyon")
  expect(mapQuery("+33 4.72.00.00.00")).toBe("")
  expect(googleMapsUrl("1 rue é & co")).toBe("https://www.google.com/maps/search/?api=1&query=1%20rue%20%C3%A9%20%26%20co")
  expect(wazeUrl("1 rue é")).toBe("https://waze.com/ul?q=1%20rue%20%C3%A9&navigate=yes")
})
