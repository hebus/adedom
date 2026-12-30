import { useState } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { cn } from "cn"
import { ChevronRightIcon, DownloadIcon, FolderOpenIcon, LogOutIcon, PlusIcon, RefreshCwIcon, SearchIcon, UploadIcon } from "lucide-react"
import { ShareApp } from "@/components/share-app"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { createDossier, db } from "@/lib/db"
import { displayName } from "@/lib/schema"
import { SYNC_ENABLED } from "@/lib/supabase"

export type SyncState = { busy: boolean; error: string | null }

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

export function Home({ user, state, onSync, onLogout }: { user: string; state: SyncState; onSync: () => void; onLogout: () => void }) {
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const dossiers = useLiveQuery(() => db.dossiers.orderBy("updatedAt").reverse().toArray())
  const pending = dossiers?.filter((d) => d.dirty).length ?? 0
  const shown = dossiers?.filter((d) => normalize(displayName(d.data)).includes(normalize(query)))

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const nom = String(form.get("nom")).trim()
    if (!nom) return
    const id = await createDossier({ "id.nomNaissance": nom, "id.prenoms": String(form.get("prenom")).trim() })
    location.hash = `#/d/${id}/identite`
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Dossiers</h1>
          <p className="truncate text-sm text-muted-foreground">{user}</p>
        </div>
        <div className="flex items-center gap-2">
          <ShareApp />
          <Button variant="ghost" size="icon" aria-label="Se déconnecter" onClick={onLogout}><LogOutIcon /></Button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <a href="#/export" className={cn(buttonVariants({ variant: "outline" }))}><UploadIcon data-icon="inline-start" />Envoyer</a>
        <a href="#/import" className={cn(buttonVariants({ variant: "outline" }))}><DownloadIcon data-icon="inline-start" />Recevoir</a>
      </div>

      {SYNC_ENABLED && <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted-foreground">
          {pending ? `${pending} dossier(s) en attente d'envoi` : "Tout est envoyé"}
        </p>
        <Button variant="outline" onClick={onSync} disabled={state.busy}>
          {state.busy ? <Spinner data-icon="inline-start" /> : <RefreshCwIcon data-icon="inline-start" />}
          Synchroniser
        </Button>
      </div>}
      {SYNC_ENABLED && state.error && <Alert><AlertDescription>{state.error}</AlertDescription></Alert>}

      {creating ? (
        <Card>
          <CardHeader><CardTitle><h2>Nouveau dossier</h2></CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={create}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="nom">Nom de naissance (obligatoire)</FieldLabel>
                  <Input id="nom" name="nom" required autoFocus autoCapitalize="words" />
                </Field>
                <Field>
                  <FieldLabel htmlFor="prenom">Prénoms</FieldLabel>
                  <Input id="prenom" name="prenom" autoCapitalize="words" />
                </Field>
                <div className="flex gap-2">
                  <Button type="submit">Créer</Button>
                  <Button type="button" variant="ghost" onClick={() => setCreating(false)}>Annuler</Button>
                </div>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Button onClick={() => setCreating(true)}><PlusIcon data-icon="inline-start" />Nouveau dossier</Button>
      )}

      <InputGroup className="h-11">
        <InputGroupInput type="search" aria-label="Rechercher un dossier" placeholder="Rechercher un nom" value={query} onChange={(e) => setQuery(e.target.value)} className="text-base" />
        <InputGroupAddon><SearchIcon /></InputGroupAddon>
      </InputGroup>

      {shown?.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><FolderOpenIcon /></EmptyMedia>
            <EmptyTitle>Aucun dossier</EmptyTitle>
            <EmptyDescription>{query ? "Aucun nom ne correspond à la recherche." : "Créez le premier dossier d'évaluation."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      <ul className="flex flex-col gap-2">
        {shown?.map((d) => (
          <li key={d.id}>
            <a href={`#/d/${d.id}/identite`} className="flex min-h-16 items-center gap-3 rounded-xl border p-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{displayName(d.data)}</span>
                <span className="block text-sm text-muted-foreground">Modifié le {new Date(d.updatedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
              </span>
              {d.conflictOf && <Badge variant="destructive">Version concurrente</Badge>}
              {SYNC_ENABLED && <Badge variant={d.dirty ? "outline" : "secondary"}>{d.dirty ? "À envoyer" : "Envoyé"}</Badge>}
              <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
