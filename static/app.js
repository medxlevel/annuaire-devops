/* Annuaire.exe — interactions, pixel art et sons 8 bits.
   Sans JavaScript, la page reste entièrement utilisable (formulaires classiques). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const racine = document.documentElement;
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactile = matchMedia("(hover: none)").matches;
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

  const normaliser = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const teinte = (t) => [...t].reduce((s, c, i) => s + c.codePointAt(0) * (i + 7), 0) % 360;

  /* =================== Sons 8 bits (désactivés par défaut) =================== */
  let audio;
  const sonActif = () => racine.dataset.son === "on";
  function contexte() { audio ??= new (window.AudioContext || window.webkitAudioContext)(); return audio; }
  function notes(freqs, { duree = .08, type = "square", volume = .045, ecart } = {}) {
    if (!sonActif()) return;
    const ctx = contexte(), t0 = ctx.currentTime;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * (ecart ?? duree);
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + duree);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + duree + .02);
    });
  }
  function bruit(duree = .3, volume = .06, coupure = 1800) {
    if (!sonActif()) return;
    const ctx = contexte(), n = ctx.sampleRate * duree, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "lowpass"; f.frequency.value = coupure; g.gain.value = volume;
    s.buffer = buf; s.connect(f).connect(g).connect(ctx.destination); s.start();
  }
  const sons = {
    clic: () => notes([660], { duree: .04 }),
    piece: () => notes([988, 1319], { duree: .09 }),
    ajout: () => notes([523, 659, 784, 1047], { duree: .09 }),
    boum: () => { bruit(.45, .09, 900); notes([220, 160, 110], { duree: .1, type: "sawtooth", volume: .035 }); },
    erreur: () => notes([220, 165], { duree: .14, type: "triangle", volume: .08 }),
    craie: () => bruit(.6, .03, 3500),
    theme: () => notes(racine.dataset.theme === "sombre" ? [784, 523, 392] : [392, 523, 784], { duree: .09, type: "triangle", volume: .07 }),
    texte: () => notes([1200 + Math.random() * 300], { duree: .02, volume: .015 }),
  };
  $("#bascule-son")?.addEventListener("click", () => {
    racine.dataset.son = sonActif() ? "off" : "on";
    localStorage.setItem("son", racine.dataset.son);
    sons.ajout();
  });
  if (sonActif()) addEventListener("pointerdown", () => contexte().resume(), { once: true });

  /* =================== Avatars : un petit personnage pixel par contact =================== */
  function hasard(graine) {
    let h = 1779033703 ^ graine.length;
    for (const c of graine) { h = Math.imul(h ^ c.codePointAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }
  const PEAUX = ["#ffdcb1", "#f3c58f", "#dfa56f", "#bd7d4a", "#8d5a34", "#6a3f22"];
  const CHEVEUX = ["#2b1d14", "#5a3825", "#a0522d", "#e6c35c", "#d94f3d", "#3d6fd8", "#7a3fb0", "#f2f0e6", "#1f8a70"];
  function dessinerAvatar(conteneur, graine, { clin = false } = {}) {
    if (!graine.trim()) { conteneur.querySelector("canvas")?.remove(); return; }
    let c = conteneur.querySelector("canvas");
    if (!c) { c = document.createElement("canvas"); c.width = c.height = 12; conteneur.append(c); }
    const ctx = c.getContext("2d"), r = hasard(normaliser(graine)), h = teinte(graine.split(" ").reverse().join(""));
    const choisir = (t) => t[Math.floor(r() * t.length)];
    const peau = choisir(PEAUX), cheveux = choisir(CHEVEUX), coupe = Math.floor(r() * 6);
    const lunettes = r() < .3, joues = r() < .5, bouche = Math.floor(r() * 3);
    const px = (x, y, couleur, w = 1, hh = 1) => { ctx.fillStyle = couleur; ctx.fillRect(x, y, w, hh); };
    ctx.clearRect(0, 0, 12, 12);
    px(0, 0, `hsl(${h} 70% 82%)`, 12, 12);
    px(0, 9, `hsl(${h} 60% 74%)`, 12, 3);
    // corps et cou
    px(2, 10, `hsl(${(h + 180) % 360} 60% 50%)`, 8, 2);
    px(5, 10, "#fff", 2, 1);
    px(5, 9, peau, 2, 1);
    // tête
    px(3, 2, peau, 6, 7);
    px(2, 5, peau); px(9, 5, peau);
    // coiffure
    if (coupe === 0) { px(3, 1, cheveux, 6, 2); px(2, 2, cheveux, 1, 3); px(9, 2, cheveux, 1, 3); }
    if (coupe === 1) { px(3, 2, cheveux, 6, 1); px(3, 1, cheveux); px(5, 1, cheveux); px(7, 1, cheveux); px(4, 0, cheveux); px(6, 0, cheveux); px(8, 1, cheveux); }
    if (coupe === 2) { px(3, 1, cheveux, 6, 2); px(2, 2, cheveux, 1, 7); px(9, 2, cheveux, 1, 7); px(3, 3, cheveux); }
    if (coupe === 3) { px(5, 0, cheveux, 2, 1); px(4, 1, cheveux, 4, 1); px(3, 2, cheveux, 6, 1); px(2, 3, cheveux); px(9, 3, cheveux); }
    if (coupe === 4) { const cas = `hsl(${(h + 120) % 360} 70% 50%)`; px(3, 0, cas, 6, 2); px(2, 1, cas); px(9, 1, cas); px(2, 2, cas, 9, 1); px(10, 2, cas); }
    if (coupe === 5) { px(3, 1, cheveux, 6, 1); px(2, 2, cheveux, 8, 1); px(3, 3, cheveux, 2, 1); px(8, 3, cheveux); }
    // yeux
    const oeil = "#1f1d2b";
    px(4, 5, oeil);
    clin ? px(7, 5, peau) : px(7, 5, oeil);
    if (clin) px(7, 5, "#6b4a3a");
    if (lunettes) { px(3, 5, "#1f1d2b"); px(5, 5, "#1f1d2b", 2, 1); px(8, 5, "#1f1d2b"); px(4, 4, "#1f1d2b"); px(7, 4, "#1f1d2b"); }
    if (joues) { px(3, 6, "#ff8f8f"); px(8, 6, "#ff8f8f"); }
    // bouche
    if (bouche === 0) { px(5, 7, oeil, 2, 1); }
    if (bouche === 1) { px(4, 6, oeil); px(7, 6, oeil); px(5, 7, oeil, 2, 1); }
    if (bouche === 2) { px(5, 7, oeil, 2, 1); px(5, 8, "#d94f3d", 2, 1); }
  }
  $$(".avatar[data-graine]").forEach((a) => { dessinerAvatar(a, a.dataset.graine); });
  // Un clic sur un avatar : il saute et fait un clin d'œil
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".avatar");
    if (!a || !a.querySelector("canvas")) return;
    const graine = a.dataset.graine || a.dataset.vivant || "";
    a.classList.remove("hop"); void a.offsetWidth; a.classList.add("hop");
    dessinerAvatar(a, graine, { clin: true });
    notes([880, 1175], { duree: .06 });
    setTimeout(() => dessinerAvatar(a, graine), 380);
  });

  /* =================== Le tableau : la craie écrit le titre =================== */
  const titre = $("[data-craie]");
  if (titre) {
    const texte = titre.textContent.trim();
    titre.setAttribute("aria-label", texte);
    let n = 0;
    const enveloppe = document.createElement("span");
    enveloppe.setAttribute("aria-hidden", "true");
    texte.split(" ").forEach((mot, i) => {
      const m = document.createElement("span");
      m.style.whiteSpace = "nowrap";
      [...mot].forEach((l) => {
        const s = document.createElement("span");
        s.className = "lettre" + (l === "&" ? " amp" : "");
        s.textContent = l; s.style.setProperty("--n", n++);
        m.append(s);
      });
      enveloppe.append(m, i < texte.split(" ").length - 1 ? " " : "");
    });
    titre.replaceChildren(enveloppe);
    const brosse = $(".brosse");
    brosse?.addEventListener("click", async () => {
      if (titre.classList.contains("efface")) return;
      brosse.classList.add("frotte"); sons.craie();
      titre.classList.add("efface");
      await attendre(950);
      brosse.classList.remove("frotte");
      titre.classList.remove("efface");
      // on réécrit : relancer les animations des lettres
      $$(".lettre", titre).forEach((l) => { l.style.animation = "none"; void l.offsetWidth; l.style.animation = ""; });
    });
  }
  const date = $("#date-craie");
  if (date) {
    const j = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    date.textContent = j.charAt(0).toUpperCase() + j.slice(1);
  }

  /* =================== Horloge à l'heure réelle =================== */
  const hA = $("#aiguille-h"), mA = $("#aiguille-m"), sA = $("#aiguille-s");
  if (hA) {
    const tic = () => {
      const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
      hA.style.setProperty("--r", h * 30 + "deg");
      mA.style.setProperty("--r", m * 6 + "deg");
      sA.style.transition = s === 0 ? "none" : "";
      sA.style.setProperty("--r", s * 6 + "deg");
    };
    tic(); setInterval(tic, 1000);
  }

  /* =================== Compteurs façon score d'arcade =================== */
  $$("[data-compteur]").forEach((el, rang) => {
    const cible = +el.dataset.compteur;
    if (calme || !cible) return;
    el.textContent = "0";
    let v = 0;
    setTimeout(() => {
      const id = setInterval(() => {
        v++; el.textContent = v;
        if (v >= cible) clearInterval(id);
      }, Math.max(40, 500 / cible));
    }, 1300 + rang * 150);
  });

  /* =================== Jour / nuit =================== */
  $("#bascule-theme")?.addEventListener("click", (e) => {
    const suivant = racine.dataset.theme === "sombre" ? "clair" : "sombre";
    const appliquer = () => { racine.dataset.theme = suivant; localStorage.setItem("theme", suivant); };
    sons.theme();
    if (!document.startViewTransition || calme) return appliquer();
    const x = e.clientX || innerWidth - 40, y = e.clientY || 30;
    const rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(appliquer).ready.then(() => {
      racine.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "steps(10, end)", pseudoElement: "::view-transition-new(root)" }
      );
    });
  });

  /* =================== Vue cartes / liste =================== */
  $$(".vue").forEach((b) => b.addEventListener("click", () => {
    if (racine.dataset.vue === b.dataset.vue) return;
    sons.clic();
    flip(() => { racine.dataset.vue = b.dataset.vue; localStorage.setItem("vue", b.dataset.vue); });
  }));
  $$(".tris a").forEach((a) => a.addEventListener("click", () => sons.clic()));

  /* =================== FLIP : les cartes glissent vers leur place =================== */
  const liste = $("#cartes");
  const cartes = liste ? $$(".carte", liste) : [];
  function flip(modifier) {
    if (calme || !cartes.length) return modifier();
    const avant = new Map(cartes.filter((c) => !c.classList.contains("masquee")).map((c) => [c, c.getBoundingClientRect()]));
    modifier();
    cartes.forEach((c) => {
      if (c.classList.contains("masquee")) return;
      const a = avant.get(c);
      if (!a) { c.classList.remove("surgit"); void c.offsetWidth; c.classList.add("surgit"); return; }
      const b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      c.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 450, easing: "cubic-bezier(.34,1.4,.5,1)" });
    });
  }

  /* =================== Recherche instantanée + filtre par lettre =================== */
  const champRecherche = $("#q"), compte = $("#compte"), vide = $("#vide"), videTexte = $("#vide-texte");
  let lettreActive = null;

  function surligner(el, terme) {
    if (!("origine" in el.dataset)) el.dataset.origine = el.textContent;
    const texte = el.dataset.origine;
    el.textContent = texte;
    if (!terme) return;
    let plat = ""; const index = [];
    const chars = [...texte];
    chars.forEach((c, i) => { const n = normaliser(c); plat += n; for (let k = 0; k < n.length; k++) index.push(i); });
    const pos = plat.indexOf(terme);
    if (pos < 0) return;
    const debut = index[pos], fin = index[pos + terme.length - 1] + 1;
    const mark = document.createElement("mark");
    mark.textContent = chars.slice(debut, fin).join("");
    el.replaceChildren(chars.slice(0, debut).join(""), mark, chars.slice(fin).join(""));
  }

  function filtrer() {
    const brut = champRecherche.value.trim(), terme = normaliser(brut);
    let visibles = 0;
    flip(() => cartes.forEach((c) => {
      const d = c.dataset;
      const ok = (!terme || normaliser(`${d.nom} ${d.prenom} ${d.telephone} ${d.email}`).includes(terme)) &&
                 (!lettreActive || d.nom.toUpperCase().startsWith(lettreActive));
      c.classList.toggle("masquee", !ok);
      if (ok) visibles++;
      $$("[data-champ]", c).forEach((el) => surligner(el, ok ? terme : ""));
    }));
    if (+compte.textContent !== visibles) {
      compte.textContent = visibles;
      compte.classList.remove("saute"); void compte.offsetWidth; compte.classList.add("saute");
    }
    vide.hidden = visibles > 0 || (!cartes.length && !terme);
    if (cartes.length || terme) {
      videTexte.textContent = terme || lettreActive ? `Aucun résultat pour « ${brut || lettreActive} ».` : "Aucun contact enregistré.";
    }
    const url = new URL(location.href);
    brut ? url.searchParams.set("q", brut) : url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }

  if (champRecherche && liste) {
    let attente;
    champRecherche.addEventListener("input", () => { sons.texte(); clearTimeout(attente); attente = setTimeout(filtrer, 90); });
    champRecherche.form.addEventListener("submit", (e) => { e.preventDefault(); filtrer(); });
    if (champRecherche.value.trim()) $$("[data-champ]", liste).forEach((el) => surligner(el, normaliser(champRecherche.value.trim())));
  }
  $$(".alphabet button").forEach((b) => b.addEventListener("click", () => {
    lettreActive = lettreActive === b.dataset.lettre ? null : b.dataset.lettre;
    $$(".alphabet button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.lettre === lettreActive)));
    notes([lettreActive ? 523 + (b.dataset.lettre.charCodeAt(0) - 65) * 20 : 330], { duree: .06 });
    if (liste) filtrer();
  }));

  /* =================== Cartes : légère inclinaison 3D au survol =================== */
  if (!calme && !tactile) cartes.forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", ((x - .5) * 10).toFixed(1) + "deg");
      c.style.setProperty("--rx", ((.5 - y) * 10).toFixed(1) + "deg");
    });
    c.addEventListener("pointerleave", () => { c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); });
  });

  /* =================== Explosion de pixels =================== */
  function exploser(x, y, largeur, hauteur, couleurs, nombre = 90, puissance = 1) {
    if (calme) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < nombre; i++) {
      const p = document.createElement("span");
      const px = x + Math.random() * largeur, py = y + Math.random() * hauteur;
      const angle = Math.atan2(py - (y + hauteur / 2), px - (x + largeur / 2)) + (Math.random() - .5);
      const force = (80 + Math.random() * 220) * puissance;
      const t = [4, 6, 8, 10][Math.floor(Math.random() * 4)];
      p.className = "eclat-pixel";
      p.style.cssText = `left:${px}px;top:${py}px;--t:${t}px;--c:${couleurs[i % couleurs.length]};` +
        `--dx:${Math.cos(angle) * force}px;--dy:${Math.sin(angle) * force + 140 * puissance}px;` +
        `--rz:${(Math.random() - .5) * 720}deg;--d:${600 + Math.random() * 500}ms`;
      frag.append(p);
      setTimeout(() => p.remove(), 1200);
    }
    document.body.append(frag);
  }

  /* =================== Copier : pièce + étincelles =================== */
  document.addEventListener("click", async (e) => {
    const b = e.target.closest(".copier");
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copier); } catch { sons.erreur(); return toast("Copie impossible dans ce navigateur.", "erreur"); }
    b.classList.add("copie");
    setTimeout(() => b.classList.remove("copie"), 1300);
    const r = b.getBoundingClientRect();
    exploser(r.left + r.width / 2 - 2, r.top + r.height / 2 - 2, 4, 4, ["#f5c242", "#fff3b0", "#3c9d5d"], 14, .35);
    sons.piece();
    toast(`« ${b.dataset.copier} » copié !`, "succes", 2200);
  });

  /* =================== Supprimer : confirmation puis la carte explose =================== */
  $$(".form-suppression").forEach((f) => {
    const b = $("button", f);
    let delai;
    f.addEventListener("submit", (e) => {
      if (!b.classList.contains("confirmer")) {
        e.preventDefault();
        b.classList.add("confirmer"); sons.erreur();
        delai = setTimeout(() => b.classList.remove("confirmer"), 3200);
        return;
      }
      clearTimeout(delai);
      if (calme) return;
      e.preventDefault();
      const carte = f.closest(".carte"), r = carte.getBoundingClientRect();
      const h = getComputedStyle(carte).getPropertyValue("--h");
      exploser(r.left, r.top, r.width, r.height, [`hsl(${h} 65% 55%)`, "#fffdf6", "#1f1d2b", "#f5c242", `hsl(${h} 70% 82%)`], 140);
      carte.classList.add("desintegree");
      sons.boum();
      setTimeout(() => f.submit(), 650);
    });
    b.addEventListener("blur", () => setTimeout(() => b.classList.remove("confirmer"), 150));
  });

  /* =================== Modale d'édition =================== */
  const modale = $("#modale-edition"), formEdition = $("#form-edition"), avatarEdition = $("#edition-avatar");
  const peindre = (el, prenom, nom) => {
    const graine = `${prenom} ${nom}`.trim();
    el.style.setProperty("--h", teinte(nom + prenom));
    el.dataset.vivant = graine;
    el.textContent = graine ? "" : "?";
    dessinerAvatar(el, graine);
  };
  const ouvrir = () => { modale.classList.remove("ferme"); modale.showModal(); sons.clic(); setTimeout(() => $("input", modale)?.focus(), 80); };
  function fermer() {
    if (calme) return modale.close();
    modale.classList.add("ferme");
    modale.addEventListener("animationend", () => { modale.close(); modale.classList.remove("ferme"); }, { once: true });
  }
  if (modale) {
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-modifier]");
      if (!b) return;
      const d = b.closest(".carte").dataset;
      formEdition.action = formEdition.dataset.action.replace(/0$/, d.id);
      for (const k of ["prenom", "nom", "telephone", "email"]) {
        const input = $(`#edit-${k}`);
        input.value = d[k];
        marquer(input, "");
      }
      peindre(avatarEdition, d.prenom, d.nom);
      ouvrir();
    });
    $$("[data-fermer]", modale).forEach((b) => b.addEventListener("click", fermer));
    modale.addEventListener("cancel", (e) => { e.preventDefault(); fermer(); });
    modale.addEventListener("click", (e) => { if (e.target === modale) fermer(); });
    formEdition.addEventListener("input", () => peindre(avatarEdition, $("#edit-prenom").value.trim(), $("#edit-nom").value.trim()));
    if (formEdition.hasAttribute("data-ouvrir")) { peindre(avatarEdition, $("#edit-prenom").value, $("#edit-nom").value); ouvrir(); }
  }

  /* =================== Aperçu vivant du nouveau joueur =================== */
  const formAjout = $("#form-ajout"), apercu = $(".apercu");
  if (formAjout) {
    const av = $("#apercu-avatar"), nomA = $("#apercu-nom"), detail = $("#apercu-detail");
    let avant = "";
    const maj = () => {
      const p = $("#prenom").value.trim(), n = $("#nom").value.trim(), e = $("#email").value.trim(), t = $("#telephone").value.trim();
      const vivant = !!(p || n || e || t);
      apercu.classList.toggle("vivant", vivant);
      apercu.style.setProperty("--h", teinte(n + p));
      peindre(av, p, n);
      nomA.textContent = vivant ? `${p} ${n}`.trim() || "Sans nom" : "Nouveau joueur";
      detail.textContent = vivant ? [e, t].filter(Boolean).join(" · ") || "Coordonnées à venir" : "Il apparaît pendant que vous écrivez";
      if (`${p} ${n}` !== avant) { avant = `${p} ${n}`; av.classList.remove("hop"); void av.offsetWidth; av.classList.add("hop"); }
    };
    formAjout.addEventListener("input", () => { sons.texte(); maj(); });
    maj();
  }

  /* =================== Validation douce côté client (le serveur valide aussi) =================== */
  const regles = {
    email: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Adresse e-mail invalide"],
    telephone: [/^\+?[\d\s.\-()]{6,20}$/, "Numéro invalide (6 à 20 chiffres)"],
  };
  function marquer(input, message) {
    const champ = input.closest(".champ");
    champ.querySelector(".erreur")?.remove();
    champ.classList.remove("en-erreur");
    input.removeAttribute("aria-invalid");
    if (!message) return;
    void champ.offsetWidth;
    champ.classList.add("en-erreur");
    input.setAttribute("aria-invalid", "true");
    const s = document.createElement("small");
    s.className = "erreur"; s.textContent = message;
    champ.append(s);
  }
  $$("form.entry").forEach((f) => {
    f.addEventListener("submit", (e) => {
      let premier = null;
      $$("input", f).forEach((i) => {
        const v = i.value.trim(), r = regles[i.name];
        const msg = !v ? "Champ obligatoire" : r && !r[0].test(v) ? r[1] : "";
        marquer(i, msg);
        if (msg && !premier) premier = i;
      });
      if (premier) { e.preventDefault(); sons.erreur(); premier.focus(); return; }
      const bouton = $(".principal", f);
      if (f === formAjout && !calme) {
        // l'avion en papier décolle du bouton avant l'envoi
        e.preventDefault();
        bouton.disabled = true;
        const r = bouton.getBoundingClientRect(), x = r.left + r.width / 2 - 27, y = r.top - 20;
        const avion = document.createElement("span");
        avion.className = "avion";
        avion.style.left = x + "px"; avion.style.top = y + "px";
        document.body.append(avion);
        avion.animate([
          { transform: "translate(0, 0) rotate(0deg) scale(-.6, .6)" },
          { transform: "translate(-60px, -70px) rotate(25deg) scale(-1, 1)", offset: .25 },
          { transform: `translate(${-x * .45}px, ${-y * .3}px) rotate(10deg) scale(-1.15, 1.15)`, offset: .6 },
          { transform: `translate(${-x - 140}px, ${-y - 160}px) rotate(35deg) scale(-.8, .8)` },
        ], { duration: 950, easing: "cubic-bezier(.5,0,.7,1)", fill: "forwards" });
        sons.ajout();
        setTimeout(() => f.submit(), 700);
        return;
      }
      bouton.disabled = true;
    });
    $$("input", f).forEach((i) => i.addEventListener("input", () => {
      if (i.closest(".champ").classList.contains("en-erreur")) marquer(i, "");
    }));
  });

  /* =================== Toasts : boîte de dialogue qui tape son texte =================== */
  const pile = $("#toasts");
  function taper(el) {
    const texte = el.textContent;
    if (calme || !texte) return;
    el.style.minHeight = el.offsetHeight + "px";
    el.textContent = "";
    let i = 0;
    setTimeout(function suite() {
      el.textContent = texte.slice(0, ++i);
      if (i % 3 === 0) sons.texte();
      if (i < texte.length) setTimeout(suite, 22);
    }, 380);
  }
  function programmer(t) {
    const duree = +t.dataset.duree || 4500;
    t.style.setProperty("--duree", duree + "ms");
    taper($(".toast-texte", t));
    const partir = () => { t.classList.add("part"); t.addEventListener("animationend", () => t.remove(), { once: true }); };
    const minuteur = $(".minuteur", t);
    minuteur ? minuteur.addEventListener("animationend", partir, { once: true }) : setTimeout(partir, duree);
  }
  function toast(message, categorie = "succes", duree = 3500) {
    const t = document.createElement("div");
    t.className = `toast ${categorie}`;
    t.dataset.duree = duree;
    const icone = categorie === "erreur" ? "x" : "check";
    t.innerHTML = `<span class="toast-icone"><svg class="ico" viewBox="0 0 24 24"><use href="#i-${icone}"/></svg></span><span class="toast-texte"></span><span class="minuteur"></span>`;
    $(".toast-texte", t).textContent = message;
    pile.append(t);
    while (pile.children.length > 3) pile.firstElementChild.remove();
    programmer(t);
  }
  $$(".toast", pile).forEach(programmer);
  if ($(".toast.erreur", pile)) sons.erreur();

  /* =================== La fiche ajoutée atterrit au centre, avec des confettis =================== */
  const fraiche = $(".carte.fraiche");
  if (fraiche) setTimeout(() => {
    let haut = 0;
    for (let el = fraiche; el; el = el.offsetParent) haut += el.offsetTop;
    scrollTo({ top: haut - (innerHeight - fraiche.offsetHeight) / 2, behavior: calme ? "auto" : "smooth" });
    setTimeout(() => {
      const r = fraiche.getBoundingClientRect();
      exploser(r.left + r.width / 2, r.top, 4, 4, ["#f5c242", "#e2483d", "#3d6fd8", "#3c9d5d", "#ff8fb1"], 50, .8);
      sons.piece();
    }, 1300);
  }, 250);

  /* =================== Raccourcis clavier =================== */
  document.addEventListener("keydown", (e) => {
    const saisie = e.target.closest("input, textarea, [contenteditable]");
    if (e.key === "Escape" && e.target === champRecherche && champRecherche.value) { champRecherche.value = ""; filtrer(); return; }
    if (saisie || e.metaKey || e.ctrlKey || e.altKey || modale?.open) return;
    if (e.key === "/") { e.preventDefault(); champRecherche?.focus(); champRecherche?.select(); }
    if (e.key.toLowerCase() === "n") {
      e.preventDefault();
      const cahier = $(".cahier");
      cahier.scrollIntoView({ behavior: calme ? "auto" : "smooth", block: "center" });
      cahier.classList.remove("attention"); void cahier.offsetWidth; cahier.classList.add("attention");
      sons.clic();
      setTimeout(() => $("#prenom").focus({ preventScroll: true }), 250);
    }
  });
})();
