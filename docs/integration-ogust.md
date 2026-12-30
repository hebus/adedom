# Étude : envoyer les dossiers adédom vers Ogust

Étude du 28/12/2026. Aucun appel authentifié n'a été fait : nous n'avons pas de clés Ogust.

## Conclusion

L'interfaçage est possible avec l'**API REST v2** d'Ogust ([documentation](https://my.ogust.app/api/v2/documentation.php)).
Il faut un **composant serveur** (par exemple une Supabase Edge Function), et un bouton « Envoyer vers Ogust »
qui crée la fiche client d'un dossier terminé. La PWA ne doit pas appeler Ogust directement.

## Ce que propose l'API

- Adresse : `https://api.ogust.app/api/v2/apiogust.php?method=<get|set|rem|search><Objet>`, en POST, réponses JSON.
- Authentification : `getToken` avec la clé publique et une signature HMAC-SHA1 faite avec la clé privée. Jeton valable 10 minutes.
- Clés : dans Ogust, Administration > Société > API (compte administrateur).
- Listes de valeurs : `getList` avec `key=customer.title`, `customer.origin`, etc. Elles dépendent du compte.
- Identifiants externes : objet `externalid`, pour rattacher une fiche Ogust à un dossier adédom.
- Webhooks (sur option) : Ogust prévient une application quand une fiche client ou opportunité change.
- Abonnement : la [page tarifs](https://ogust.com/logiciel-services-a-la-personne/tarifs/) cite l'« API complète » dans l'offre Entreprise (sur devis), limitée à 10 000 appels par jour.

La documentation ne mentionne ni environnement de test, ni objet « prospect », ni envoi binaire de fichier.

## Pourquoi un composant serveur

- La clé privée donne accès au compte Ogust : elle ne peut pas être dans le code d'une PWA publiée.
- Une requête `OPTIONS` sur `getToken` n'a renvoyé aucun en-tête CORS : le navigateur bloquerait a priori les appels.

## Correspondance des champs

### Fiche client (`setCustomer`)

| Ogust (* obligatoire) | Formulaire | Conversion à l'export |
|---|---|---|
| `title` * | `id.civilite` | code lu avec `getList` |
| `last_name` * | `id.nomUsage`, sinon `id.nomNaissance` | |
| `first_name` | `id.prenoms` | |
| `maiden_name` | `id.nomNaissance` | |
| `date_of_birth` | `id.naissance` | `AAAAMMJJ` |
| `social_insurance_number` | `id.nss` | retirer les espaces ; chiffré sur l'appareil de saisie (voir ci-dessous) |
| `email` | `id.mail` | |
| `landline`, `mobile_phone` | `id.telephoneFixe`, `id.mobile` | |
| `main_address` * | `id.adresse`, `id.complement`, `id.codePostal`, `id.ville` | `line`, `supplement`, `zip`, `city` ; `type` lu avec `getList` |
| `origin` * | absent (`eval.origine` n'a pas le même sens a priori) | valeur par défaut ou choix à l'envoi |
| `method_of_payment` * | absent | valeur par défaut |
| `manager` * | absent | associer chaque intervenant à un gestionnaire Ogust |

Dans les dossiers antérieurs au découpage, l'ancienne adresse reste entière dans `id.adresse` : à corriger à la main.

### Le reste du dossier

| Formulaire | Ogust | Remarque |
|---|---|---|
| `referent.*`, `tiers.*` | `setContact` (`id_tiers`, `last_name`, `proche`) | `telephoneFixe`, `mobile`, `email`, `adresse`, `codePostal`, `ville` ; `lien` vers `function` |
| `enfants.*`, `entourage.*`, `aidants.*` | `setContact` avec `proche` | `nom`, `prenom`, téléphones et adresse séparés |
| `pro.*` (médecin, IDE…) | `setContact` avec `entourage=1` | `nom`, `telephone` vers `pro_landline`, `contact` vers `address` |
| `plan.*`, planning souhaité | `setRequest` (`id_customer`, `funnel`, `comment`, `startdate`) | associer les types d'aide aux prestations du catalogue Ogust |
| planning | `setRepetition` : non recommandé | il exige des heures exactes, le formulaire a des créneaux (matin, midi…) |
| dossier complet, signatures, photos | `setDocument` (`url_file`) | il faut un PDF accessible par URL |

`thirdPartyInformations` et `complement` permettent d'alimenter des champs personnalisés, à voir selon le paramétrage du compte.

## Ogust peut-il remplacer Supabase ?

Objectif visé : enregistrer et relire les dossiers dans Ogust, sans les héberger sur Supabase.

| Partie du dossier | Écrire et relire par l'API |
|---|---|
| Identité et adresse | oui (`setCustomer`, `getCustomer`) |
| Contacts et entourage | oui (`setContact`, `searchContact`) |
| Demande, commentaire | oui (`setRequest`, `getRequest`) |
| Évaluation détaillée, actes, aidants, planning | non démontré : `thirdPartyInformations` et `complement` dépendent des champs paramétrés dans le compte |
| Photos, signatures, PDF | non démontré : `setDocument` attend une URL |

**Non démontré à ce jour** : à tester avec des clés (champs personnalisés disponibles, tailles maximales,
copie ou non du fichier de `url_file`). Même si Ogust suffit, il reste un relais serveur, sans stockage,
pour garder la clé privée et contourner l'absence de CORS. La saisie hors ligne reste sur l'appareil.
Si c'est concluant, une implémentation Ogust de `Remote` (`src/lib/sync.ts`) remplacerait Supabase ;
la connexion des intervenants, assurée aujourd'hui par Supabase, serait aussi à remplacer.

**Depuis le 30/12/2026**, les dossiers ne sont plus synchronisés avec Supabase : ils restent sur les appareils
et passent de l'un à l'autre par QR code. Le schéma ci-dessous est à adapter : l'export vers Ogust partirait
de l'appareil, et Supabase ne serait plus un lieu de stockage.

## Architecture recommandée

```
PWA ── synchro actuelle ──> Supabase ──> Edge Function « ogust-export » ──> API Ogust
```

1. L'intervenant relit le dossier signé et appuie sur « Envoyer vers Ogust » (en ligne, dossier synchronisé).
2. La fonction vérifie que l'utilisateur figure dans `adedom_intervenants` (le projet autorise l'inscription libre).
3. Elle cherche `externalid` (`provider=adedom`, `external_id=<id du dossier>`) pour éviter un doublon.
4. Sinon elle cherche un client existant (nom, date de naissance) avec `searchCustomer` et demande confirmation.
5. Elle crée le client, enregistre `externalid`, puis les contacts et la demande.
6. Elle renvoie le résultat ; l'identifiant Ogust est enregistré hors de `dossiers.data`.

Principes :
- **Sens unique**, sur action explicite : un brouillon synchronisé ne doit pas créer de fiche.
- Après la création, Ogust fait foi : pas de mise à jour automatique d'une fiche existante.
- L'export est distinct de `Remote` (`src/lib/sync.ts`), qui sert au stockage des dossiers.

**Numéro de sécurité sociale.** Il n'est pas synchronisé : l'envoi vers Ogust devra partir de l'appareil
de saisie, qui le déchiffre, le transmet puis l'efface (à faire avec l'export).

