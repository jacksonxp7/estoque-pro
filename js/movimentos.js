// Histórico de movimentações de estoque:
// users/{uid}/movements/{id} { productId, nome, tipo, delta,
// qtdAntes, qtdDepois, criado_em }
// tipo: "entrada" (+), "saida" (−) ou "ajuste" (edição manual).
import {
  collection, addDoc, getDocs, query, orderBy, limit
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";

// Registra sem travar a tela: se falhar, o estoque já foi salvo
// e o histórico apenas fica sem aquela linha.
export function registrarMovimento(uid, produto, tipo, qtdAntes, qtdDepois) {
  const delta = qtdDepois - qtdAntes;
  if (!uid || !produto || delta === 0) return;
  addDoc(collection(db, "users", uid, "movements"), {
    productId: produto.id,
    nome: produto.nome || "Produto",
    tipo,
    delta,
    qtdAntes,
    qtdDepois,
    criado_em: new Date().toISOString()
  }).catch(() => { /* histórico é secundário */ });
}

export async function listarMovimentos(uid, maximo = 8) {
  try {
    const q = query(
      collection(db, "users", uid, "movements"),
      orderBy("criado_em", "desc"),
      limit(maximo)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    return [];
  }
}
