import { createClient } from "@supabase/supabase-js"
import { db } from "./db"
import { syncAll, type Remote } from "./sync"

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

// Synchronisation des dossiers désactivée : ils passent d'un appareil à l'autre par QR code (voir p2p.ts).
export const SYNC_ENABLED: boolean = false

const TABLE = "adedom_dossiers"

const remote: Remote = {
  async list() {
    const all: { id: string; version: number }[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(TABLE).select("id, version").order("id").range(from, from + 999)
      if (error) throw error
      all.push(...data)
      if (data.length < 1000) return all
    }
  },
  async get(id) {
    const { data, error } = await supabase.from(TABLE).select("id, data, version, updated_at, conflict_of").eq("id", id).maybeSingle()
    if (error) throw error
    return data
  },
  async insert(dossier) {
    const { data, error } = await supabase.from(TABLE).insert(dossier).select("version").single()
    if (error) throw error
    return data.version
  },
  async update(id, data, baseVersion) {
    const res = await supabase.from(TABLE).update({ data }).eq("id", id).eq("version", baseVersion).select("version").maybeSingle()
    if (res.error) throw res.error
    return res.data?.version ?? null
  },
}

let running: Promise<{ conflicts: number }> | null = null

export function sync() {
  running ??= (async () => {
    if (!navigator.onLine) throw new Error("Hors ligne : les dossiers restent sur l'appareil.")
    const { data } = await supabase.auth.getSession()
    if (!data.session) throw new Error("Session expirée : déconnectez-vous puis reconnectez-vous.")
    const member = await supabase.from("adedom_intervenants").select("user_id").maybeSingle()
    if (member.error) throw new Error(`Serveur indisponible ou base non installée (${member.error.message}).`)
    if (!member.data) throw new Error("Ce compte n'est pas encore autorisé comme intervenant.")
    return syncAll(db, remote)
  })().finally(() => { running = null })
  return running
}
