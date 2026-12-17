import csv
import io
import os
import re
import unicodedata
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from flask import (
    Flask, Response, flash, jsonify, redirect, render_template, request, session, url_for
)

app = Flask(__name__)
app.config["CSV_FILE"] = os.getenv("CONTACTS_FILE", "contacts.csv")
app.config["APP_VERSION"] = os.getenv("APP_VERSION", "local")
app.secret_key = os.getenv("SECRET_KEY") or os.urandom(32)
FIELDNAMES = ["id", "nom", "prenom", "telephone", "email"]
CHAMPS = FIELDNAMES[1:]
TRIS = {"nom", "prenom", "recent"}

VERROU_CSV = Lock()

MOTIF_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MOTIF_TELEPHONE = re.compile(r"^\+?[\d\s.\-()]{6,20}$")


@app.template_filter("teinte")
def teinte(texte):
    return sum(ord(lettre) * (rang + 7) for rang, lettre in enumerate(texte or "")) % 360


@app.template_filter("initiales")
def initiales(contact):
    return f"{contact['prenom'][:1]}{contact['nom'][:1]}".upper()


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


def lire_formulaire():
    return {champ: (request.form.get(champ) or "").strip() for champ in CHAMPS}


def valider(donnees, contacts, ignorer_id=None):
    erreurs = {}
    for champ in CHAMPS:
        if not donnees[champ]:
            erreurs[champ] = "Champ obligatoire"
    if donnees["email"] and not MOTIF_EMAIL.match(donnees["email"]):
        erreurs["email"] = "Adresse e-mail invalide"
    if donnees["telephone"] and not MOTIF_TELEPHONE.match(donnees["telephone"]):
        erreurs["telephone"] = "Numéro invalide (6 à 20 chiffres)"
    if "email" not in erreurs and any(
        c["email"].casefold() == donnees["email"].casefold() and c["id"] != ignorer_id
        for c in contacts
    ):
        erreurs["email"] = "Cette adresse existe déjà dans l'annuaire"
    return erreurs


def normaliser(texte):
    decompose = unicodedata.normalize("NFD", texte)
    return "".join(c for c in decompose if not unicodedata.combining(c)).casefold()


def correspond(contact, recherche):
    return normaliser(recherche) in normaliser(" ".join(contact[champ] for champ in CHAMPS))


def trier(contacts, tri):
    if tri == "recent":
        return sorted(contacts, key=lambda c: c["id"], reverse=True)
    secondaire = "prenom" if tri == "nom" else "nom"
    return sorted(contacts, key=lambda c: (c[tri].casefold(), c[secondaire].casefold()))


def statistiques(contacts):
    domaines = {c["email"].rsplit("@", 1)[-1].casefold() for c in contacts if "@" in c["email"]}
    initiales = {c["nom"][:1].upper() for c in contacts if c["nom"]}
    return {"total": len(contacts), "domaines": len(domaines), "initiales": len(initiales)}


def page(contacts_tous, recherche="", tri="nom", erreurs=None, saisie=None, edition=None, statut=200):
    contacts = [c for c in contacts_tous if correspond(c, recherche)] if recherche else contacts_tous
    lettres = sorted({c["nom"][:1].upper() for c in contacts_tous if c["nom"]})
    return render_template(
        "index.html",
        contacts=trier(contacts, tri),
        query=recherche,
        tri=tri,
        stats=statistiques(contacts_tous),
        lettres=lettres,
        erreurs=erreurs or {},
        saisie=saisie or {},
        edition=edition,
        marque=session.pop("marque", None) or {},
        annulable=session.get("supprime"),
        version=app.config["APP_VERSION"],
    ), statut


@app.route("/")
def index():
    recherche = request.args.get("q", "").strip()
    tri = request.args.get("tri", "nom")
    if tri not in TRIS:
        tri = "nom"
    with VERROU_CSV:
        contacts = lire_contacts()
    return page(contacts, recherche, tri)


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
    donnees = lire_formulaire()
    with VERROU_CSV:
        contacts = lire_contacts()
        erreurs = valider(donnees, contacts)
        if not erreurs:
            nouveau_id = max([c["id"] for c in contacts], default=0) + 1
            contacts.append({"id": nouveau_id, **donnees})
            ecrire_contacts(contacts)
    if erreurs:
        doublon = erreurs.get("email") == "Cette adresse existe déjà dans l'annuaire"
        return page(contacts, erreurs=erreurs, saisie=donnees, statut=409 if doublon else 400)
    session["marque"] = {"id": nouveau_id, "mot": "nouveau"}
    flash(f"{donnees['prenom']} {donnees['nom']} a rejoint l'annuaire.", "succes")
    return redirect(url_for("index"))


