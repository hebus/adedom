// Fusion champ par champ de deux versions d'un dossier.
// Chaque champ porte une marque par appareil : { identifiant d'appareil : nombre de modifications }.
// Une marque qui contient toute l'autre est plus récente ; sinon les deux côtés ont modifié.
import type { Data, Value } from "./schema"

export type Stamp = Record<string, number>
export type Stamps = Record<string, Stamp>
export type Version = { data: Data; stamps: Stamps }
export type Side = "local" | "incoming"
export type Conflict = { key: string; local: Value | undefined; incoming: Value | undefined }

export const bump = (stamp: Stamp = {}, device: string): Stamp => ({ ...stamp, [device]: (stamp[device] ?? 0) + 1 })

function join(a: Stamp = {}, b: Stamp = {}): Stamp {
  const out = { ...a }
  for (const [device, n] of Object.entries(b)) out[device] = Math.max(n, out[device] ?? 0)
  return out
}

const covers = (a: Stamp = {}, b: Stamp = {}) => Object.entries(b).every(([device, n]) => (a[device] ?? 0) >= n)

const isEmpty = (v: Value | undefined) => v === undefined || v === "" || v === false || (Array.isArray(v) && !v.length)
// L'ordre des cases cochées ne compte pas.
const canonical = (v: Value | undefined) => (isEmpty(v) ? "" : JSON.stringify(Array.isArray(v) ? [...v].sort() : v))

export function merge(local: Version, incoming: Version) {
  const data: Data = { ...local.data }
  const stamps: Stamps = { ...local.stamps }
  const conflicts: Conflict[] = []
  for (const key of new Set([...Object.keys(incoming.data), ...Object.keys(incoming.stamps)])) {
    const mine = local.data[key], theirs = incoming.data[key]
    const a = local.stamps[key], b = incoming.stamps[key]
    const take = () => {
      if (theirs === undefined) delete data[key]
      else data[key] = theirs
      if (b) stamps[key] = b
    }
    if (canonical(mine) === canonical(theirs)) {
      if (a || b) stamps[key] = join(a, b)
    } else if (key.endsWith(".count")) {
      // Nombre de fiches affichées : on garde le plus grand.
      data[key] = String(Math.max(Number(mine ?? 0), Number(theirs ?? 0)))
    } else if (covers(a, b) && !covers(b, a)) {
      continue // modifié ici seulement
    } else if (covers(b, a) && !covers(a, b)) {
      take()
    } else if (!a && !b && (isEmpty(mine) || isEmpty(theirs))) {
      if (isEmpty(mine)) take()
    } else {
      conflicts.push({ key, local: mine, incoming: theirs })
    }
  }
  return { data, stamps, conflicts }
}

/** Applique les choix ; la nouvelle marque l'emporte sur les deux versions lors des échanges suivants. */
export function resolve(merged: Version, incoming: Version, conflicts: Conflict[], choices: Record<string, Side>, device: string): Version {
  const data = { ...merged.data }
  const stamps = { ...merged.stamps }
  for (const { key } of conflicts) {
    const side = choices[key]
    if (!side) throw new Error("Choix manquant")
    if (side === "incoming") {
      if (incoming.data[key] === undefined) delete data[key]
      else data[key] = incoming.data[key]
    }
    stamps[key] = bump(join(stamps[key], incoming.stamps[key]), device)
  }
  return { data, stamps }
}
