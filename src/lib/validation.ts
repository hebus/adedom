// Contrôles indicatifs : ils signalent une erreur sans empêcher la saisie ni l'envoi.

/** NIR : 13 caractères et une clé sur 2 chiffres (97 moins le reste de la division par 97). */
export function checkNir(value: string): string | null {
  const nir = value.replace(/[\s.-]/g, "").toUpperCase()
  if (!nir) return null
  if (nir.length !== 15) return `Le numéro doit comporter 15 caractères, clé comprise (${nir.length} saisis).`
  // En Corse, le département 2A ou 2B remplace deux chiffres.
  if (!/^[123478]\d{4}(\d{2}|2A|2B)\d{8}$/.test(nir)) return "Format non reconnu : vérifiez le premier chiffre et les caractères saisis."
  const number = Number(nir.slice(0, 13).replace("2A", "19").replace("2B", "18"))
  return 97 - (number % 97) === Number(nir.slice(13)) ? null : "La clé ne correspond pas au numéro : vérifiez la saisie."
}

export function checkEmail(value: string): string | null {
  const email = value.trim()
  if (!email || /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email)) return null
  return "Adresse e-mail incomplète ou incorrecte (exemple : nom@domaine.fr)."
}
