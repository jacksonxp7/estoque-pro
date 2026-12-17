// Aba Validades: lista ordenada por data, cor por urgência
// (vencido = vermelho, vence em até 7 dias = amarelo, ok = verde),
// cadastro com sugestões dos produtos do usuário e alerta no topo.
import {
  collection, getDocs, addDoc, deleteDoc, doc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import { el, escaparHtml, mostrarStatus } from "./utils.js";

let uid = null;
let validades = [];
let produtos = [];

function diasAte(dataISO) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const data = new Date(dataISO + "T00:00:00");
  return Math.round((data - hoje) / 86400000);
}

function textoPrazo(dias) {
  if (dias < 0) return `vencido há ${-dias} ${-dias === 1 ? "dia" : "dias"}`;
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  return `vence em ${dias} dias`;
}

async function carregar() {
  const [valSnap, prodSnap] = await Promise.all([
    getDocs(collection(db, "users", uid, "validities")),
    getDocs(collection(db, "users", uid, "products"))
  ]);
  validades = valSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(a.dataValidade).localeCompare(String(b.dataValidade)));
  produtos = prodSnap.docs.map(d => ({ id: d.id, ...d.data() }));
}

function renderizar() {
  const container = el("aba-validades");
  const urgentes = validades.filter(v => diasAte(v.dataValidade) <= 7);

  let html = `<h2 class="aba-titulo">📅 Validades</h2>`;
  if (urgentes.length) {
    html += `<div class="alerta-validade">⚠️ ${urgentes.length}
      ${urgentes.length === 1 ? "item vencido ou vencendo" : "itens vencidos ou vencendo"}
      nos próximos 7 dias. Confira a lista abaixo.</div>`;
  }

  html += `
    <div class="card">
      <h3>Adicionar validade</h3>
      <label>Produto</label>
      <input id="val-produto" class="campo" list="val-sugestoes"
             placeholder="Nome do produto">
      <datalist id="val-sugestoes">
        ${produtos.map(p => `<option value="${escaparHtml(p.nome)}">`).join("")}
      </datalist>
      <div class="linha-flex">
        <div>
          <label>Data de validade</label>
          <input id="val-data" class="campo" type="date">
        </div>
        <div>
          <label>Quantidade</label>
          <input id="val-qtd" class="campo" inputmode="numeric" type="number" min="0" value="0">
        </div>
      </div>
      <button id="btn-add-validade" class="btn-principal" type="button">Adicionar</button>
      <p id="val-status" class="status-msg"></p>
    </div>`;

  if (!validades.length) {
    html += `<p class="aviso-vazio">Nenhuma validade cadastrada ainda.</p>`;
  } else {
    html += validades.map(v => {
      const dias = diasAte(v.dataValidade);
      const classe = dias < 0 ? "vencido" : dias <= 7 ? "urgente" : "";
      const dataBR = new Date(v.dataValidade + "T00:00:00")
        .toLocaleDateString("pt-BR");
      return `
      <div class="validade-item ${classe}" data-validade="${v.id}">
        ${v.foto ? `<img class="produto-foto" src="${escaparHtml(v.foto)}" alt="" loading="lazy">` : ""}
        <div class="validade-info">
          <p class="validade-nome">${escaparHtml(v.produtoNome || "Sem nome")}</p>
          <p class="validade-detalhe">Validade: ${dataBR} • ${v.quantidade ?? 0} un.${v.ean ? " • EAN " + escaparHtml(v.ean) : ""}</p>
        </div>
        <span class="validade-badge">${textoPrazo(dias)}</span>
        <button type="button" class="btn-mini excluir" data-acao="excluir-validade">Excluir</button>
      </div>`;
    }).join("");
  }
  container.innerHTML = html;
  ligarAcoes();
}

function ligarAcoes() {
  el("btn-add-validade").onclick = async () => {
    const nome = el("val-produto").value.trim();
    const data = el("val-data").value;
    const status = el("val-status");
    if (!nome || !data) {
      mostrarStatus(status, "Preencha produto e data de validade.", "erro");
      return;
    }
    const produto = produtos.find(
      p => String(p.nome).toLowerCase() === nome.toLowerCase());
    const btn = el("btn-add-validade");
    btn.disabled = true;
    try {
      await addDoc(collection(db, "users", uid, "validities"), {
        produtoNome: nome,
        ean: produto?.ean || "",
        dataValidade: data,
        quantidade: Math.max(0, parseInt(el("val-qtd").value, 10) || 0),
        foto: produto?.foto || ""
      });
      await carregar();
      renderizar();
      mostrarStatus(el("val-status"), "Validade adicionada.", "ok");
    } catch (e) {
      btn.disabled = false;
      mostrarStatus(status, "Não deu para salvar. Tente de novo.", "erro");
    }
  };

  el("aba-validades").querySelectorAll("[data-acao='excluir-validade']")
    .forEach(btn => {
      btn.onclick = async () => {
        if (btn.dataset.confirmando !== "1") {
          btn.dataset.confirmando = "1";
          btn.textContent = "Excluir mesmo?";
          setTimeout(() => {
            btn.dataset.confirmando = "";
            btn.textContent = "Excluir";
          }, 3000);
          return;
        }
        const id = btn.closest("[data-validade]").dataset.validade;
        btn.disabled = true;
        try {
          await deleteDoc(doc(db, "users", uid, "validities", id));
          await carregar();
          renderizar();
        } catch (e) {
          btn.disabled = false;
        }
      };
    });
}

export async function initValidades(user) {
  uid = user.uid;
  el("aba-validades").innerHTML = `<p class="aviso-vazio">Carregando validades...</p>`;
  try {
    await carregar();
    renderizar();
  } catch (e) {
    el("aba-validades").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar. Verifique a internet e abra a aba de novo.</p>`;
  }
}
