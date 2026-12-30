import { useCallback, useEffect, useState, useSyncExternalStore } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { Editor } from "@/components/editor"
import { ExportScreen } from "@/components/export-screen"
import { ImportScreen } from "@/components/import-screen"
import { Home, type SyncState } from "@/components/home"
import { Login } from "@/components/login"
import { toast } from "@/components/ui/toast"
import { db } from "@/lib/db"
import { SYNC_ENABLED, supabase, sync } from "@/lib/supabase"

// L'identité est gardée à part de la session : hors ligne, un jeton expiré ne bloque pas la saisie.
const USER = "adedom.user"

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb)
  return () => window.removeEventListener("hashchange", cb)
}

export default function App() {
  const [user, setUser] = useState(() => localStorage.getItem(USER))
  const [state, setState] = useState<SyncState>({ busy: false, error: null })
  const hash = useSyncExternalStore(subscribeHash, () => location.hash)
  const lastEdit = useLiveQuery(async () => (await db.dossiers.where("dirty").equals(1).sortBy("updatedAt")).at(-1)?.updatedAt)

  const runSync = useCallback(async (manual = false) => {
    setState((s) => ({ ...s, busy: true }))
    try {
      const { conflicts } = await sync()
      setState({ busy: false, error: null })
      if (conflicts) toast.add({ type: "warning", title: "Modifications concurrentes", description: "Les deux versions sont conservées dans la liste.", timeout: 0 })
      else if (manual) toast.add({ type: "success", title: "Synchronisation terminée" })
    } catch (e) {
      const error = (e as { message?: string }).message ?? "Échec de la synchronisation"
      setState({ busy: false, error })
      if (manual) toast.add({ type: "error", title: "Synchronisation impossible", description: error })
    }
  }, [])

  // iOS ne synchronise pas une app fermée : on le fait à l'ouverture, au retour et au retour du réseau.
  useEffect(() => {
    if (!SYNC_ENABLED || !user) return
    const trigger = () => { if (document.visibilityState === "visible" && navigator.onLine) void runSync() }
    trigger()
    window.addEventListener("online", trigger)
    document.addEventListener("visibilitychange", trigger)
    return () => {
      window.removeEventListener("online", trigger)
      document.removeEventListener("visibilitychange", trigger)
    }
  }, [user, runSync])

  useEffect(() => {
    if (!SYNC_ENABLED || !user || !lastEdit || !navigator.onLine) return
    const timer = setTimeout(() => void runSync(), 5000)
    return () => clearTimeout(timer)
  }, [user, lastEdit, runSync])

  if (!user) {
    return <Login onLogin={(email) => { localStorage.setItem(USER, email); setUser(email) }} />
  }

  const [, route, id, step] = hash.split("/")
  if (route === "d" && id) return <Editor key={id} id={id} step={step} />
  if (route === "export") return <ExportScreen />
  if (route === "import") return <ImportScreen />

  return (
    <Home
      user={user}
      state={state}
      onSync={() => void runSync(true)}
      onLogout={() => {
        localStorage.removeItem(USER)
        setUser(null)
        void supabase.auth.signOut({ scope: "local" })
      }}
    />
  )
}
