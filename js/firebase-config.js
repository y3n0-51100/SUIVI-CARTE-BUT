// =====================================================================
// CONFIGURATION FIREBASE
// 1. Console Firebase > Paramètres du projet > Vos applications > Web
// 2. Copie l'objet firebaseConfig ci-dessous à la place des valeurs "A_REMPLIR"
// 3. Active Cloud Firestore et publie les règles du fichier firestore.rules
// Tant que la config n'est pas remplie, l'outil fonctionne en MODE LOCAL
// (données stockées dans le navigateur uniquement).
// =====================================================================
export const firebaseConfig = {
  apiKey: "AIzaSyCFpEsWaai2E4C-i8kpo5T8A38FYmCnuEk",
  authDomain: "suivi-carte.firebaseapp.com",
  projectId: "suivi-carte",
  storageBucket: "suivi-carte.firebasestorage.app",
  messagingSenderId: "833942879730",
  appId: "1:833942879730:web:ffe451bf397d6f95bb7f6b"
};

// Nom de la collection Firestore
export const COLLECTION = "ouvertures";
