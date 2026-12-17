import pytest

from app import app, ecrire_contacts, lire_contacts

CONTACTS = [
    {"id": 1, "nom": "Haddad", "prenom": "Leïla", "telephone": "0555443322", "email": "leila.haddad@djezzy.dz"},
    {"id": 2, "nom": "Mansouri", "prenom": "Amel", "telephone": "0661987654", "email": "amel.mansouri@email.dz"},
]
NOUVEAU = {"nom": "Ziani", "prenom": "Yacine", "telephone": "0770 11 22 33", "email": "yacine.ziani@email.dz"}


@pytest.fixture
def client(tmp_path):
    app.config["TESTING"] = True
    app.config["CSV_FILE"] = str(tmp_path / "contacts.csv")
    ecrire_contacts(CONTACTS)
    with app.test_client() as client:
        yield client


def test_recherche_ignore_les_accents(client):
    res = client.get("/?q=leila")
    assert b'href="mailto:leila.haddad@djezzy.dz"' in res.data
    assert b"Mansouri" not in res.data


def test_ajout_refuse_email_invalide(client):
    res = client.post("/ajouter", data={**NOUVEAU, "email": "pas-un-email"})
    assert res.status_code == 400
    assert len(lire_contacts()) == 2


def test_ajout_refuse_email_en_double(client):
    res = client.post("/ajouter", data={**NOUVEAU, "email": "LEILA.HADDAD@djezzy.dz"})
    assert res.status_code == 409
    assert len(lire_contacts()) == 2


def test_modifier_contact(client):
    res = client.post("/modifier/2", data={**NOUVEAU, "email": "amel@nouveau.dz"}, follow_redirects=True)
    assert res.status_code == 200
    modifie = next(c for c in lire_contacts() if c["id"] == 2)
    assert modifie["email"] == "amel@nouveau.dz"


def test_annuler_suppression_restaure_le_contact(client):
    client.post("/supprimer/1")
    assert all(c["id"] != 1 for c in lire_contacts())
    res = client.post("/annuler", follow_redirects=True)
    assert res.status_code == 200
    assert any(c["email"] == "leila.haddad@djezzy.dz" for c in lire_contacts())


def test_export_csv_et_vcard(client):
    export = client.get("/export.csv")
    assert export.mimetype == "text/csv"
    assert "Mansouri" in export.get_data(as_text=True)
    carte = client.get("/contact/1.vcf")
    assert carte.status_code == 200
    assert "FN:Leïla Haddad" in carte.get_data(as_text=True)
    assert client.get("/contact/99.vcf").status_code == 404


def test_api_json(client):
    donnees = client.get("/api/contacts?q=amel").get_json()
    assert donnees["total"] == 1
    assert donnees["contacts"][0]["nom"] == "Mansouri"
