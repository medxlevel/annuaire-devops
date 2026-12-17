# Annuaire stages et emplois

Mini-projet DevOps de M1 SI, Université Oran 1 Ahmed Ben Bella. L’annuaire Flask fourni par l’enseignante a été importé avec le CSV et les quatre tests d’origine. L’interface, redessinée en salle de classe en pixel art, permet d’ajouter, de modifier et de supprimer des contacts, de les rechercher et de voir la version déployée.

## Équipe

- Ibrahim Harouna Ahmad
- Abderraouf Hadek

[Dépôt public](https://github.com/medxlevel/annuaire-devops) · [GitHub Actions](https://github.com/medxlevel/annuaire-devops/actions/workflows/ci-cd.yml)

[Rapport final avec captures (PDF)](docs/Rapport-Mini-Projet-DevOps.pdf) · [Guide de présentation du binôme (PDF)](docs/Guide-presentation-DevOps.pdf)

## Interface et fonctionnalités

L’annuaire se présente comme une salle de classe en pixel art : tableau noir où le titre s’écrit à la craie, fenêtre qui passe du jour à la nuit, horloge à l’heure réelle et compteurs façon jeu vidéo. Chaque contact reçoit un petit personnage pixel généré à partir de son nom.

| Fonctionnalité | Détail |
| --- | --- |
| Recherche instantanée | Filtre pendant la saisie, ignore les accents et surligne le passage trouvé. `GET /?q=` fonctionne aussi sans JavaScript. |
| Tri et filtre | Tri par nom, prénom ou ajout récent (`?tri=`), filtre par initiale du nom, vue cartes ou liste. |
| Ajout contrôlé | Champs obligatoires (`400`), e-mail et téléphone valides (`400`), adresse déjà présente (`409`). |
| Modification | `POST /modifier/<id>` depuis une fenêtre d’édition. |
| Suppression annulable | Confirmation en deux clics, puis `POST /annuler` restaure la fiche pendant quelques secondes. |
| Exports | `GET /export.csv` pour tout l’annuaire, `GET /contact/<id>.vcf` pour une fiche, `GET /api/contacts?q=` en JSON. |
| Confort | Thème jour et nuit mémorisé, sons 8 bits désactivés par défaut, raccourcis <kbd>/</kbd> pour chercher et <kbd>N</kbd> pour ajouter, animations réduites si le système le demande. |

Le format du CSV ne change pas : les volumes Docker existants restent compatibles et `/healthz` contrôle toujours les mêmes colonnes. Les polices pixel sont chargées depuis Google Fonts ; sans accès internet, la page utilise une police à chasse fixe.

## Pipeline sur `main`

| Étape | Vérification |
| --- | --- |
| **Build** | Construit l’image avec Docker, la publie dans GHCR avec le SHA du commit et transmet son digest. |
| **Test** | Installe les dépendances et exécute les quatre tests Pytest fournis, puis les sept tests des nouvelles fonctionnalités. |
| **Deploy** | Récupère l’image par digest, vérifie la persistance et le retour arrière, puis lance le conteneur sur le port 5000 et interroge `/healthz`. |

## Résultats vérifiés

### Nouvelle interface (17 décembre 2026)

L’[exécution du 17 décembre 2026](https://github.com/medxlevel/annuaire-devops/actions/runs/50012941544) est passée sur le commit `603819f`, qui apporte la nouvelle interface et les nouvelles fonctionnalités.

- Build a publié l’image avec le digest `sha256:920dd399c1e2849590c7aa51e890616d04fe25a52b1c2cec0110c77dcd8cda5a`. [Job Build](https://github.com/medxlevel/annuaire-devops/actions/runs/50012941544/job/154166850994)
- Les onze tests Pytest sont passés : les quatre d’origine et les sept nouveaux. [Job Test](https://github.com/medxlevel/annuaire-devops/actions/runs/50012941544/job/154167026438)
- Deploy a vérifié la persistance après remplacement du conteneur et le retour à la version saine. [Job Deploy](https://github.com/medxlevel/annuaire-devops/actions/runs/50012941544/job/154167233069)

### Version présentée dans le rapport (16 décembre 2026)

L’[exécution du 16 décembre 2026](https://github.com/medxlevel/annuaire-devops/actions/runs/49917989936) est passée sur le commit `01e2bef`.

- Build a publié l’image `ghcr.io/medxlevel/annuaire-devops` avec le digest `sha256:2547e3e9c77019f27b0d40c919a414723e230fa46d5cdc6f0f2f696a07d79630`. [Job Build](https://github.com/medxlevel/annuaire-devops/actions/runs/49917989936/job/153848734907) · [Capture](docs/captures/build.jpg)
- Les quatre tests Pytest d’origine sont passés. [Job Test](https://github.com/medxlevel/annuaire-devops/actions/runs/49917989936/job/153848972128) · [Capture](docs/captures/test.jpg)
- Deploy a récupéré l’image du registre. Le contact est resté visible après le remplacement du conteneur et le retour arrière. Le port 5000 a répondu avec le statut `ok`. [Job Deploy](https://github.com/medxlevel/annuaire-devops/actions/runs/49917989936/job/153849106598) · [Capture](docs/captures/deploy.jpg)

![Résumé GitHub Actions avec les trois jobs réussis](docs/captures/pipeline.jpg)

La capture GHCR montre le tag de l’image correspondant au commit. L’accès direct au paquet est réservé aux comptes autorisés. [Capture de l’image Docker](docs/captures/image-ghcr.jpg)

## Environnement de déploiement

Le job Deploy utilise par défaut un runner GitHub hébergé. Le conteneur de démonstration vit pendant le job. Pour conserver les données entre deux exécutions, on peut définir la variable `DEPLOY_RUNNER` avec le label d’un runner Linux dédié équipé de Docker et de curl. Ce runner utilise le même volume nommé pour les déploiements successifs. Le déploiement Docker local permet aussi de conserver le CSV entre deux démonstrations.

## Reproduire la démonstration

```bash
python -m pip install -r requirements.txt
python -m pytest -v
docker build -t annuaire-devops:local .
bash scripts/verify-deployment.sh annuaire-devops:local demo
bash scripts/deploy.sh annuaire-devops:local demo
```

Ouvrir [l’annuaire local](http://localhost:5000). Le script de vérification utilise par défaut le port 5000, puis libère son conteneur et son volume de test. Si ce port est déjà occupé par l’annuaire, lancer la vérification avec `PROOF_PORT=5001`.

Pour la présentation, ajouter un contact fictif dans le navigateur, puis remplacer le conteneur avec `bash scripts/deploy.sh annuaire-devops:local demo-v2`. Le pied de page affiche la nouvelle version et le contact reste consultable. Le scénario automatisé teste aussi une image qui quitte immédiatement, vérifie que le conteneur précédent reprend sur le même port et confirme que le contact est toujours présent.

## Difficultés rencontrées et solutions

- **Écriture du CSV dans Docker.** Le volume est monté sur le répertoire `/app/data`. Docker initialise un volume neuf avec le CSV fourni et les droits du compte applicatif. L’application écrit le CSV dans un fichier temporaire puis le remplace en une opération.
- **Traçabilité des versions.** Le workflow publie une étiquette par commit et déploie par digest, ce qui identifie l’image exacte quel que soit le contenu des étiquettes.
- **Échec au démarrage.** Le script arrête et conserve l’ancien conteneur jusqu’à la réussite du contrôle HTTP. En cas d’échec, il redémarre l’ancien conteneur avec le même volume et signale l’échec de la nouvelle version. Le remplacement peut entraîner une brève interruption.
