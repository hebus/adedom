// Transcription du « Dossier d'évaluation des besoins » V2 (05/04/2018), 8 pages.
export type Value = string | string[] | boolean
export type Data = Record<string, Value>

/** Le champ n'est affiché que si `option` est cochée dans le champ `key`. */
type Condition = { showIf?: { key: string; option: string } }

export type Field = Condition & (
  | { kind: "text" | "tel" | "email" | "date" | "number" | "hours" | "textarea" | "signature" | "photos"; key: string; label: string; wide?: boolean }
  | { kind: "single" | "multi"; key: string; label: string; options: string[]; wide?: boolean }
)

export type Section =
  | { type?: "fields"; title: string; fields: Field[] }
  | { type: "repeat"; title: string; key: string; itemLabel: string; min: number; countKey?: string; fields: Field[] }
  | { type: "planning"; title: string; note: string }

export type Step = { id: string; title: string; sections: Section[] }

type Kind = "text" | "tel" | "email" | "date" | "number" | "hours" | "textarea" | "signature"
const f = (kind: Kind) => (key: string, label: string): Field => ({ kind, key, label, wide: kind === "textarea" || kind === "signature" })
const text = f("text"), tel = f("tel"), email = f("email"), date = f("date"), num = f("number"), hours = f("hours"), area = f("textarea"), sign = f("signature")
const photos = (key: string, label: string): Field => ({ kind: "photos", key, label, wide: true })
const single = (key: string, label: string, options: string[]): Field => ({ kind: "single", key, label, options, wide: true })
const multi = (key: string, label: string, options: string[]): Field => ({ kind: "multi", key, label, options, wide: true })
const ouiNon = (key: string, label: string): Field => ({ kind: "single", key, label, options: ["Oui", "Non"] })

// Découpage attendu par les fiches client et contact d'Ogust (API v2).
const identiteContact = (p = ""): Field[] => [text(`${p}nom`, "Nom"), text(`${p}prenom`, "Prénom")]
const localite = (p = ""): Field[] => [text(`${p}codePostal`, "Code postal"), text(`${p}ville`, "Ville")]
const coordonnees = (p = ""): Field[] => [
  tel(`${p}telephoneFixe`, "Téléphone fixe"), tel(`${p}mobile`, "Téléphone portable"),
  email(`${p}email`, "Adresse mail"), area(`${p}adresse`, "Adresse (numéro et voie)"), ...localite(`${p}`),
]
const personne = (p: string): Field[] => [
  ...identiteContact(`${p}.`), ...coordonnees(`${p}.`), text(`${p}.lien`, "Lien avec la personne accompagnée"),
]

const PROFESSIONNELS = [
  "Médecin traitant", "Soins infirmiers (IDE - SSIAD)", "Paramédicaux", "HAD", "Équipe spécialisée Alzheimer",
  "Hôpital de jour", "Télé assistance", "Portage de repas", "Accueil de jour", "Accompagnement", "Autres",
]
const ACTES = [
  "Transferts", "Déplacement à l'intérieur", "Toilette", "Élimination", "Habillage", "Cuisine", "Alimentation",
  "Suivi du traitement", "Ménage", "Alerter", "Déplacement à l'extérieur", "Transports",
  "Activités du temps libre", "Achats", "Gestion (budget…)", "Orientation", "Cohérence",
]
export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
export const CRENEAUX = ["Matin", "Midi", "Après-midi", "Soir", "Nuit"]

const AIDE_PERSONNE = "Aide à la personne"
const AIDE_DOMESTIQUE = "Aide pour les activités domestiques"
const si = (option: string, field: Field): Field => ({ ...field, showIf: { key: "plan.types", option } })

export function isVisible({ showIf }: Field, data: Data) {
  if (!showIf) return true
  const value = data[showIf.key]
  return Array.isArray(value) && value.includes(showIf.option)
}

