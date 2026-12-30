import { useState } from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Side } from "@/lib/merge"
import type { Value } from "@/lib/schema"
import { fieldInfo, type ImportItem } from "@/lib/transfer"

export type Choices = Record<string, Record<string, Side>>

const SIDES: { side: Side; label: string }[] = [{ side: "local", label: "Sur cet appareil" }, { side: "incoming", label: "Reçu" }]

function Shown({ value, image }: { value: Value | undefined; image: boolean }) {
  const list = Array.isArray(value) ? value : value ? [String(value)] : []
  if (!list.length) return <span className="text-muted-foreground italic">(vide)</span>
  if (!image) return <span className="break-words whitespace-pre-wrap">{list.join(", ")}</span>
  return <span className="flex flex-wrap gap-2">{list.map((src, i) => <img key={i} src={src} alt={`Image ${i + 1}`} className="w-32 rounded border bg-white" />)}</span>
}

export function Conflicts({ items, onApply, onCancel }: { items: ImportItem[]; onApply: (c: Choices) => void; onCancel: () => void }) {
  const [choices, setChoices] = useState<Choices>({})
  const conflicting = items.filter((i) => i.conflicts.length)
  const total = conflicting.reduce((n, i) => n + i.conflicts.length, 0)
  const chosen = conflicting.reduce((n, i) => n + Object.keys(choices[i.id] ?? {}).length, 0)
  const all = (side: Side) =>
    setChoices(Object.fromEntries(conflicting.map((i) => [i.id, Object.fromEntries(i.conflicts.map((c) => [c.key, side]))])))

  return (
    <>
      <p>Ces champs ont des valeurs différentes sur les deux appareils. Touchez la valeur à conserver.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => all("local")}>Tout garder d'ici</Button>
        <Button variant="outline" onClick={() => all("incoming")}>Tout prendre du reçu</Button>
      </div>
      {conflicting.map((item) => (
        <Card key={item.id}>
          <CardHeader><CardTitle><h2>{item.name}</h2></CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            {item.conflicts.map((conflict) => {
              const info = fieldInfo(conflict.key)
              const image = info?.kind === "photos" || info?.kind === "signature"
              return (
                <fieldset key={conflict.key} className="flex min-w-0 flex-col gap-2">
                  <legend className="mb-1 font-medium">{info?.label}</legend>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {SIDES.map(({ side, label }) => {
                      const selected = choices[item.id]?.[conflict.key] === side
                      return (
                        <button key={side} type="button" aria-pressed={selected}
                          onClick={() => setChoices((c) => ({ ...c, [item.id]: { ...c[item.id], [conflict.key]: side } }))}
                          className={cn("flex min-h-16 min-w-0 flex-col items-start gap-1 rounded-lg border-2 p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring",
                            selected && "border-primary bg-primary/10")}>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">{selected && <CheckIcon aria-hidden="true" className="size-4 text-primary" />}{label}</span>
                          <Shown value={conflict[side]} image={image} />
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )
            })}
          </CardContent>
        </Card>
      ))}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-background py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button disabled={chosen < total} onClick={() => onApply(choices)}>Appliquer ({chosen}/{total})</Button>
        <Button variant="ghost" onClick={onCancel}>Annuler l'import</Button>
      </div>
    </>
  )
}
