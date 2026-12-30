import { useState } from "react"
import { Conflicts, type Choices } from "@/components/conflicts"
import { QrScanner } from "@/components/qr-scanner"
import { Screen, useAbort } from "@/components/screen"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { db, deviceId } from "@/lib/db"
import { QR_RE, connect, receiveText, unavailable } from "@/lib/p2p"
import { applyImport, parsePackage, planImport, type ImportItem } from "@/lib/transfer"

type Step =
  | { at: "scan" }
  | { at: "code"; room: string; secret: string }
  | { at: "receive"; state: string; percent?: number }
  | { at: "conflicts"; items: ImportItem[] }
  | { at: "done"; items: ImportItem[] }

export function ImportScreen() {
  const [step, setStep] = useState<Step>({ at: "scan" })
  const [error, setError] = useState("")
  const [pasted, setPasted] = useState("")
  const abort = useAbort()

  function read(text: string) {
    const [, room, secret] = QR_RE.exec(text.trim()) ?? []
    if (!room) return setError("Ce n'est pas un QR code de transfert de dossiers.")
    setError("")
    setStep({ at: "code", room, secret })
  }

  function fail(e: unknown) {
    setError((e as Error).message)
    setStep({ at: "scan" })
  }

  async function apply(items: ImportItem[], choices: Choices) {
    try {
      await applyImport(db, items, choices, await deviceId())
      setStep({ at: "done", items })
    } catch (e) {
      fail(e)
    }
  }

  async function receive(room: string, secret: string, code: string) {
    if (unavailable()) return setError(unavailable())
    setError("")
    const signal = abort.start()
    setStep({ at: "receive", state: "Connexion…" })
    let link: Awaited<ReturnType<typeof connect>> | undefined
    const close = () => link?.close()
    try {
      link = await connect("receive", { room, secret, code }, { signal, onState: (state) => { if (!signal.aborted) setStep({ at: "receive", state }) } })
      signal.addEventListener("abort", close)
      const { text, reply } = await receiveText(link.dc, { signal, onProgress: (percent) => setStep({ at: "receive", state: "Réception…", percent }) })
      let items: ImportItem[]
      try {
        items = await planImport(db, parsePackage(text))
      } catch (e) {
        reply(false)
        throw e
      }
      reply(true)
      if (signal.aborted) return
      if (items.some((i) => i.conflicts.length)) setStep({ at: "conflicts", items })
      else await apply(items, {})
    } catch (e) {
      if (!signal.aborted) fail(e)
    } finally {
      setTimeout(close, 1000)
    }
  }

  function cancel() {
    abort.cancel()
    setStep({ at: "scan" })
  }

  return (
    <Screen title="Recevoir des dossiers">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

      {step.at === "scan" && (
        <>
          <QrScanner onRead={read} />
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); read(pasted) }}>
            <Field>
              <FieldLabel htmlFor="pasted">Ou collez le code de transfert</FieldLabel>
              <Input id="pasted" value={pasted} onChange={(e) => setPasted(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" />
            </Field>
            <Button type="submit" variant="outline" className="self-start" disabled={!pasted.trim()}>Continuer</Button>
          </form>
        </>
      )}

      {step.at === "code" && (
        <form onSubmit={(e) => { e.preventDefault(); void receive(step.room, step.secret, String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "")) }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="code">Code à 6 chiffres affiché sur l'autre appareil</FieldLabel>
              <Input id="code" name="code" inputMode="numeric" pattern="\s*(\d\s*){6}" maxLength={8} required autoFocus autoComplete="off" className="font-mono text-2xl tracking-widest" />
            </Field>
            <div className="flex gap-2">
              <Button type="submit">Recevoir</Button>
              <Button type="button" variant="ghost" onClick={cancel}>Annuler</Button>
            </div>
          </FieldGroup>
        </form>
      )}

      {step.at === "receive" && (
        <div className="flex flex-col items-center gap-4">
          <p role="status">{step.state}</p>
          {step.percent !== undefined && <Progress value={step.percent} aria-label="Progression de la réception" />}
          <Button variant="outline" onClick={cancel}>Annuler</Button>
        </div>
      )}

      {step.at === "conflicts" && <Conflicts items={step.items} onApply={(c) => void apply(step.items, c)} onCancel={cancel} />}

      {step.at === "done" && (
        <>
          <Alert>
            <AlertDescription>
              Import terminé : {step.items.filter((i) => i.status === "new").length} dossier(s) ajouté(s), {step.items.filter((i) => i.status === "changed").length} mis à jour, {step.items.filter((i) => i.status === "same").length} déjà à jour.
            </AlertDescription>
          </Alert>
          <a href="#/" className={buttonVariants()}>Voir les dossiers</a>
        </>
      )}
    </Screen>
  )
}