export const STEPS: Step[] = [
  { id: "identite", title: "Identité et contacts", sections: [
    { title: "Identité de la personne accompagnée", fields: [
      single("id.civilite", "Civilité", ["M.", "Mme"]),
      text("id.nomNaissance", "Nom de naissance"), text("id.nomUsage", "Nom d'usage"),
      text("id.prenoms", "Prénoms"), date("id.naissance", "Date de naissance"),
      { ...text("id.adresse", "Adresse (numéro et voie)"), wide: true },
      { ...text("id.complement", "Complément d'adresse (résidence, étage…)"), wide: true },
      ...localite("id."),
      tel("id.telephoneFixe", "Téléphone fixe"), tel("id.mobile", "Téléphone portable"),
      text("id.nss", "N° de sécurité sociale"), email("id.mail", "Adresse mail"),
    ] },
    { title: "Tiers rencontrés ou contactés", fields: personne("tiers") },
    { title: "Personne référente", fields: personne("referent") },
  ] },
  { id: "circonstances", title: "Circonstances", sections: [
    { title: "Circonstance de l'évaluation", fields: [
      single("eval.nature", "Nature de l'évaluation", ["Première évaluation", "Évaluation annuelle", "Urgence"]),
      multi("eval.origine", "Origine de la demande", ["La personne", "La famille", "Un professionnel", "L'association"]),
      multi("eval.motifs", "Motifs", [
        "Dégradation de l'état de santé ou de l'autonomie de la personne", "Événement et situations de rupture",
        "Hospitalisation récente", "Changement de lieu de vie", "Départ / décès d'un proche",
        "Perte d'autonomie / maladie d'un proche", "Entrée du conjoint en établissement", "Épuisement de l'aidant", "Autre",
      ]),
      area("eval.commentaires", "Commentaires"),
    ] },
  ] },
  { id: "expression", title: "Expression et vie sociale", sections: [
    { title: "Expression de la personne (souhaits, projets…)", fields: [
      ouiNon("expr.capacite", "Capacité d'expression"),
      area("expr.texte", "Expression de la personne évaluée"),
      multi("expr.demandes", "Demandes en cours", ["EHPAD", "Accueil de jour", "Autres"]),
      area("expr.commentaires", "Commentaires"),
    ] },
    { title: "Environnement social de la personne", fields: [
      single("social.famille", "Situation familiale", ["Marié(e)", "Pacsé(e)", "En concubinage", "Célibataire", "Séparé(e)", "Divorcé(e)", "Veuf-ve"]),
      single("social.modeVie", "Mode de vie", [
        "Vit seul", "Vit avec une personne autonome", "Vit chez une autre personne", "Conjoint en établissement",
        "Vit avec une personne en perte d'autonomie ou en situation de handicap",
      ]),
      area("social.commentaires", "Commentaires"),
      num("social.nbEnfants", "Nombre d'enfants"),
    ] },
    { type: "repeat", title: "Enfants", key: "enfants", itemLabel: "Enfant", min: 0, countKey: "social.nbEnfants", fields: [
      ...identiteContact(), ...coordonnees(), area("contacts", "Nature et fréquence des contacts"),
    ] },
    { title: "Relations sociales", fields: [
      ouiNon("social.isolement", "Isolement"),
      area("social.entourage", "Entourage, bénévoles (nature et fréquence des contacts)"),
    ] },
    { title: "Activités / occupations", fields: [
      ouiNon("activites.exterieur", "Participation à des activités à l'extérieur"),
      ouiNon("activites.domicile", "Participation à des activités au domicile"),
      area("activites.details", "Précisions sur les activités"),
      ouiNon("activites.animaux", "Présence d'animaux"),
    ] },
  ] },
  { id: "protection", title: "Protection et budget", sections: [
    { title: "Protection administrative ou juridique", fields: [
      multi("protection.mesures", "Mesures en place", [
        "Mesure d'accompagnement social personnalisé ou judiciaire (MASP ou MAJ)", "Mandat de protection future",
        "Habilitation familiale", "Sauvegarde de justice", "Curatelle simple", "Curatelle renforcée", "Tutelle",
      ]),
    ] },
    { title: "Représentant légal", fields: personne("protection.representant").slice(0, -1) },
    { title: "Situation administrative et budgétaire", fields: [
      text("admin.retraite", "Caisse de retraite"), text("admin.complementaire", "Protection complémentaire"),
      text("admin.dependance", "Assurance dépendance"),
      area("admin.droits", "Droits et prestations ouverts ou demande en cours (APA, MDPH, CAF…)"),
      area("admin.budget", "Situation budgétaire actuelle"),
    ] },
  ] },
  { id: "aides", title: "Aides actuelles", sections: [
    { type: "repeat", title: "Aide apportée par l'entourage", key: "entourage", itemLabel: "Aidant", min: 2, fields: [
      ...identiteContact(), text("lien", "Lien"), area("adresse", "Adresse (numéro et voie)"), ...localite(),
      tel("telephoneFixe", "Téléphone fixe"), tel("mobile", "Téléphone portable"), email("mail", "Adresse mail"),
      area("aide", "Nature et fréquence de l'aide apportée"),
      ouiNon("indispensable", "Aide indispensable"),
      area("relais", "Possibilité de relais (par un aidant non professionnel)"),
    ] },
    ...PROFESSIONNELS.map((label, i): Section => ({ title: label, fields: [
      text(`pro.${i}.nom`, "Nom"), tel(`pro.${i}.telephone`, "Téléphone professionnel"),
      area(`pro.${i}.contact`, "Adresse (numéro et voie)"), ...localite(`pro.${i}.`), area(`pro.${i}.taches`, "Nature des tâches, soins, fréquence"),
    ] })),
    { title: "Aides techniques existantes", fields: [
      area("tech.mobilite", "Aide à la mobilité, aux transferts et à l'installation"),
      area("tech.sanitaires", "Aide pour les sanitaires"),
      area("tech.communication", "Aide pour la communication et la lecture"),
      area("tech.prehension", "Aide à la préhension, l'habillage et les activités courantes"),
    ] },
  ] },
  { id: "logement", title: "Logement et transports", sections: [
    { title: "Logement", fields: [
      text("logement.eau", "Localisation vanne d'arrêt d'eau"), photos("logement.eau.photos", "Photos : vanne d'arrêt d'eau"), text("logement.electricite", "Localisation compteur électrique"), photos("logement.electricite.photos", "Photos : compteur électrique"),
      text("logement.gaz", "Localisation vanne d'arrêt de gaz"), photos("logement.gaz.photos", "Photos : vanne d'arrêt de gaz"),
      multi("logement.acces", "Accès", ["Marches", "Escaliers", "Étage avec ascenseur", "Autre"]),
      multi("logement.difficultes", "Difficultés dans les pièces à vivre et les espaces de circulation", [
        "Présence de marches", "Tapis ou mobiliers gênant les déplacements", "Difficulté de fermeture des volets",
        "Sols défectueux (glissants, vétustes)", "Équipement inadapté, vétuste ou absent", "Autres éléments posant des difficultés",
      ]),
      area("logement.details", "Précisions sur les difficultés"),
      multi("logement.sanitaires", "Sanitaires", ["Absence de salle de bain ou de salle d'eau", "Baignoire ou douche inadaptée", "WC inadaptés", "WC absents"]),
    ] },
    { title: "Transports", fields: [
      ouiNon("transport.collectif", "Transports collectifs accessibles"), ouiNon("transport.collectifUsage", "Utilisation des transports collectifs"),
      ouiNon("transport.vehicule", "Véhicule individuel"), ouiNon("transport.vehiculeUsage", "Utilisation du véhicule individuel"),
      area("transport.commerces", "Proximité des commerces et services / habitudes"),
    ] },
  ] },
  { id: "actes", title: "Actes quotidiens", sections: ACTES.map((label, i): Section => ({ title: label, fields: [
    single(`acte.${i}.niveau`, "Réalisation", ["Fait seul", "Fait avec", "Ne fait pas"]),
    area(`acte.${i}.note`, "Précisions"),
  ] })) },
  { id: "aidants", title: "Proches aidants", sections: [
    { type: "repeat", title: "Situation et besoins des proches aidants", key: "aidants", itemLabel: "Proche aidant", min: 1, fields: [
      ...identiteContact(), ...coordonnees(),
      text("lien", "Lien de parenté ou de proximité"), num("age", "Âge"),
      multi("famille", "Situation familiale", ["Vit seul", "Vit en couple", "A des enfants ou des personnes à charge", "Est aidant d'autres personnes"]),
      single("lieuVie", "Lieu de vie", ["Cohabitation avec l'aidé", "Grande proximité", "Proximité", "Éloignement"]),
      area("vieFamiliale", "Vie familiale et socio-économique de l'aidant"),
      area("viePro", "Vie professionnelle de l'aidant"),
      area("sante", "Santé de l'aidant (ressentie et objective)"),
      area("ressenti", "Ressenti : pérennité de l'aide, sentiment d'isolement, articulation avec l'entourage professionnel ou non"),
      area("projets", "Perspectives et projets de l'aidant"),
      area("besoins", "Les besoins identifiés"),
    ] },
  ] },
  { id: "plan", title: "Plan d'aide et planning", sections: [
    { title: "Plan d'aide d'intervention et préconisations", fields: [
      multi("plan.types", "Types d'aide", [AIDE_PERSONNE, AIDE_DOMESTIQUE]),
      si(AIDE_PERSONNE, multi("plan.personne", "Aide à la personne", [
        "Prise des repas / médicaments (préparés par l'aidant ou l'IDE)", "Toilette", "Changes", "Habillage", "Transferts",
        "Accompagnement à l'intérieur", "Accompagnement à l'extérieur", "Compagnie", "Activités (jeux, lecture…)", "Autres",
      ])),
      si(AIDE_PERSONNE, text("plan.personneAutres", "Aide à la personne : autres")),
      si(AIDE_DOMESTIQUE, multi("plan.domestique", "Activités domestiques", [
        "Entretien du logement", "Entretien du linge", "Préparation des repas", "Courses", "Démarches administratives", "Autres",
      ])),
      si(AIDE_DOMESTIQUE, text("plan.domestiqueAutres", "Activités domestiques : autres")),
      area("plan.notes", "Préconisations détaillées"),
      date("plan.debut", "Date de début de l'intervention"), hours("plan.heures", "Nombre d'heures"), text("plan.aide", "Aide"),
    ] },
    { type: "planning", title: "Planning souhaité", note: "Le service des plannings fera de son mieux pour respecter les horaires souhaités. Les créneaux du matin, du midi et du soir sont en priorité réservés aux aides à la personne ; l'entretien du logement, du linge et les courses sont préférables l'après-midi." },
    { title: "Aides techniques à mettre en place", fields: [
      multi("mettre.tech", "Aides techniques", [
        "Drap de glisse (rehausser une personne au lit)", "Verticalisateur", "Lève-personne", "Siège pivotant (baignoire)",
        "Tabouret (douche)", "Bassin gonflable / nettoyage des cheveux au lit", "Autres",
      ]),
      text("mettre.techAutres", "Aides techniques : autres"),
      multi("mettre.preco", "Autres préconisations", [
        "Soins infirmiers (soins d'escarres, bande de contention…)", "Autres interventions paramédicales (pédicure, kiné…)",
        "Prise de contact avec France Alzheimer", "Droit au répit pour les proches aidants (contacter le conseil départemental)",
      ]),
    ] },
  ] },
  { id: "signatures", title: "Signatures", sections: [
    { title: "Signatures", fields: [date("sig.date", "Date")] },
    { title: "La personne aidée (ou son représentant légal)", fields: [text("sig.personneNom", "Nom et prénom"), sign("sig.personne", "Signature de la personne aidée")] },
    { title: "L'association", fields: [text("sig.assoNom", "Nom et prénom"), sign("sig.asso", "Signature de l'association")] },
  ] },
]

