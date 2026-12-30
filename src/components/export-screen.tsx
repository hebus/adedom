import { useState } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { QrCodeIcon } from "lucide-react"
import { QrCode } from "@/components/qr-code"
import { Screen, useAbort } from "@/components/screen"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { db } from "@/lib/db"
import { connect, newPairing, qrText, sendText, unavailable, type Pairing } from "@/lib/p2p"
import { displayName } from "@/lib/schema"
import { buildPackage } from "@/lib/transfer"

type Run = { pairing: Pairing; state: string; percent?: number; connected?: boolean }

export function ExportScreen() {
  const dossiers = useLiveQuery(() => db.dossiers.orderBy("updatedAt").reverse().toArray())
  const [chosen, setChosen] = useState<string[]>([])
  const [photos, setPhotos] = useState(true)
  const [run, setRun] = useState<Run | null>(null)
  const [done, setDone] = useState(0)
  const [error, setError] = useState("")
  const abort = useAbort()

  async function send() {
    setError(unavailable())
    setDone(0)
    if (unavailable()) return
    const signal = abort.start()
    const pairing = newPairing()
    const update = (patch: Partial<Run>) => { if (!signal.aborted) setRun((r) => r && { ...r, ...patch }) }
    setRun({ pairing, state: "Préparation…" })
    let link: Awaited<ReturnType<typeof connect>> | undefined
    const close = () => link?.close()
    try {
      link = await connect("send", pairing, { signal, onState: (state) => update({ state }) })
      signal.addEventListener("abort", close)
      update({ state: "Envoi…", connected: true, percent: 0 })
      await sendText(link.dc, await buildPackage(db, chosen, photos), (percent) => update({ percent }))
      if (!signal.aborted) setDone(chosen.length)
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message)
    } finally {
      // Laisse partir les derniers messages avant de fermer.
      setTimeout(close, 1000)
      if (!signal.aborted) setRun(null)
    }
  }

  function cancel() {
    abort.cancel()
    setRun(null)
  }

  const toggle = (id: string, on: boolean) => setChosen((c) => (on ? [...c, id] : c.filter((x) => x !== id)))
  const all = !!dossiers?.length && chosen.length === dossiers.length

  return (
    <Screen title="Envoyer des dossiers">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {done > 0 && <Alert><AlertDescription>{done} dossier(s) envoyé(s).</AlertDescription></Alert>}
      {run ? (
        <div className="flex flex-col items-center gap-4 text-center">
          {!run.connected && (
            <>
              <p>Sur l'autre appareil, choisissez « Recevoir », scannez ce QR code puis saisissez le code.</p>
              <QrCode text={qrText(run.pairing)} label="QR code de transfert" />
              <p className="text-sm text-muted-foreground">Code à saisir</p>
              <p className="font-mono text-4xl tracking-widest">{run.pairing.code}</p>
              <details className="w-full text-sm">
                <summary>La caméra ne fonctionne pas ?</summary>
                <p className="mt-2 break-all select-all">{qrText(run.pairing)}</p>
              </details>
            </>
          )}
          <p role="status">{run.state}</p>
          {run.percent !== undefined && <Progress value={run.percent} aria-label="Progression de l'envoi" />}
          <Button variant="outline" onClick={cancel}>Annuler</Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Les dossiers passent directement d'un appareil à l'autre, numéro de sécurité sociale compris. Ils ne sont enregistrés sur aucun serveur.
          </p>
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <Checkbox checked={all} onCheckedChange={(on) => setChosen(on ? dossiers!.map((d) => d.id) : [])} />Tout sélectionner
          </label>
          <ul className="flex flex-col gap-2">
            {dossiers?.map((d) => (
              <li key={d.id}>
                <label className="flex min-h-14 items-center gap-3 rounded-xl border p-3">
                  <Checkbox checked={chosen.includes(d.id)} onCheckedChange={(on) => toggle(d.id, on)} />
                  <span className="min-w-0 flex-1 truncate">{displayName(d.data)}</span>
                </label>
              </li>
            ))}
          </ul>
          <label className="flex min-h-11 items-center gap-3">
            <Checkbox checked={photos} onCheckedChange={setPhotos} />Inclure les photos
          </label>
          <Button disabled={!chosen.length} onClick={() => void send()}>
            <QrCodeIcon data-icon="inline-start" />Afficher le QR code ({chosen.length})
          </Button>
        </>
      )}
    </Screen>
  )
}
