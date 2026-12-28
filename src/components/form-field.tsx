import { createElement, useId, useState } from "react"
import { CheckIcon } from "lucide-react"
import { CityInput } from "@/components/city-input"
import { MapLinks } from "@/components/map-links"
import { PhotoInput } from "@/components/photo-input"
import { SignaturePad } from "@/components/signature-pad"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { fieldIcon } from "@/lib/icons"
import type { Field as FieldDef, Value } from "@/lib/schema"
import { checkEmail, checkNir, checkZip, expectsCorsica, formatNir, nirChars, onlyHours } from "@/lib/validation"

type Props = { field: FieldDef; value: Value | undefined; onChange: (v: Value) => void; mapAddress?: string; zip?: string }

export function FormField({ field, value, onChange, mapAddress, zip }: Props) {
  const id = useId()
  const [focused, setFocused] = useState(false)
  const span = field.wide ? "md:col-span-2" : ""
  // createElement : on choisit une icône existante, on ne crée pas de composant au rendu.
  const icon = createElement(fieldIcon(field), { "aria-hidden": true, className: "size-4 shrink-0 text-primary" })

  if (field.kind === "single" || field.kind === "multi") {
    const selected = Array.isArray(value) ? value : value ? [String(value)] : []
    const long = field.options.some((o) => o.length > 24)
    return (
      <FieldSet className={`${span} gap-2`}>
        <FieldLegend variant="label" className="flex items-center gap-2">{icon}{field.label}</FieldLegend>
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

  if (field.kind === "photos") {
    return (
      <Field className={span}>
        <FieldLabel className="items-center">{icon}{field.label}</FieldLabel>
        <PhotoInput label={field.label} photos={Array.isArray(value) ? value : []} onChange={onChange} />
      </Field>
    )
  }

  if (field.kind === "signature") {
    return (
      <Field className={span}>
        <FieldLabel className="items-center">{icon}{field.label}</FieldLabel>
        <SignaturePad label={field.label} value={String(value ?? "")} onChange={onChange} />
      </Field>
    )
  }

  const hours = field.kind === "hours"
  const props = { id, value: String(value ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(hours ? onlyHours(e.target.value) : e.target.value) }
  const nir = field.key === "id.nss"
  if (nir) {
    props.value = formatNir(props.value)
    props.onChange = (e) => {
      const input = e.target
      // Le curseur reste après le même chiffre, malgré les espaces ajoutés.
      const caret = formatNir(input.value.slice(0, input.selectionStart ?? input.value.length)).length
      onChange(formatNir(input.value))
      requestAnimationFrame(() => input.setSelectionRange(caret, caret))
    }
  }

  // L'erreur n'apparaît qu'en quittant le champ, pas pendant la frappe.
  const postal = field.key.endsWith("codePostal")
  const check = field.kind === "email" ? checkEmail : nir ? checkNir : postal ? checkZip : null
  const error = focused ? null : check?.(props.value)
  const validation = error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {}
  const focus = { onFocus: () => setFocused(true), onBlur: () => setFocused(false) }

  return (
    <Field className={span} data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id} className="items-center">{icon}{field.label}</FieldLabel>
      {field.key.endsWith("ville") ? (
        <CityInput id={id} zip={zip ?? ""} value={props.value} onChange={onChange} />
      ) : field.kind === "textarea" ? (
        <Textarea {...props} />
      ) : (
        <Input {...props} {...validation} {...focus} type={hours ? "text" : field.kind} inputMode={hours ? "decimal" : nir || postal || field.kind === "number" ? "numeric" : undefined}
          placeholder={nir ? "0 00 00 00 000 000 00" : undefined} autoComplete={nir ? "off" : undefined} maxLength={postal ? 5 : undefined} />
      )}
      {nir && <FieldDescription>Chiffré et conservé sur cet appareil uniquement : il n'est pas synchronisé.</FieldDescription>}
      {nir && expectsCorsica(nirChars(props.value)) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          Né(e) en Corse ?
          {["A", "B"].map((letter) => (
            // preventDefault : le clavier reste ouvert.
            <Button key={letter} type="button" variant="outline" onMouseDown={(e) => e.preventDefault()} onClick={() => onChange(formatNir(props.value + letter))}>
              2{letter}
            </Button>
          ))}
        </div>
      )}
      {mapAddress !== undefined && <MapLinks label="Adresse" address={mapAddress} />}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