/**
 * Reprend les saisies des dossiers créés avant le découpage des champs. Rien n'est effacé :
 * une ancienne valeur ne sert que si le nouveau champ n'a jamais été saisi.
 */
export function upgradeData(data: Data): Data {
  const next = { ...data }
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== "string" || !value) continue
    if (key === "protection.representant") next["protection.representant.adresse"] ??= value
    const [, prefix, old] = /^(.*\.)(coordonnees|identite|telephone)$/.exec(key) ?? []
    // « pro.N.telephone » est un champ actuel.
    if (!old || prefix.startsWith("pro.")) continue
    const mobile = /^\s*(\+33|0033|0)\s*[67]/.test(value)
    const target = prefix + (old === "coordonnees" ? "adresse" : old === "identite" ? "nom" : mobile ? "mobile" : "telephoneFixe")
    next[target] ??= value
  }
  return next
}

export const planningKey = (jour: string, creneau: string) => `planning.${jour}.${creneau}`
export const repeatKey = (section: string, index: number, key: string) => `${section}.${index}.${key}`

/**
 * Nombre d'éléments à afficher. Avec `countKey`, c'est exactement la valeur saisie (20 au plus) ;
 * sinon le minimum du papier, ou davantage si l'utilisateur en a ajouté.
 */
export function repeatCount(data: Data, { key, min, countKey }: { key: string; min: number; countKey?: string }) {
  if (countKey) return Math.min(20, Math.max(0, Math.floor(Number(data[countKey] ?? 0)) || 0))
  let max = Math.max(min, Number(data[`${key}.count`] ?? 0))
  for (const k of Object.keys(data)) {
    const [section, index, field] = k.split(".")
    if (section === key && field) max = Math.max(max, Number(index) + 1)
  }
  return max
}

export function displayName(data: Data) {
  return [data["id.nomUsage"] || data["id.nomNaissance"], data["id.prenoms"]].filter(Boolean).join(" ") || "Sans nom"
}
