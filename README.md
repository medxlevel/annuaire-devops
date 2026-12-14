# Annuaire stages et emplois

Mini-projet DevOps de M1 SI, Université Oran 1 Ahmed Ben Bella. L’annuaire Flask fourni par l’enseignante a été importé avec le CSV et les quatre tests d’origine. L’interface permet d’ajouter et de supprimer des contacts, de les rechercher et de voir la version déployée.

## Équipe

- Membre 1 — nom et prénom à renseigner
- Membre 2 — nom et prénom à renseigner

[Dépôt privé](https://github.com/medxlevel/annuaire-devops) · [GitHub Actions](https://github.com/medxlevel/annuaire-devops/actions/workflows/ci-cd.yml) · [Paquet GHCR](https://github.com/users/medxlevel/packages/container/package/annuaire-devops)

## Pipeline sur `main`

| Étape | Vérification |
| --- | --- |
| **Build** | Construit l’image avec Docker, la publie dans GHCR avec le SHA du commit et transmet son digest. |
| **Test** | Installe les dépendances et exécute les quatre tests Pytest fournis. |
| **Deploy** | Récupère l’image par digest, vérifie la persistance et le retour arrière, puis lance le conteneur sur le port 5000 et interroge `/healthz`. |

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
