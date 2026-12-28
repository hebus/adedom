import { createElement, useEffect, useState } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { cn } from "cn"
import { ArrowLeftIcon, ArrowRightIcon, ListIcon, PlusIcon } from "lucide-react"
import { FormField } from "@/components/form-field"
import { Recap } from "@/components/recap"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { db, setField, type Dossier } from "@/lib/db"
import { CRENEAUX, JOURS, STEPS, displayName, isVisible, planningKey, repeatCount, repeatKey, upgradeData, type Data, type Section, type Value } from "@/lib/schema"
import { SLOT_ICONS, STEP_ICONS, sectionIcon } from "@/lib/icons"
import { NIR_KEY, getNir } from "@/lib/nir"
import { onlyHours } from "@/lib/validation"

export function Editor({ id, step }: { id: string; step?: string }) {
  const record = useLiveQuery(async () => (await db.dossiers.get(id)) ?? null, [id])
  if (record === undefined) return null
  if (record === null) return <p className="p-4">Dossier introuvable. <a className="underline" href="#/">Retour</a></p>
  // La clé réinitialise la saisie affichée quand le serveur remplace les données.
  return <Form key={record.pulledAt ?? "local"} record={record} step={step} />
}

function Form({ record, step }: { record: Dossier; step?: string }) {
  // Valeurs saisies sur cet écran, affichées sans attendre IndexedDB (le curseur ne saute pas).
  const [typed, setTyped] = useState<Data>({})
  const [menu, setMenu] = useState(false)
  const nir = useLiveQuery(() => getNir(db, record.id), [record.id])
  const data: Data = { ...upgradeData(record.data), ...(nir === undefined ? {} : { [NIR_KEY]: nir }), ...typed }
  const recap = step === "recap"
  const index = Math.max(0, STEPS.findIndex((s) => s.id === step))
  const current = STEPS[index]
  const href = (s: string) => `#/d/${record.id}/${s}`

  useEffect(() => { window.scrollTo(0, 0) }, [step])

  function change(key: string, value: Value) {
    if (key.endsWith("codePostal") && String(data[key] ?? "").length === 5 && value !== data[key]) {
      change(key.replace(/codePostal$/, "ville"), "")
    }
    setTyped((t) => ({ ...t, [key]: value }))
    void setField(record.id, key, value)
  }

  const nav = (
    <nav aria-label="Étapes du dossier" className="flex flex-col gap-1">
      {[...STEPS, { id: "recap", title: "Récapitulatif" }].map((s, i) => {
        const active = recap ? s.id === "recap" : s.id === current.id
        return (
          <a key={s.id} href={href(s.id)} onClick={() => setMenu(false)} aria-current={active ? "step" : undefined}
            className={cn(buttonVariants({ variant: active ? "default" : "ghost" }), "h-auto min-h-11 justify-start py-2 whitespace-normal")}>
            <StepIcon id={s.id} />{i < STEPS.length ? `${i + 1}. ` : ""}{s.title}
          </a>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)] print:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-2 p-2">
          <a href="#/" aria-label="Retour aux dossiers" className={buttonVariants({ variant: "ghost", size: "icon" })}><ArrowLeftIcon /></a>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{displayName(data)}</p>
            <p className="text-sm text-muted-foreground">Enregistré sur l'appareil</p>
          </div>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger render={<Button variant="outline" className="md:hidden" />}>
              <ListIcon data-icon="inline-start" />Étapes
            </SheetTrigger>
            <SheetContent className="overflow-y-auto">
              <SheetHeader><SheetTitle>Étapes</SheetTitle></SheetHeader>
              <div className="px-4 pb-4">{nav}</div>
            </SheetContent>
          </Sheet>
        </div>
        {!recap && <Progress value={((index + 1) / STEPS.length) * 100} aria-label={`Étape ${index + 1} sur ${STEPS.length}`} />}
      </header>

      <div className="mx-auto flex max-w-5xl gap-6 p-4">
        <aside className="hidden w-60 shrink-0 md:block print:hidden"><div className="sticky top-24">{nav}</div></aside>
        <main className="flex min-w-0 flex-1 flex-col gap-4 pb-[env(safe-area-inset-bottom)]">
          {recap ? <Recap data={data} /> : (
            <>
              <h1 className="flex items-center gap-2 text-2xl font-semibold"><StepIcon id={current.id} className="size-6 text-primary" />{current.title}</h1>
              {current.sections.map((section) => <SectionView key={section.title} stepId={current.id} section={section} data={data} onChange={change} />)}
              <div className="grid grid-cols-2 gap-2">
                {index > 0 && <StepLink direction="Précédent" title={STEPS[index - 1].title} href={href(STEPS[index - 1].id)} />}
                <StepLink direction="Suivant" title={STEPS[index + 1]?.title ?? "Récapitulatif"} href={href(STEPS[index + 1]?.id ?? "recap")} />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

function StepLink({ direction, title, href }: { direction: "Précédent" | "Suivant"; title: string; href: string }) {
  const next = direction === "Suivant"
  return (
    <a href={href} className={cn(
      buttonVariants({ variant: next ? "default" : "outline" }),
      "h-auto min-h-14 min-w-0 shrink py-2 whitespace-normal",
      next ? "col-start-2 justify-end text-right" : "justify-start text-left",
    )}>
      {!next && <ArrowLeftIcon data-icon="inline-start" />}
      <span className="flex min-w-0 flex-col">
        <span className="text-xs font-normal">{direction}</span>
        <span>{title}</span>
      </span>
      {next && <ArrowRightIcon data-icon="inline-end" />}
    </a>
  )
}

function SlotIcon({ slot }: { slot: string }) {
  const Icon = SLOT_ICONS[slot]
  return <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
}

function StepIcon({ id, className = "size-4 shrink-0" }: { id: string; className?: string }) {
  const Icon = STEP_ICONS[id]
  return <Icon aria-hidden="true" className={className} />
}

/** Pour un champ « Ville » : son code postal, et l'adresse complète des boutons d'itinéraire. */
function location(key: string, data: Data) {
  if (!key.endsWith("ville")) return {}
  const prefix = key.slice(0, -"ville".length)
  const zip = String(data[`${prefix}codePostal`] ?? "")
  // Chez les professionnels, la voie est saisie dans « contact ».
  const street = data[`${prefix}adresse`] ?? data[`${prefix}contact`] ?? ""
  return { zip, mapAddress: [street, zip, data[key] ?? ""].join("\n") }
}

function SectionView({ stepId, section, data, onChange }: { stepId: string; section: Section; data: Data; onChange: (k: string, v: Value) => void }) {
  const title = <>{createElement(sectionIcon(section.title, stepId), { "aria-hidden": true, className: "size-5 shrink-0 text-primary" })}{section.title}</>
  if (section.type === "planning") {
    return (
      <Card>
        <CardHeader><CardTitle><h2 className="flex items-center gap-2">{title}</h2></CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm font-medium">Indiquez un nombre d'heures par créneau (1,5 pour 1 h 30).</p>
          <p className="text-sm text-muted-foreground">{section.note}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3">
            {JOURS.map((jour) => (
              <fieldset key={jour} className="flex min-w-0 flex-col gap-2 rounded-lg border p-3">
                <legend className="px-1 font-medium">{jour}</legend>
                {CRENEAUX.map((creneau) => {
                  const key = planningKey(jour, creneau)
                  return (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <span className="flex w-28 shrink-0 items-center gap-1.5"><SlotIcon slot={creneau} />{creneau}</span>
                      <Input inputMode="decimal" value={String(data[key] ?? "")} onChange={(e) => onChange(key, onlyHours(e.target.value))} />
                    </label>
                  )
                })}
              </fieldset>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (section.type === "repeat") {
    const count = repeatCount(data, section)
    if (count === 0) return null
    return (
      <>
        <h2 className="flex items-center gap-2 text-lg font-medium">{title}</h2>
        {Array.from({ length: count }, (_, i) => (
          <Card key={i}>
            <CardHeader><CardTitle><h3>{section.itemLabel} {i + 1}</h3></CardTitle></CardHeader>
            <CardContent>
              <FieldGroup className="grid grid-cols-1 md:grid-cols-2">
                {section.fields.map((field) => {
                  const key = repeatKey(section.key, i, field.key)
                  return <FormField key={key} field={field} value={data[key]} onChange={(v) => onChange(key, v)} {...location(key, data)} />
                })}
              </FieldGroup>
            </CardContent>
          </Card>
        ))}
        {!section.countKey && (
          <Button variant="outline" onClick={() => onChange(`${section.key}.count`, String(count + 1))}>
            <PlusIcon data-icon="inline-start" />Ajouter : {section.itemLabel.toLowerCase()}
          </Button>
        )}
      </>
    )
  }

  return (
    <Card>
      <CardHeader><CardTitle><h2 className="flex items-center gap-2">{title}</h2></CardTitle></CardHeader>
      <CardContent>
        <FieldGroup className="grid grid-cols-1 md:grid-cols-2">
          {section.fields.filter((field) => isVisible(field, data)).map((field) => <FormField key={field.key} field={field} value={data[field.key]} onChange={(v) => onChange(field.key, v)} {...location(field.key, data)} />)}
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
