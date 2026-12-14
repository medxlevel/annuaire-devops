from app import app, ecrire_contacts


def test_page_accueil_lit_csv(tmp_path):
    test_csv = tmp_path / "test_contacts.csv"
    app.config["TESTING"] = True
    app.config["CSV_FILE"] = str(test_csv)

    ecrire_contacts([
        {"id": 1, "nom": "Benali", "prenom": "Karim", "telephone": "0550123456", "email": "karim.benali@email.dz"},
        {"id": 2, "nom": "Mansouri", "prenom": "Amel", "telephone": "0661987654", "email": "amel.mansouri@email.dz"}
    ])

    with app.test_client() as client:
        res = client.get("/")
        assert res.status_code == 200
        assert b"Benali" in res.data
        assert b"Mansouri" in res.data


def test_ajouter_contact_persiste_dans_csv(tmp_path):
    test_csv = tmp_path / "test_contacts.csv"
    app.config["TESTING"] = True
    app.config["CSV_FILE"] = str(test_csv)

    ecrire_contacts([
        {"id": 1, "nom": "Benali", "prenom": "Karim", "telephone": "0550123456", "email": "karim.benali@email.dz"},
        {"id": 2, "nom": "Mansouri", "prenom": "Amel", "telephone": "0661987654", "email": "amel.mansouri@email.dz"}
    ])

    with app.test_client() as client:
        res = client.post("/ajouter", data={
            "nom": "Ziani",
            "prenom": "Yacine",
            "telephone": "0770112233",
            "email": "yacine.ziani@email.dz"
        }, follow_redirects=True)
        assert res.status_code == 200
        assert b"Ziani" in res.data

        with open(app.config["CSV_FILE"], "r", encoding="utf-8") as f:
            contenu = f.read()
            assert "Ziani,Yacine,0770112233,yacine.ziani@email.dz" in contenu


def test_ajouter_contact_incomplet(tmp_path):
    test_csv = tmp_path / "test_contacts.csv"
    app.config["TESTING"] = True
    app.config["CSV_FILE"] = str(test_csv)

    ecrire_contacts([
        {"id": 1, "nom": "Benali", "prenom": "Karim", "telephone": "0550123456", "email": "karim.benali@email.dz"},
        {"id": 2, "nom": "Mansouri", "prenom": "Amel", "telephone": "0661987654", "email": "amel.mansouri@email.dz"}
    ])

    with app.test_client() as client:
        res = client.post("/ajouter", data={"nom": "Incomplet"})
        assert res.status_code == 400


def test_supprimer_contact_met_a_jour_csv(tmp_path):
    test_csv = tmp_path / "test_contacts.csv"
    app.config["TESTING"] = True
    app.config["CSV_FILE"] = str(test_csv)

    ecrire_contacts([
        {"id": 1, "nom": "Benali", "prenom": "Karim", "telephone": "0550123456", "email": "karim.benali@email.dz"},
        {"id": 2, "nom": "Mansouri", "prenom": "Amel", "telephone": "0661987654", "email": "amel.mansouri@email.dz"}
    ])

    with app.test_client() as client:
        res = client.post("/supprimer/1", follow_redirects=True)
        assert res.status_code == 200
        assert b"Benali" not in res.data
