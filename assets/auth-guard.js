// LinguaLink — compte gratuit obligatoire pour les leçons et les annales.
// Firebase Authentication (projet lingualink-d4ff1, plan Spark gratuit).
// La config ci-dessous est publique par conception pour une app web Firebase.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDbbH1-79s-5rLG_78b-LnSdfPYLCpw3Ck",
  authDomain: "lingualink-d4ff1.firebaseapp.com",
  projectId: "lingualink-d4ff1",
  storageBucket: "lingualink-d4ff1.firebasestorage.app",
  messagingSenderId: "119922711251",
  appId: "1:119922711251:web:a9af7d80831991c6e19226",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "fr";
export const googleProvider = new GoogleAuthProvider();

// Racine du site, déduite de l'emplacement de ce fichier (assets/).
// Fonctionne sur Vercel (/) comme sur GitHub Pages (/anglais-lycee/).
export const siteRoot = new URL("../", import.meta.url);

// Chemin de la page courante relatif à la racine du site (ex. "lecons/the-present-perfect/").
export function relativePath(url = new URL(window.location.href)) {
  if (url.origin !== window.location.origin) return null;
  if (!url.pathname.startsWith(siteRoot.pathname)) return null;
  return url.pathname.slice(siteRoot.pathname.length);
}

// Valide un paramètre ?retour= : chemin relatif du même site uniquement.
// Refuse les URL externes, les chemins absolus, ".." et la page connexion elle-même.
export function safeRetour(raw) {
  if (!raw || typeof raw !== "string") return "";
  let value = raw.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return "";
  }
  if (!value) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return ""; // schéma (http:, javascript:, ...)
  if (value.startsWith("/") || value.startsWith("\\") || value.includes("\\")) return "";
  if (/[\u0000-\u001f\u007f]/.test(value)) return "";
  const pathPart = value.split(/[?#]/)[0];
  if (pathPart.split("/").includes("..")) return "";
  if (pathPart === "connexion" || pathPart.startsWith("connexion/")) return "";
  if (!/^[A-Za-z0-9._~/-]*(\?[^#]*)?(#.*)?$/.test(value)) return "";
  return value;
}

export function retourUrl(raw) {
  const safe = safeRetour(raw);
  return new URL(safe, siteRoot).href;
}

export function connexionUrl(retour) {
  const url = new URL("connexion/", siteRoot);
  const safe = safeRetour(retour);
  if (safe) url.searchParams.set("retour", safe);
  return url.href;
}

// État de connexion : undefined = pas encore connu, null = déconnecté, sinon l'utilisateur.
let currentUser;
const waiters = [];
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  while (waiters.length) waiters.shift()(user);
  document.dispatchEvent(new CustomEvent("ll-auth-changed", { detail: { user } }));
});

export function firstAuthState() {
  if (currentUser !== undefined) return Promise.resolve(currentUser);
  return new Promise((resolve) => waiters.push(resolve));
}

function isProtected(rel) {
  if (!rel) return false;
  return rel.startsWith("lecons/") || (rel.startsWith("annales/") && rel.toLowerCase().endsWith(".pdf"));
}

function injectStyles() {
  if (document.getElementById("ll-auth-style")) return;
  const style = document.createElement("style");
  style.id = "ll-auth-style";
  style.textContent = `
    .ll-auth-box { display: inline-flex; align-items: center; gap: 8px; flex: none; }
    .ll-auth-name { font-size: 0.9rem; color: #e9e2cf; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ll-auth-btn { font: inherit; font-size: 0.92rem; padding: 7px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.45); background: transparent; color: #e9e2cf; cursor: pointer; white-space: nowrap; text-decoration: none; }
    .ll-auth-btn:hover, .ll-auth-btn:focus-visible { background: rgba(255,255,255,0.12); color: #fff; }
    .site-header .ll-auth-box { margin-top: 10px; margin-left: 8px; vertical-align: top; }
    .site-header .ll-auth-btn { font-size: 0.85rem; border-radius: 999px; padding: 6px 14px; color: #fff; }
    .site-header .ll-auth-name { font-size: 0.85rem; color: #d9d0b8; }
  `;
  document.head.appendChild(style);
}

function firstName(user) {
  const name = (user.displayName || "").trim();
  if (name) return name.split(/\s+/)[0];
  return (user.email || "").split("@")[0];
}

// Bouton discret à côté de « ♪ Musique » (sans toucher à ce bouton ni à « Cours en direct »).
function renderAuthBox(user) {
  const musicBtn = document.getElementById("musicBtn");
  if (!musicBtn) return;
  injectStyles();
  let box = document.getElementById("llAuthBox");
  if (!box) {
    box = document.createElement("span");
    box.id = "llAuthBox";
    box.className = "ll-auth-box";
    musicBtn.after(box);
  }
  box.textContent = "";
  if (!user) {
    const link = document.createElement("a");
    link.className = "ll-auth-btn";
    link.href = connexionUrl(relativePath() || "");
    link.textContent = "Se connecter";
    box.appendChild(link);
    return;
  }
  const name = document.createElement("span");
  name.className = "ll-auth-name";
  name.textContent = firstName(user);
  name.title = user.email || "";
  const out = document.createElement("button");
  out.type = "button";
  out.className = "ll-auth-btn";
  out.textContent = "Se déconnecter";
  out.addEventListener("click", async () => {
    out.disabled = true;
    try {
      await signOut(auth);
    } catch {
      out.disabled = false;
      return;
    }
    const rel = relativePath() || "";
    if (rel.startsWith("lecons/")) {
      window.location.replace(siteRoot.href);
    }
  });
  box.append(name, out);
}

function guardLesson(rel) {
  firstAuthState().then((user) => {
    if (!user) {
      window.location.replace(connexionUrl(rel + window.location.hash));
      return;
    }
    document.documentElement.classList.remove("ll-auth-pending");
    renderAuthBox(user);
  });
  document.addEventListener("ll-auth-changed", (event) => {
    if (event.detail.user) renderAuthBox(event.detail.user);
  });
}

function guardHome() {
  firstAuthState().then(renderAuthBox);
  document.addEventListener("ll-auth-changed", (event) => renderAuthBox(event.detail.user));

  // Intercepte les clics vers les leçons et les PDF d'annales si non connecté.
  document.addEventListener(
    "click",
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest ? event.target.closest("a[href]") : null;
      if (!link) return;
      let target;
      try {
        target = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      const rel = relativePath(target);
      if (!isProtected(rel)) return;
      if (currentUser) return; // connecté : laisser le clic normal
      event.preventDefault();
      const retour = rel + target.search + target.hash;
      if (currentUser === null) {
        window.location.href = connexionUrl(retour);
        return;
      }
      // État pas encore connu : attendre la réponse de Firebase, puis décider.
      const openInNewTab = link.target === "_blank";
      firstAuthState().then((user) => {
        if (user) {
          if (openInNewTab) window.open(target.href, "_blank", "noopener");
          else window.location.href = target.href;
        } else {
          window.location.href = connexionUrl(retour);
        }
      });
    },
    true
  );
}

// Démarrage automatique sauf sur la page connexion (qui importe ce module pour la config).
const rel = relativePath() || "";
if (rel.startsWith("lecons/")) {
  guardLesson(rel);
} else if (rel === "" || rel === "index.html") {
  guardHome();
}
