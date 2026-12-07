// =====================================================================
// CONFIGURATION FIREBASE
// 1. Console Firebase > Paramètres du projet > Vos applications > Web
// 2. Copie l'objet firebaseConfig ci-dessous à la place des valeurs "A_REMPLIR"
// 3. Active Cloud Firestore et publie les règles du fichier firestore.rules
// Tant que la config n'est pas remplie, l'outil fonctionne en MODE LOCAL
// (données stockées dans le navigateur uniquement).
// =====================================================================
export const firebaseConfig = {
  apiKey: "A_REMPLIR",
  authDomain: "A_REMPLIR.firebaseapp.com",
  projectId: "A_REMPLIR",
  storageBucket: "A_REMPLIR.appspot.com",
  messagingSenderId: "A_REMPLIR",
  appId: "A_REMPLIR"
};

// Nom de la collection Firestore
export const COLLECTION = "ouvertures";
