// =====================================================================
// Couche de données : Firestore si configuré, sinon localStorage.
// Expose : init(onChange), add(entry), remove(id), mode
// =====================================================================
import { firebaseConfig, COLLECTION } from "./firebase-config.js";
import { SEED_DATA } from "./seed-data.js";

const FB_VERSION = "10.12.2";
const LS_KEY = "carte-but-conflans-ouvertures";

const isConfigured = firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("A_REMPLIR");

// Identifiant déterministe pour les données importées : rend l'import idempotent
const seedId = (i) => `import-${String(i + 1).padStart(4, "0")}`;

let impl = null;

// ---------- Implémentation Firestore ----------
async function firestoreImpl() {
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  const db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() })
  });
  const col = fs.collection(db, COLLECTION);

  // Import initial : uniquement si le marqueur n'existe pas encore
  async function seedIfNeeded() {
    const markerRef = fs.doc(db, "meta", "import-excel");
    const marker = await fs.getDoc(markerRef);
    if (marker.exists()) return;
    const batch = fs.writeBatch(db);
    SEED_DATA.forEach((e, i) => batch.set(fs.doc(col, seedId(i)), { ...e, createdAt: Date.now() }));
    batch.set(markerRef, { done: true, count: SEED_DATA.length, at: Date.now() });
    await batch.commit();
  }

  return {
    mode: "firebase",
    async init(onChange) {
      try { await seedIfNeeded(); } catch (err) { console.warn("Import initial impossible :", err); }
      fs.onSnapshot(col, (snap) => {
        onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, (err) => console.error(err));
    },
    async add(entry) {
      await fs.addDoc(col, { ...entry, createdAt: Date.now() });
    },
    async remove(id) {
      await fs.deleteDoc(fs.doc(col, id));
    }
  };
}

// ---------- Implémentation locale (navigateur) ----------
function localImpl() {
  let listener = () => {};
  const read = () => JSON.parse(localStorage.getItem(LS_KEY) || "null");
  const write = (data) => { localStorage.setItem(LS_KEY, JSON.stringify(data)); listener(data); };
  return {
    mode: "local",
    async init(onChange) {
      listener = onChange;
      let data = read();
      if (!data) {
        data = SEED_DATA.map((e, i) => ({ id: seedId(i), ...e, createdAt: Date.now() }));
        localStorage.setItem(LS_KEY, JSON.stringify(data));
      }
      onChange(data);
    },
    async add(entry) {
      const data = read() || [];
      data.push({ id: `loc-${Date.now()}`, ...entry, createdAt: Date.now() });
      write(data);
    },
    async remove(id) {
      write((read() || []).filter((e) => e.id !== id));
    }
  };
}

export async function getStore() {
  if (impl) return impl;
  if (isConfigured) {
    try { impl = await firestoreImpl(); }
    catch (err) { console.error("Firebase indisponible, bascule en mode local", err); impl = localImpl(); }
  } else {
    impl = localImpl();
  }
  return impl;
}
