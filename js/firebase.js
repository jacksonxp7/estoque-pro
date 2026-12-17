// ============================================================
// ESTOQUE PRO — conexão com o Firebase
// Projeto: estoque-pro-f0cff (criado em 2026-12-16, plano Spark)
// A configuração abaixo é a identificação pública do app Web;
// a segurança vem das regras do Firestore + Authentication.
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDqUy5Ltcsv_r2TQLx6aN5GsQ1egM87kR0",
  authDomain: "estoque-pro-f0cff.firebaseapp.com",
  projectId: "estoque-pro-f0cff",
  storageBucket: "estoque-pro-f0cff.firebasestorage.app",
  messagingSenderId: "536295867209",
  appId: "1:536295867209:web:e45c98e9c76647b694d098"
};

export const firebaseConfigurado = !firebaseConfig.apiKey.startsWith("COLE_AQUI");

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