@app.route("/modifier/<int:contact_id>", methods=["POST"])
def modifier_contact(contact_id):
    donnees = lire_formulaire()
    with VERROU_CSV:
        contacts = lire_contacts()
        cible = next((c for c in contacts if c["id"] == contact_id), None)
        if cible is None:
            flash("Ce contact n'existe plus.", "erreur")
            return redirect(url_for("index"))
        erreurs = valider(donnees, contacts, ignorer_id=contact_id)
        if not erreurs:
            cible.update(donnees)
            ecrire_contacts(contacts)
    if erreurs:
        return page(contacts, erreurs=erreurs, saisie=donnees, edition=contact_id, statut=400)
    session["marque"] = {"id": contact_id, "mot": "modifié"}
    flash(f"Fiche de {donnees['prenom']} {donnees['nom']} mise à jour.", "succes")
    return redirect(url_for("index"))


@app.route("/supprimer/<int:contact_id>", methods=["POST"])
def supprimer_contact(contact_id):
    with VERROU_CSV:
        contacts = lire_contacts()
        supprime = next((c for c in contacts if c["id"] == contact_id), None)
        contacts = [c for c in contacts if c["id"] != contact_id]
        ecrire_contacts(contacts)
    if supprime:
        session["supprime"] = supprime
        flash("Fiche retirée de l'annuaire.", "annulable")
    return redirect(url_for("index"))


@app.post("/annuler")
def annuler_suppression():
    supprime = session.pop("supprime", None)
    if not supprime:
        flash("Rien à restaurer.", "erreur")
        return redirect(url_for("index"))
    with VERROU_CSV:
        contacts = lire_contacts()
        if any(c["id"] == supprime["id"] for c in contacts):
            supprime["id"] = max(c["id"] for c in contacts) + 1
        contacts.append({champ: supprime[champ] for champ in FIELDNAMES})
        contacts.sort(key=lambda c: c["id"])
        ecrire_contacts(contacts)
    session["marque"] = {"id": supprime["id"], "mot": "restauré"}
    flash(f"{supprime['prenom']} {supprime['nom']} est de retour.", "succes")
    return redirect(url_for("index"))


@app.get("/export.csv")
def exporter_csv():
    with VERROU_CSV:
        contacts = lire_contacts()
    sortie = io.StringIO()
    writer = csv.DictWriter(sortie, fieldnames=FIELDNAMES)
    writer.writeheader()
    writer.writerows(contacts)
    return Response(
        "﻿" + sortie.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=annuaire.csv"},
    )


@app.get("/contact/<int:contact_id>.vcf")
def vcard(contact_id):
    with VERROU_CSV:
        contact = next((c for c in lire_contacts() if c["id"] == contact_id), None)
    if contact is None:
        return "Contact introuvable", 404
    carte = "\r\n".join([
        "BEGIN:VCARD",
        "VERSION:3.0",
        f"N:{contact['nom']};{contact['prenom']};;;",
        f"FN:{contact['prenom']} {contact['nom']}",
        f"TEL;TYPE=CELL:{contact['telephone']}",
        f"EMAIL;TYPE=INTERNET:{contact['email']}",
        "END:VCARD",
        "",
    ])
    nom_fichier = re.sub(r"[^\w-]", "_", f"{contact['prenom']}-{contact['nom']}")
    return Response(
        carte,
        mimetype="text/vcard",
        headers={"Content-Disposition": f"attachment; filename={nom_fichier}.vcf"},
    )


@app.get("/api/contacts")
def api_contacts():
    recherche = request.args.get("q", "").strip()
    with VERROU_CSV:
        contacts = lire_contacts()
    if recherche:
        contacts = [c for c in contacts if correspond(c, recherche)]
    return jsonify(contacts=contacts, total=len(contacts))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
