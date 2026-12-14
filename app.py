import csv
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from flask import Flask, request, render_template, redirect, url_for

app = Flask(__name__)
app.config["CSV_FILE"] = os.getenv("CONTACTS_FILE", "contacts.csv")
app.config["APP_VERSION"] = os.getenv("APP_VERSION", "local")
FIELDNAMES = ["id", "nom", "prenom", "telephone", "email"]

VERROU_CSV = Lock()


def lire_contacts():
    fichier = app.config["CSV_FILE"]
    if not os.path.exists(fichier):
        return []
    with open(fichier, mode="r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        contacts = []
        for row in reader:
            row["id"] = int(row["id"])
            contacts.append(row)
        return contacts

def ecrire_contacts(contacts):
    fichier = Path(app.config["CSV_FILE"])
    fichier.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(
        mode="w", encoding="utf-8", newline="", dir=fichier.parent, delete=False
    ) as stream:
        temporaire = Path(stream.name)
        try:
            writer = csv.DictWriter(stream, fieldnames=FIELDNAMES)
            writer.writeheader()
            writer.writerows(contacts)
            stream.close()
            temporaire.replace(fichier)
        finally:
            stream.close()
            temporaire.unlink(missing_ok=True)


@app.route("/")
def index():
    recherche = request.args.get("q", "").strip()
    with VERROU_CSV:
        contacts = lire_contacts()
    if recherche:
        contacts = [
            contact for contact in contacts
            if recherche.casefold() in " ".join(contact[field] for field in FIELDNAMES[1:]).casefold()
        ]
    return render_template(
        "index.html", contacts=contacts, query=recherche, version=app.config["APP_VERSION"]
    )


@app.get("/healthz")
def health():
    try:
        with VERROU_CSV:
            with open(app.config["CSV_FILE"], encoding="utf-8", newline="") as stream:
                reader = csv.DictReader(stream)
                if reader.fieldnames != FIELDNAMES:
                    return {"status": "unavailable"}, 503
            lire_contacts()
    except (OSError, ValueError, TypeError, csv.Error):
        return {"status": "unavailable"}, 503
    return {"status": "ok", "version": app.config["APP_VERSION"]}


@app.route("/ajouter", methods=["POST"])
def ajouter_contact():
    nom = request.form.get("nom")
    prenom = request.form.get("prenom")
    telephone = request.form.get("telephone")
    email = request.form.get("email")

    if not nom or not prenom or not telephone or not email:
        return "Tous les champs sont obligatoires", 400

    with VERROU_CSV:
        contacts = lire_contacts()
        nouveau_id = max([c["id"] for c in contacts], default=0) + 1
        contacts.append({
            "id": nouveau_id,
            "nom": nom,
            "prenom": prenom,
            "telephone": telephone,
            "email": email
        })
        ecrire_contacts(contacts)
    return redirect(url_for("index"))

@app.route("/supprimer/<int:contact_id>", methods=["POST"])
def supprimer_contact(contact_id):
    with VERROU_CSV:
        contacts = lire_contacts()
        contacts = [c for c in contacts if c["id"] != contact_id]
        ecrire_contacts(contacts)
    return redirect(url_for("index"))

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
