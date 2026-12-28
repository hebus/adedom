import { useId } from "react"
import { CheckIcon } from "lucide-react"
import { SignaturePad } from "@/components/signature-pad"
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Field as FieldDef, Value } from "@/lib/schema"

export function FormField({ field, value, onChange }: { field: FieldDef; value: Value | undefined; onChange: (v: Value) => void }) {
  const id = useId()
  const span = field.wide ? "md:col-span-2" : ""

  if (field.kind === "single" || field.kind === "multi") {
    const selected = Array.isArray(value) ? value : value ? [String(value)] : []
    const long = field.options.some((o) => o.length > 24)
    return (
      <FieldSet className={`${span} gap-2`}>
        <FieldLegend variant="label">{field.label}</FieldLegend>
        <ToggleGroup
          multiple={field.kind === "multi"}
          value={selected}
          onValueChange={(v: string[]) => onChange(field.kind === "multi" ? v : (v[0] ?? ""))}
          className={long ? "grid w-full grid-cols-1 md:grid-cols-2" : "flex w-full flex-wrap"}
        >
          {field.options.map((option) => (
            <ToggleGroupItem
              key={option}
              value={option}
              variant="outline"
              className="h-auto shrink justify-start py-2 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {selected.includes(option) && <CheckIcon data-icon="inline-start" />}
              {option}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
    )
  }

  if (field.kind === "signature") {
    return (
      <Field className={span}>
        <FieldLabel>{field.label}</FieldLabel>
        <SignaturePad label={field.label} value={String(value ?? "")} onChange={onChange} />
      </Field>
    )
  }

  const props = { id, value: String(value ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) }
  return (
    <Field className={span}>
      <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
      {field.kind === "textarea" ? (
        <Textarea {...props} />
      ) : (
        <Input {...props} type={field.kind} inputMode={field.kind === "number" ? "numeric" : undefined} />
      )}
    </Field>
  )
}
