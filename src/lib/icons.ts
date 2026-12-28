// Une notion = une icône, partout. Les icônes accompagnent le texte et sont masquées aux lecteurs d'écran.
import {
  AccessibilityIcon, ActivityIcon, BabyIcon, BathIcon, BedIcon, BrainIcon, BriefcaseIcon, BuildingIcon, BusIcon, CalendarDaysIcon, CameraIcon,
  CalendarIcon, CarIcon, ClipboardCheckIcon, ClipboardListIcon, ClockIcon, CloudSunIcon, CookingPotIcon, DoorOpenIcon,
  DropletIcon, EarIcon, FileTextIcon, FlameIcon, FootprintsIcon, GamepadIcon, HandHeartIcon, HashIcon, HeartHandshakeIcon,
  HeartPulseIcon, HospitalIcon, HouseIcon, IdCardIcon, LandmarkIcon, LinkIcon, ListChecksIcon, MailIcon, MapPinIcon,
  MessageSquareTextIcon, MoonIcon, PawPrintIcon, PenLineIcon, PhoneIcon, PillIcon, ScaleIcon, ShieldIcon, ShirtIcon,
  ShoppingBasketIcon, SirenIcon, SparklesIcon, StethoscopeIcon, SunIcon, SunriseIcon, SunsetIcon, SyringeIcon, UserCheckIcon,
  UserIcon, UsersIcon, UtensilsIcon, WalletIcon, WrenchIcon, ZapIcon, type LucideIcon,
} from "lucide-react"
import type { Field } from "./schema"

export const STEP_ICONS: Record<string, LucideIcon> = {
  identite: UserIcon, circonstances: ClipboardListIcon, expression: MessageSquareTextIcon, protection: ScaleIcon,
  aides: HandHeartIcon, logement: HouseIcon, actes: ActivityIcon, aidants: HeartHandshakeIcon,
  plan: CalendarDaysIcon, signatures: PenLineIcon, recap: FileTextIcon,
}

const SECTION_ICONS: Record<string, LucideIcon> = {
  "Identité de la personne accompagnée": UserIcon, "Tiers rencontrés ou contactés": UsersIcon, "Personne référente": UserCheckIcon,
  "Environnement social de la personne": UsersIcon, "Enfants": BabyIcon, "Relations sociales": HeartHandshakeIcon,
  "Activités / occupations": GamepadIcon, "Situation administrative et budgétaire": WalletIcon,
  "Médecin traitant": StethoscopeIcon, "Soins infirmiers (IDE - SSIAD)": SyringeIcon, "Paramédicaux": HeartPulseIcon,
  "HAD": BedIcon, "Équipe spécialisée Alzheimer": BrainIcon, "Hôpital de jour": HospitalIcon, "Télé assistance": SirenIcon,
  "Portage de repas": UtensilsIcon, "Accueil de jour": BuildingIcon, "Accompagnement": HandHeartIcon,
  "Représentant légal": UserCheckIcon, "Aides techniques existantes": WrenchIcon, "Aides techniques à mettre en place": WrenchIcon, "Transports": BusIcon,
  "Transferts": AccessibilityIcon, "Déplacement à l'intérieur": FootprintsIcon, "Toilette": BathIcon, "Élimination": DropletIcon,
  "Habillage": ShirtIcon, "Cuisine": CookingPotIcon, "Alimentation": UtensilsIcon, "Suivi du traitement": PillIcon,
  "Ménage": SparklesIcon, "Alerter": SirenIcon, "Déplacement à l'extérieur": DoorOpenIcon,
  "Activités du temps libre": GamepadIcon, "Achats": ShoppingBasketIcon, "Gestion (budget…)": WalletIcon,
  "Orientation": MapPinIcon, "Cohérence": BrainIcon,
}

/** À défaut d'icône propre, une section reprend celle de son étape. */
export const sectionIcon = (title: string, stepId: string) => SECTION_ICONS[title] ?? STEP_ICONS[stepId]

export const SLOT_ICONS: Record<string, LucideIcon> = {
  "Matin": SunriseIcon, "Midi": SunIcon, "Après-midi": CloudSunIcon, "Soir": SunsetIcon, "Nuit": MoonIcon,
}

// La première règle qui correspond l'emporte ; elle porte sur la fin de la clé du champ.
const BY_KEY: [RegExp, LucideIcon][] = [
  [/nss$/, IdCardIcon], [/(adresse|complement|codePostal|ville|representant|contact|commerces)$/, MapPinIcon], [/(lien|articulation)$/, LinkIcon],
  [/(nom\w*|Nom|prenoms?|civilite)$/, UserIcon], [/\.eau$/, DropletIcon], [/electricite$/, ZapIcon], [/gaz$/, FlameIcon],
  [/vehicule\w*$/, CarIcon], [/collectif\w*$/, BusIcon], [/animaux$/, PawPrintIcon], [/retraite$/, LandmarkIcon],
  [/(complementaire|dependance)$/, ShieldIcon], [/budget$/, WalletIcon], [/capacite$/, EarIcon], [/viePro$/, BriefcaseIcon],
  [/sante$/, HeartPulseIcon], [/(aide|indispensable|relais)$/, HandHeartIcon], [/sanitaires$/, BathIcon],
  [/(mobilite|acces)$/, AccessibilityIcon], [/niveau$/, ClipboardCheckIcon],
]

export function fieldIcon({ kind, key }: Field): LucideIcon {
  if (kind === "photos") return CameraIcon
  if (kind === "tel") return PhoneIcon
  if (kind === "email") return MailIcon
  if (kind === "date") return CalendarIcon
  if (kind === "hours") return ClockIcon
  if (kind === "signature") return PenLineIcon
  const match = BY_KEY.find(([pattern]) => pattern.test(key))
  if (match) return match[1]
  if (kind === "number") return HashIcon
  return kind === "textarea" || kind === "text" ? MessageSquareTextIcon : ListChecksIcon
}