## Autres voies

| Voie | Avis |
|---|---|
| Ressaisie à partir du PDF (déjà possible) | aucune dépendance, mais double saisie |
| Fichier CSV à importer | le site cite l'import de données, sans publier de format : à demander |
| Zapier (« Créer ou modifier un client ») | limité à la fiche client, sur invitation, et fait transiter les données par un tiers de plus ([article](https://ogust.com/interfacer-vos-applications-avec-ogust/21758/)) |

## Données de santé : bloquant avant la production

Le dossier contient des données de santé et le numéro de sécurité sociale. L'hébergement Supabase actuel
n'est pas validé (voir `README.md`), et une Edge Function sur ce projet ne change rien à cela.
En production, le stockage et le composant d'export doivent être chez un hébergeur certifié HDS.
Nous n'avons trouvé aucune information sur la certification d'Ogust.

## Questions à poser à Ogust

1. Notre abonnement inclut-il l'API, et à quel coût sinon ?
2. Existe-t-il un compte de test ?
3. Comment créer un prospect plutôt qu'un client (`type`, `status`, ou `request` seule) ?
4. `setDocument` copie-t-il le fichier de `url_file`, ou ne conserve-t-il que le lien ?
5. Ogust est-il hébergé chez un hébergeur certifié HDS ? Pouvez-vous fournir le certificat et l'accord de sous-traitance RGPD ?

## Étapes proposées

1. Obtenir les clés (idéalement d'un compte de test) et lire les listes de valeurs avec `getList`.
2. ~~Adapter le formulaire~~ (fait).
3. Écrire l'Edge Function limitée à la fiche client et à `externalid`, avec des données fictives.
4. Ajouter les contacts et la demande, puis le PDF.
