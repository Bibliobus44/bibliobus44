const APPSCRIPT_URL = "https://script.google.com/macros/s/AKfycbxdDzSyHCc-sSPJu4U7Tlv117GWrT5nwiLGQBF59VzRO7564DP_Co2d-grGu6ngMIWG/exec";

function convertirUrlImageDrive(url) {
  if (!url) return "";

  return url.replace(
    /https:\/\/drive\.google\.com\/uc\?export=view&id=([^&"'\s]+)/g,
    "https://drive.google.com/thumbnail?id=$1&sz=w1200"
  );
}

let articles = [];


function parseCSV(csv) {
  csv = csv.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = csv.split("\n").slice(1).filter(l => l.trim() !== "");
  return lines;
}

function parseCSVLine(line) {
  const cols = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') inQuotes = !inQuotes;
    else if (char === "\t" && !inQuotes) {
      cols.push(current.trim());
      current = "";
    } else current += char;
  }
  cols.push(current.trim());
  return cols;
}

function ouvrirArticle(index) {
  const article = articles[index];
  if (!article) return;
  naviguerVers(lienArticle(article));
}

function afficherArticle(index) {
  const article = articles[index];
  if (!article) return;

  document.title = article.titre + " — Bibliobus44";
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.getElementById('article-titre').textContent = article.titre;
  document.getElementById('article-date').textContent = article.date;
  document.getElementById('article-categorie-view').textContent = article.categorie;
  document.getElementById('article-texte').innerHTML = convertirUrlImageDrive(article.contenu);
  document.getElementById('page-article').classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  activerLiensAuto();
  
  setTimeout(() => {
    const imgs = document.querySelectorAll('.article-contenu img');
    imgs.forEach((img, index) => {
      img.style.cursor = 'zoom-in';
      img.addEventListener('click', () => ouvrirLightbox(img, index));
    });
  }, 100);
}

function fermerArticle() {
  document.getElementById('page-article').classList.remove('active');
  showTab('articles');
}


function normalizeCategory(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}


function afficherArticlesParCategorie(categorie, gridId) {
  let ordre = "recent";

  if(categorie==="news"){

    ordre =
    document.getElementById("sort-news").value;

  }

  else if(categorie==="tan'ecdotes"){

    ordre =
    document.getElementById("sort-tanecdotes").value;

  }

  else if(categorie==="archives"){

    ordre =
    document.getElementById("sort-archives").value;

  }

  else if(categorie==="extras"){

    ordre =
    document.getElementById("sort-extras").value;

  }

  let filtres = articles.filter(a => normalizeCategory(a.categorie) === normalizeCategory(categorie));

  filtres = 
  trierArticles(
    filtres,
    ordre
  );

  const grid = document.getElementById(gridId);
  if (!grid) return;

  if (filtres.length === 0) {
    grid.innerHTML = `
      <div class="placeholder">
        <h3>Aucun article dans cette catégorie</h3>
        <p>Les contenus seront publiés prochainement.</p>
      </div>`;
    return;
  }

  grid.innerHTML = filtres.map(article => {
    const index = articles.indexOf(article);
    return `
      <div class="article-card" onclick="ouvrirArticle(${index})">
        ${article.image ? `<img src="${article.image}" alt="${article.titre}" />` : ""}
        <span class="article-badge">${article.categorie}</span>
        <h3>${article.titre}</h3>
        <div class="article-footer">
          <span>${article.date}</span>
          <span class="article-lire">Lire →</span>
        </div>
      </div>`;
  }).join("");
}

function afficherDerniersArticles(gridId) {
  const grid = document.getElementById(gridId);
  if (!grid) return;

  const recents = [...articles]
  .sort((a, b) => b.dateTri - a.dateTri)
  .slice(0, 8);
  
  if (recents.length === 0) {
    grid.innerHTML = `
      <div class="placeholder">
        <h3>Aucun article pour le moment</h3>
        <p>Les contenus seront publiés prochainement.</p>
      </div>`;
    return;
  }

  grid.innerHTML = recents.map((article, i) => {
    const index = articles.indexOf(article);
    return `
      <div class="article-card ${i < 2 ? "article-card-top" : ""}" onclick="ouvrirArticle(${index})">
        ${article.image ? `<img src="${article.image}" alt="${article.titre}" />` : ""}
        <span class="article-badge">${article.categorie}</span>
        <h3>${article.titre}</h3>
        <div class="article-footer">
          <span>${article.date}</span>
          <span class="article-lire">Lire →</span>
        </div>
      </div>`;
  }).join("");
}


function formaterDate(dateString) {
  if (!dateString) return "";

  const d = new Date(dateString);

  if (isNaN(d.getTime())) return dateString;

  const jour = String(d.getDate()).padStart(2, "0");
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const annee = d.getFullYear();

  const heures = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");

  return `${jour}/${mois}/${annee} à ${heures}:${minutes}`;
}


async function chargerArticles() {
  try {
    const res = await fetch(APPSCRIPT_URL + "?action=list");
    if (!res.ok) throw new Error("Erreur API Apps Script");

    const articlesData = await res.json();

    articles = articlesData.map(a => ({
     id: a.id,
     slug: slugifier(a.title || ""),
     titre: a.title || "",
     date: formaterDate(a.date),
     dateTri: new Date(a.date).getTime(),
     categorie: a.categorie || "",
     image: convertirUrlImageDrive(a.img || ""),
     contenu: convertirUrlImageDrive(a.content || "")
    }));

    afficherDerniersArticles("articles-grid");
    afficherArticlesParCategorie("tan'ecdotes", "tanecdotes-grid");
    afficherArticlesParCategorie("extras", "extras-grid");
    afficherArticlesParCategorie("archives", "archives-grid");
    afficherArticlesParCategorie("news", "news-grid");

    router();
    
  } catch (e) {
    console.error("Erreur chargement articles :", e);
    document.getElementById("articles-grid").innerHTML = `
      <div class="placeholder">
        <h3>Impossible de charger les articles</h3>
        <p>Erreur de connexion au serveur.</p>
      </div>`;
  }
}


function activerLiensAuto() {
  const zone = document.querySelector(".article-contenu");
  if (!zone) return;

  const urlRegex = /((https?:\/\/|www\.)[^\s]+)/gi;

  function remplacer(node) {
    if (node.nodeType === 3) {
      const texte = node.nodeValue;
      if (texte.match(urlRegex)) {
        const span = document.createElement("span");
        span.innerHTML = texte.replace(urlRegex, function(url) {
          let lien = url;
          if (!url.startsWith("http")) lien = "https://" + url;
          return '<a href="' + lien + '" target="_blank">' + url + '</a>';
        });
        node.replaceWith(span);
      }
    } else if (node.nodeType === 1 && node.tagName !== "A" && node.tagName !== "IMG") {
      node.childNodes.forEach(remplacer);
    }
  }

  remplacer(zone);
}


chargerArticles();


let lightboxImages = [];
let lightboxIndex = 0;

function ouvrirLightbox(img, index) {
  lightboxImages = Array.from(document.querySelectorAll('.article-contenu img'));
  lightboxIndex = index;
  document.getElementById('lightbox-img').src = img.src;
  document.getElementById('lightbox').style.display = 'flex';
}

function fermerLightbox() {
  document.getElementById('lightbox').style.display = 'none';
}

function lightboxNav(direction) {
  lightboxIndex += direction;
  if (lightboxIndex < 0) lightboxIndex = lightboxImages.length - 1;
  if (lightboxIndex >= lightboxImages.length) lightboxIndex = 0;
  document.getElementById('lightbox-img').src = lightboxImages[lightboxIndex].src;
}


const lightbox = document.getElementById('lightbox');

if (lightbox) {
  lightbox.addEventListener('click', function(e) {
    if (e.target === this) fermerLightbox();
  });
}

document.addEventListener("keydown", (e) => {

  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {

    e.preventDefault();

    document
      .querySelectorAll(".tab-panel")
      .forEach(p => p.classList.remove("active"));

    document
      .getElementById("page-admin")
      .classList.add("active");

    window.scrollTo(0,0);

  }

});

const menuBtn =
    document.getElementById("mobile-menu-btn");

const navLinks =
    document.querySelector(".nav-links");

menuBtn.addEventListener("click",()=>{

    navLinks.classList.toggle("active");
  
menuBtn.textContent =
    navLinks.classList.contains("active")
        ? "✕"
        : "☰";

});

document.querySelectorAll(".nav-links button").forEach(btn => {

    btn.addEventListener("click", () => {

        navLinks.classList.remove("active");

        menuBtn.textContent = "☰";

    });

});

document.addEventListener("click",function(e){

    const preview =
        e.target.closest(
            ".youtube-preview"
        );

    if(!preview) return;

    const id =
        preview.dataset.video;

    document
        .getElementById(
            "video-container"
        ).innerHTML = `
<iframe
src="https://www.youtube.com/embed/${id}?autoplay=1"
allowfullscreen>
</iframe>
`;

    document
        .getElementById(
            "video-lightbox"
        )
        .classList
        .remove("hidden");

});

document.addEventListener("click",(e)=>{

    if(e.target.id==="close-video"){

        document
        .getElementById("video-lightbox")
        .classList
        .add("hidden");

        document
        .getElementById("video-container")
        .innerHTML="";

    }

});

function rechercherArticles(){

    const recherche =
        document.getElementById(
            "article-search"
        ).value.toLowerCase();

    if(recherche===""){

        afficherDerniersArticles(
            "articles-grid"
        );

        return;

    }

    const resultats =
        articles.filter(article => {

        return (

            article.titre
                .toLowerCase()
                .includes(recherche)

            ||

            article.contenu
                .toLowerCase()
                .includes(recherche)

            ||

            article.categorie
                .toLowerCase()
                .includes(recherche)

        );

    });

    afficherResultatsRecherche(
        resultats
    );

}

function afficherResultatsRecherche(resultats){

    const grid =
        document.getElementById(
            "articles-grid"
        );

    if(resultats.length===0){

        grid.innerHTML = `
        <div class="placeholder">

        <h3>
        Aucun article trouvé
        </h3>

        </div>
        `;

        return;

    }

    grid.innerHTML =
        resultats.map(article => {

        const index =
            articles.indexOf(article);

        return `

        <div
        class="article-card"
        onclick="ouvrirArticle(${index})">

        ${article.image ?
        `<img src="${article.image}">`
        : ""}

        <span class="article-badge">
        ${article.categorie}
        </span>

        <h3>
        ${article.titre}
        </h3>

        <div class="article-footer">

        <span>
        ${article.date}
        </span>

        <span class="article-lire">
        Lire →
        </span>

        </div>

        </div>

        `;

    }).join("");

}

document.addEventListener(
    "input",
    function(e){

    if(
        e.target.id==="article-search"
    ){

        rechercherArticles();

    }

});


const searchBtn = document.getElementById("search-btn");
const searchOverlay = document.getElementById("search-overlay");
const closeSearch = document.getElementById("close-search");
const searchInput = document.getElementById("article-search");
const searchResults = document.getElementById("search-results");

if (searchBtn && searchOverlay) {

    searchBtn.addEventListener("click", () => {

        searchOverlay.classList.add("active");

        setTimeout(() => {
            if (searchInput) {
                searchInput.focus();
            }
        }, 100);

    });

}

if (closeSearch && searchOverlay) {

    closeSearch.addEventListener("click", () => {
        searchOverlay.classList.remove("active");
    });

}

if (searchOverlay) {

    searchOverlay.addEventListener("click", (e) => {

        if (e.target === searchOverlay) {
            searchOverlay.classList.remove("active");
        }

    });

}

document.addEventListener("keydown", (e) => {

    if (e.key === "Escape" && searchOverlay) {
        searchOverlay.classList.remove("active");
    }

});

function trierArticles(liste, ordre){

    const copie = [...liste];

    copie.sort((a, b) => {

        const dateA = a.dateTri || 0;
        const dateB = b.dateTri || 0;

        if (ordre === "old") {
            return dateA - dateB;
        }

        return dateB - dateA;

    });

    return copie;
}

document.querySelectorAll(
"select[id^='sort-']"
).forEach(select=>{

    select.addEventListener(
        "change",
        ()=>{

            afficherDerniersArticles(
                "articles-grid"
            );

            afficherArticlesParCategorie(
                "news",
                "news-grid"
            );

            afficherArticlesParCategorie(
                "tan'ecdotes",
                "tanecdotes-grid"
            );

            afficherArticlesParCategorie(
                "archives",
                "archives-grid"
            );

            afficherArticlesParCategorie(
                "extras",
                "extras-grid"
            );

        }
    );

});

function slugifier(texte) {
  return String(texte)
    .normalize("NFD").replace(/[̀-ͯ]/g, "") // retire les accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function lienArticle(article) {
  const ident = (article.id !== undefined && article.id !== null && article.id !== "")
    ? article.id + "-" + article.slug
    : article.slug;
  return "#article/" + ident;
}

function trouverArticleDepuisUrl(ident) {
  const tiret = ident.indexOf("-");
  const id = tiret === -1 ? ident : ident.slice(0, tiret);
  const slug = tiret === -1 ? "" : ident.slice(tiret + 1);

  let index = articles.findIndex(a => String(a.id) === id && a.slug === slug); // id + titre
  if (index === -1 && slug) index = articles.findIndex(a => a.slug === slug);  // titre seul
  if (index === -1) index = articles.findIndex(a => a.slug === ident);         // lien sans id
  if (index === -1) index = articles.findIndex(a => String(a.id) === id);      // id seul
  return index;
}


function naviguerVers(hash) {
  if (location.hash !== hash) {
    history.pushState(null, "", hash || location.pathname + location.search);
  }
  router();
}


function showTab(tabId) {
  naviguerVers(tabId === "articles" ? "" : "#" + tabId.replace(/ /g, "-"));
}


function afficherOnglet(tabId) {
  document.title = "Bibliobus44 — Transports en commun en Loire-Atlantique";
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('page-article').classList.remove('active');
  document.getElementById('panel-' + tabId).classList.add('active');
  const bouton = document.querySelector('[data-tab="' + tabId + '"]');
  if (bouton) bouton.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (tabId === 'articles' && articles.length > 0) {
    afficherDerniersArticles("articles-grid");
  }
}


function router() {
  let hash = location.hash.slice(1);
  try { hash = decodeURIComponent(hash); } catch (e) {}

  if (hash.startsWith("article/")) {
    const ident = hash.slice("article/".length);

    // Articles pas encore chargés : on affiche la page article en attente
    if (articles.length === 0) {
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      document.getElementById('article-titre').textContent = "Chargement de l'article...";
      document.getElementById('article-date').textContent = "";
      document.getElementById('article-categorie-view').textContent = "";
      document.getElementById('article-texte').innerHTML = "";
      document.getElementById('page-article').classList.add('active');
      return; // router() sera rappelé à la fin de chargerArticles()
    }

    const index = trouverArticleDepuisUrl(ident);
    if (index !== -1) {
      afficherArticle(index);
    } else {
      afficherOnglet("articles"); // article introuvable → accueil
    }
    return;
  }

  const tabId = hash.replace(/-/g, " ");
  if (tabId && document.getElementById("panel-" + tabId)) {
    afficherOnglet(tabId);
  } else {
    afficherOnglet("articles");
  }
}


window.addEventListener("popstate", router);


router();


async function partagerArticle() {
  const url = location.href;
  const titre = document.getElementById("article-titre").textContent;
  const bouton = document.getElementById("article-partager");

  if (navigator.share) {
    try {
      await navigator.share({ title: titre, url: url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    const texteInitial = bouton.textContent;
    bouton.textContent = "✓ Lien copié !";
    setTimeout(() => { bouton.textContent = texteInitial; }, 2000);
  } catch (e) {
    window.prompt("Copiez ce lien :", url);
  }
}


const CONTACT_EMAIL = "adminbilbliobus44@gmail.com";

const contactForm = document.getElementById("contact-form");

if (contactForm) {

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const statut = document.getElementById("contact-statut");
    const bouton = document.getElementById("contact-envoyer");

    
    if (document.getElementById("contact-honey").value !== "") {
      statut.textContent = "Merci, votre message a bien été envoyé !";
      statut.className = "contact-statut ok";
      contactForm.reset();
      return;
    }

    if (!contactForm.checkValidity()) {
      contactForm.reportValidity();
      return;
    }

    const nom = document.getElementById("contact-nom").value.trim();
    const email = document.getElementById("contact-email").value.trim();
    const sujet = document.getElementById("contact-sujet").value.trim();
    const message = document.getElementById("contact-message").value.trim();

    bouton.disabled = true;
    statut.textContent = "Envoi en cours...";
    statut.className = "contact-statut";

    
    const controleur = new AbortController();
    const minuteur = setTimeout(() => controleur.abort(), 15000);


    try {
      const res = await fetch(APPSCRIPT_URL, {
        signal: controleur.signal,
        method: "POST",
        body: new URLSearchParams({
          action: "contact",
          nom: nom,
          email: email,
          sujet: sujet,
          message: message
        })
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.message || data.error || "Erreur d'envoi");
      }

      statut.textContent = "Merci, votre message a bien été envoyé ! Nous vous répondrons rapidement.";
      statut.className = "contact-statut ok";
      contactForm.reset();

    } catch (err) {
      console.error("Erreur formulaire de contact :", err);
     
      if (err.name === "AbortError") {
        statut.textContent = "Le serveur met trop de temps à confirmer. Votre message est probablement bien parti, mais sans certitude : en cas de doute, écrivez directement à " + CONTACT_EMAIL + ".";
      } else {
        statut.textContent = "Désolé, le message n'a pas pu être envoyé. Réessayez plus tard ou écrivez directement à " + CONTACT_EMAIL + "."
          + " (Détail : " + err.message + ")";
      }
    
      statut.className = "contact-statut erreur";
    } finally {
      clearTimeout(minuteur); // >>> AJOUT
      bouton.disabled = false;
    }
  });

}
