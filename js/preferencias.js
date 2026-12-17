// Preferências do usuário salvas no documento users/{uid}:
// - tema: id da cor de aparência (ex.: "azul")
// - estoqueMinimo: quantidade mínima para o alerta de estoque
//   baixo (padrão 3)
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";

export const TEMAS = [
  { id: "azul",    nome: "Azul",    primaria: "#2c3e50", secundaria: "#3498db", destaque: "#0084ff", fundo: "linear-gradient(135deg, #aee0e3 0%, #8bd8dd 100%)" },
  { id: "verde",   nome: "Verde",   primaria: "#14532d", secundaria: "#22c55e", destaque: "#16a34a", fundo: "linear-gradient(135deg, #bbf7d0 0%, #86efac 100%)" },
  { id: "roxo",    nome: "Roxo",    primaria: "#3b0764", secundaria: "#a855f7", destaque: "#9333ea", fundo: "linear-gradient(135deg, #e9d5ff 0%, #d8b4fe 100%)" },
  { id: "laranja", nome: "Laranja", primaria: "#7c2d12", secundaria: "#f97316", destaque: "#ea580c", fundo: "linear-gradient(135deg, #fed7aa 0%, #fdba74 100%)" },
  { id: "rosa",    nome: "Rosa",    primaria: "#831843", secundaria: "#ec4899", destaque: "#db2777", fundo: "linear-gradient(135deg, #fbcfe8 0%, #f9a8d4 100%)" },
  { id: "escuro",  nome: "Escuro",  primaria: "#0f172a", secundaria: "#475569", destaque: "#38bdf8", fundo: "linear-gradient(135deg, #cbd5e1 0%, #94a3b8 100%)" }
];

export const ESTOQUE_MINIMO_PADRAO = 3;

let temaAtual = "azul";
let estoqueMinimoAtual = ESTOQUE_MINIMO_PADRAO;

export function temaPorId(id) {
  return TEMAS.find(t => t.id === id) || TEMAS[0];
}

export function getTema() {
  return temaAtual;
}

export function getEstoqueMinimo() {
  return estoqueMinimoAtual;
}

// Aplica as cores do tema nas variáveis CSS do app inteiro.
export function aplicarTema(id) {
  const tema = temaPorId(id);
  temaAtual = tema.id;
  const raiz = document.documentElement.style;
  raiz.setProperty("--primary", tema.primaria);
  raiz.setProperty("--secondary", tema.secundaria);
  raiz.setProperty("--accent", tema.destaque);
  raiz.setProperty("--bg-gradient", tema.fundo);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", tema.primaria);
  try { localStorage.setItem("estoquepro-tema", tema.id); } catch (e) { /* ok */ }
}

// Aplica de imediato o último tema usado neste aparelho, para a
// tela de login já abrir na cor certa antes de ler o Firestore.
export function aplicarTemaSalvoNoAparelho() {
  try {
    const salvo = localStorage.getItem("estoquepro-tema");
    if (salvo) aplicarTema(salvo);
  } catch (e) { /* ok */ }
}

// Lê tema + estoque mínimo do documento do usuário e aplica.
export async function carregarPreferencias(uid) {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    const dados = snap.exists() ? snap.data() : {};
    aplicarTema(dados.tema || temaAtual);
    const minimo = Number(dados.estoqueMinimo);
    estoqueMinimoAtual = Number.isFinite(minimo) && minimo >= 0
      ? minimo : ESTOQUE_MINIMO_PADRAO;
  } catch (e) {
    // Sem internet: mantém o tema do aparelho e o mínimo padrão.
  }
  return { tema: temaAtual, estoqueMinimo: estoqueMinimoAtual };
}

export async function salvarTema(uid, id) {
  aplicarTema(id);
  await setDoc(doc(db, "users", uid), { tema: temaAtual }, { merge: true });
}

export async function salvarEstoqueMinimo(uid, valor) {
  const minimo = Math.max(0, parseInt(valor, 10) || 0);
  estoqueMinimoAtual = minimo;
  await setDoc(doc(db, "users", uid), { estoqueMinimo: minimo }, { merge: true });
  return minimo;
}
