import csv
import os
from flask import Flask, request, render_template_string, redirect, url_for

app = Flask(__name__)
app.config["CSV_FILE"] = "contacts.csv"
FIELDNAMES = ["id", "nom", "prenom", "telephone", "email"]

HTML_TEMPLATE = """
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Annuaire de Contacts (CSV)</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; }
        h1 { color: #2c3e50; }
        form { background: #f4f6f7; padding: 15px; border-radius: 5px; margin-bottom: 20px; display: flex; gap: 10px; flex-wrap: wrap; }
        input { padding: 8px; border: 1px solid #ccc; border-radius: 4px; flex: 1; }
        button { padding: 8px 15px; background: #2980b9; color: white; border: none; border-radius: 4px; cursor: pointer; }
        button.delete { background: #c0392b; padding: 5px 10px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 10px; border-bottom: 1px solid #ddd; text-align: left; }
        th { background-color: #2c3e50; color: white; }
    </style>
</head>
<body>
    <h1>📒 Annuaire de Contacts</h1>

    <form action="/ajouter" method="POST">
        <input type="text" name="nom" placeholder="Nom" required>
        <input type="text" name="prenom" placeholder="Prénom" required>
        <input type="tel" name="telephone" placeholder="Téléphone" required>
        <input type="email" name="email" placeholder="Email" required>
        <button type="submit">Ajouter</button>
    </form>

    <table>
        <thead>
            <tr>
                <th>Nom</th>
                <th>Prénom</th>
                <th>Téléphone</th>
                <th>Email</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            {% for contact in contacts %}
            <tr>
                <td>{{ contact.nom }}</td>
                <td>{{ contact.prenom }}</td>
                <td>{{ contact.telephone }}</td>
                <td>{{ contact.email }}</td>
                <td>
                    <form action="/supprimer/{{ contact.id }}" method="POST" style="margin:0; padding:0; background:none;">
                        <button type="submit" class="delete">Supprimer</button>
                    </form>
                </td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
</body>
</html>
"""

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
    fichier = app.config["CSV_FILE"]
    with open(fichier, mode="w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(contacts)

@app.route("/")
def index():
    contacts = lire_contacts()
    return render_template_string(HTML_TEMPLATE, contacts=contacts)

@app.route("/ajouter", methods=["POST"])
def ajouter_contact():
    nom = request.form.get("nom")
    prenom = request.form.get("prenom")
    telephone = request.form.get("telephone")
    email = request.form.get("email")

    if not nom or not prenom or not telephone or not email:
        return "Tous les champs sont obligatoires", 400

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
    contacts = lire_contacts()
    contacts = [c for c in contacts if c["id"] != contact_id]
    ecrire_contacts(contacts)
    return redirect(url_for("index"))

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
