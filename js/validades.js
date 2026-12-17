// Aba Validades: lista ordenada por data, cor por urgência
// (vencido = vermelho, vence em até 7 dias = amarelo, ok = verde),
// cadastro com sugestões dos produtos do usuário, leitura de
// código de barras para preencher o produto e alerta no topo.
import {
  collection, getDocs, addDoc, deleteDoc, doc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import {
  el, escaparHtml, mostrarStatus, diasAte, textoPrazo, dataBR
} from "./utils.js";
import { ICONES, estadoVazio } from "./icones.js";
import { iniciarScanner, pararScanner, consultarEan } from "./scanner.js";
import { agendarNotificacoesValidades } from "./notificacoes.js";

let uid = null;
let validades = [];
let produtos = [];
// EAN/foto vindos do scanner, aguardando o cadastro da validade.
let escaneado = null;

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

  let html = `
    <h2 class="aba-titulo">Validades</h2>
    <p class="aba-subtitulo">Fique de olho no que vence primeiro.</p>`;
  if (urgentes.length) {
    html += `<div class="alerta-validade">⚠️ ${urgentes.length}
      ${urgentes.length === 1 ? "item vencido ou vencendo" : "itens vencidos ou vencendo"}
      nos próximos 7 dias. Confira a lista abaixo.</div>`;
  }

  html += `
    <div class="card" id="card-nova-validade">
      <h3>Adicionar validade</h3>
      <div id="val-scanner-area" class="scanner-area"></div>
      <button id="btn-escanear-validade" class="btn-secundario" type="button">
        📷 Escanear código do produto
      </button>
      <button id="btn-parar-scan-validade" class="btn-secundario oculto" type="button">Parar câmera</button>
      <p id="val-scan-status" class="status-msg"></p>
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
    html += estadoVazio(
      ICONES.calendario,
      "Nenhuma validade cadastrada ainda",
      "Cadastre a validade dos produtos e o app avisa antes de vencer."
    );
  } else {
    html += validades.map(v => {
      const dias = diasAte(v.dataValidade);
      const classe = dias < 0 ? "vencido" : dias <= 7 ? "urgente" : "";
      return `
      <div class="validade-item ${classe}" data-validade="${v.id}">
        ${v.foto ? `<img class="produto-foto" src="${escaparHtml(v.foto)}" alt="" loading="lazy">` : ""}
        <div class="validade-info">
          <p class="validade-nome">${escaparHtml(v.produtoNome || "Sem nome")}</p>
          <p class="validade-detalhe">Validade: ${dataBR(v.dataValidade)} • ${v.quantidade ?? 0} un.${v.ean ? " • EAN " + escaparHtml(v.ean) : ""}</p>
        </div>
        <span class="validade-badge ${classe}">${textoPrazo(dias)}</span>
        <button type="button" class="btn-mini excluir" data-acao="excluir-validade">Excluir</button>
      </div>`;
    }).join("");
  }
  container.innerHTML = html;
  ligarAcoes();
}

async function aoEscanear(ean) {
  const status = el("val-scan-status");
  el("btn-escanear-validade").classList.remove("oculto");
  el("btn-parar-scan-validade").classList.add("oculto");

  // Primeiro procura nos produtos do próprio usuário.
  const proprio = produtos.find(p => String(p.ean || "") === ean);
  if (proprio) {
    escaneado = { ean, foto: proprio.foto || "" };
    el("val-produto").value = proprio.nome || "";
    mostrarStatus(status, `Produto encontrado no seu estoque: ${proprio.nome}. Agora escolha a data.`, "ok");
    el("val-data").focus();
    return;
  }
  // Depois consulta a base na internet.
  mostrarStatus(status, `Procurando o produto ${ean} na internet...`);
  const achado = await consultarEan(ean);
  escaneado = { ean, foto: achado?.foto || "" };
  if (achado?.nome) {
    el("val-produto").value = achado.nome;
    mostrarStatus(status, `Produto encontrado: ${achado.nome}. Agora escolha a data.`, "ok");
  } else {
    mostrarStatus(status,
      "Produto não encontrado na base. Digite o nome na mão e escolha a data.", "erro");
  }
  el("val-data").focus();
}

function ligarAcoes() {
  el("btn-escanear-validade").onclick = async () => {
    el("btn-escanear-validade").classList.add("oculto");
    el("btn-parar-scan-validade").classList.remove("oculto");
    mostrarStatus(el("val-scan-status"),
      "Abrindo a câmera... aponte para o código de barras.");
    await iniciarScanner("val-scanner-area", aoEscanear, mensagem => {
      el("btn-escanear-validade").classList.remove("oculto");
      el("btn-parar-scan-validade").classList.add("oculto");
      mostrarStatus(el("val-scan-status"), mensagem, "erro");
    });
  };

  el("btn-parar-scan-validade").onclick = async () => {
    await pararScanner();
    el("btn-escanear-validade").classList.remove("oculto");
    el("btn-parar-scan-validade").classList.add("oculto");
    mostrarStatus(el("val-scan-status"), "");
  };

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
        ean: escaneado?.ean || produto?.ean || "",
        dataValidade: data,
        quantidade: Math.max(0, parseInt(el("val-qtd").value, 10) || 0),
        foto: escaneado?.foto || produto?.foto || ""
      });
      escaneado = null;
      agendarNotificacoesValidades(uid);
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
          agendarNotificacoesValidades(uid);
          await carregar();
          renderizar();
        } catch (e) {
          btn.disabled = false;
        }
      };
    });
}

export async function initValidades(user, opcoes = {}) {
  uid = user.uid;
  escaneado = null;
  el("aba-validades").innerHTML = `<p class="aviso-vazio">Carregando validades...</p>`;
  try {
    await carregar();
    renderizar();
    if (opcoes.acao === "nova-validade") {
      el("card-nova-validade")?.scrollIntoView({ behavior: "smooth", block: "start" });
      el("val-produto")?.focus();
    }
  } catch (e) {
    el("aba-validades").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar. Verifique a internet e abra a aba de novo.</p>`;
  }
}

export async function sairValidades() {
  await pararScanner();
}
