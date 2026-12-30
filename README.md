# adédom : dossier d'évaluation des besoins (POC)

PWA hors ligne pour iPhone et iPad. **Données fictives uniquement** : l'hébergement Supabase n'est pas validé pour des données de santé.

## Commandes
- `npm run dev`, `npm test`, `npm run build` (résultat dans `dist/`, à servir en HTTPS ; `BASE_PATH` pour un sous-dossier)
- `.env.local` : `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (lues au moment du build)

## Installer la base (projet « angel »)
1. SQL Editor : exécuter `supabase/migrations/20261228000000_adedom_dossiers.sql`.
2. Authentication > Users > Add user : créer chaque intervenant.
3. SQL Editor : l'autoriser avec `supabase/ajouter-intervenant.sql`.

## Publication
Chaque push sur `main` teste, construit et publie sur https://hebus.github.io/adedom/ (`.github/workflows/pages.yml`).
Les deux valeurs `VITE_*` sont des variables du dépôt.

## Transfert entre appareils
Les dossiers ne sont plus synchronisés avec Supabase. « Envoyer » affiche un QR code et un code à 6 chiffres,
« Recevoir » scanne le premier et demande le second. Les données passent directement d'un appareil à l'autre
(WebRTC) ; Supabase Realtime ne sert qu'à la mise en relation. Il faut Internet, et de préférence le même Wi-Fi.
Si un champ a été modifié des deux côtés, le récepteur choisit la valeur à garder.

## Sur l'appareil
Dans Safari : Partager > « Sur l'écran d'accueil ». Ouvrir ensuite l'app depuis l'icône et s'y connecter avec Internet
(l'app installée a son propre stockage, distinct de celui de Safari).

## Repères
- `src/lib/schema.ts` : les champs du formulaire papier
- `src/lib/nir.ts` : le numéro de sécurité sociale, chiffré et conservé sur l'appareil de saisie (perdu si les données de l'app sont effacées)
- `src/lib/sync.ts` : synchronisation, désactivée (`SYNC_ENABLED` dans `src/lib/supabase.ts`) ; implémenter `Remote` pour envoyer ailleurs (application HDS)
- `src/lib/p2p.ts`, `transfer.ts`, `merge.ts` : transfert des dossiers entre appareils
