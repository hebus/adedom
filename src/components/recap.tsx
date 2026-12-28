import { PrinterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { STEP_ICONS } from "@/lib/icons"
import { NIR_KEY, maskNir } from "@/lib/nir"
import { CRENEAUX, JOURS, STEPS, displayName, isVisible, planningKey, repeatCount, repeatKey, upgradeData, type Data, type Field, type Section } from "@/lib/schema"

type Row = { label: string; value: string; images?: string[] }

function rows(section: Section, data: Data): Row[] {
  const row = (field: Field, key: string, prefix = ""): Row => {
    const v = data[key]
    const text = Array.isArray(v) ? v.join(", ") : String(v ?? "")
    const value = key === NIR_KEY ? maskNir(text) : text
    const images = field.kind === "photos" ? (Array.isArray(v) ? v : []) : field.kind === "signature" && value ? [value] : undefined
    return { label: prefix + field.label, value, images }
  }
  if (section.type === "planning") {
    return JOURS.map((jour) => ({
      label: jour,
      value: CRENEAUX.flatMap((c) => (data[planningKey(jour, c)] ? [`${c} : ${data[planningKey(jour, c)]}`] : [])).join(" · "),
    }))
  }
  if (section.type === "repeat") {
    return Array.from({ length: repeatCount(data, section) }, (_, i) =>
      section.fields.map((f) => row(f, repeatKey(section.key, i, f.key), `${section.itemLabel} ${i + 1} · `))).flat()
  }
  return section.fields.filter((f) => isVisible(f, data)).map((f) => row(f, f.key))
}

/** Seules les réponses renseignées sont reprises. L'impression iOS permet d'enregistrer en PDF. */
export function Recap({ data: saved }: { data: Data }) {
  const data = upgradeData(saved)
  return (
    <article className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Dossier d'évaluation des besoins : {displayName(data)}</h1>
      <Button className="self-start print:hidden" onClick={() => window.print()}><PrinterIcon data-icon="inline-start" />Imprimer ou enregistrer en PDF</Button>
      {STEPS.map((step) => {
        const sections = step.sections
          .map((s) => ({ title: s.title, rows: rows(s, data).filter((r) => r.value) }))
          .filter((s) => s.rows.length)
        if (!sections.length) return null
        const Icon = STEP_ICONS[step.id]
        return (
          <section key={step.id} className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 border-b pb-1 text-lg font-semibold"><Icon aria-hidden="true" className="size-5 text-primary" />{step.title}</h2>
            {sections.map((s) => (
              <div key={s.title} className="break-inside-avoid">
                <h3 className="font-medium">{s.title}</h3>
                <dl>
                  {s.rows.map((r) => (
                    <div key={r.label} className="py-1">
                      <dt className="text-sm text-muted-foreground">{r.label}</dt>
                      <dd className="flex flex-wrap gap-2 whitespace-pre-wrap">
                        {r.images ? r.images.map((src, i) => <img key={i} src={src} alt={`${r.label} ${i + 1}`} className="w-64 max-w-full" />) : r.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </section>
        )
      })}
    </article>
  )
}
