import { useState } from "react"
import { LogInIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { supabase } from "@/lib/supabase"

export function Login({ onLogin }: { onLogin: (email: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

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
                <Input id="password" name="password" type="password" autoComplete="current-password" required />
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
