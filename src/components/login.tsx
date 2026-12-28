import { useState } from "react"
import { EyeIcon, EyeOffIcon, LogInIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { supabase } from "@/lib/supabase"

export function Login({ onLogin }: { onLogin: (email: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [visible, setVisible] = useState(false)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get("email"))
    setBusy(true)
    setError("")
    const res = await supabase.auth.signInWithPassword({ email, password: String(form.get("password")) })
    setBusy(false)
    if (!res.error) return onLogin(email)
    setError(navigator.onLine ? "Connexion refusée : vérifiez l'e-mail et le mot de passe." : "La première connexion nécessite Internet.")
  }

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle><h1 className="text-xl">adédom · Évaluation des besoins</h1></CardTitle>
          <CardDescription>Connectez-vous une première fois avec Internet ; la saisie fonctionne ensuite hors ligne.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Adresse e-mail</FieldLabel>
                <Input id="email" name="email" type="email" autoComplete="username" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Mot de passe</FieldLabel>
                <InputGroup className="h-11">
                  <InputGroupInput id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className="text-base" />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-sm" className="size-9" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setVisible(!visible)}>
                      {visible ? <EyeOffIcon /> : <EyeIcon />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
              <Button type="submit" disabled={busy}>
                {busy ? <Spinner data-icon="inline-start" /> : <LogInIcon data-icon="inline-start" />}
                Se connecter
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
