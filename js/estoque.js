// Aba Estoque: marcas em acordeão fechado (setinha), produtos com
// foto, nome, EAN, preço e quantidade com botões + / −.
// Sem raspagem de rede: tudo é cadastrado pelo próprio usuário
// (manual ou por código de barras, na aba Configurações).
// Mudanças de quantidade geram histórico em users/{uid}/movements.
import {
  collection, getDocs, doc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import {
  el, escaparHtml, formatarPreco, lerPreco,
  gerarRelatorioEstoque, copiarTexto, mostrarStatus
} from "./utils.js";
import { ICONES, estadoVazio } from "./icones.js";
import { irParaAba } from "./navegacao.js";
import { getEstoqueMinimo } from "./preferencias.js";
import { registrarMovimento } from "./movimentos.js";

let uid = null;
let marcas = [];
let produtos = [];
let busca = "";
let ordenacao = "nome"; // nome | quantidade | preco
let editandoId = null;

async function carregar() {
  const [marcasSnap, produtosSnap] = await Promise.all([
    getDocs(collection(db, "users", uid, "brands")),
    getDocs(collection(db, "users", uid, "products"))
  ]);
  marcas = marcasSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.ordem ?? 999) - (b.ordem ?? 999) ||
                    String(a.nome).localeCompare(String(b.nome)));
  produtos = produtosSnap.docs.map(d => ({ id: d.id, ...d.data() }));
}

function ordenarItens(itens) {
  const lista = [...itens];
  if (ordenacao === "quantidade") {
    lista.sort((a, b) => (a.quantidade ?? 0) - (b.quantidade ?? 0) ||
                          String(a.nome).localeCompare(String(b.nome)));
  } else if (ordenacao === "preco") {
    lista.sort((a, b) => (Number(b.preco) || 0) - (Number(a.preco) || 0) ||
                          String(a.nome).localeCompare(String(b.nome)));
  } else {
    lista.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
  }
  return lista;
}

function linhaProduto(p) {
  const foto = p.foto
    ? `<img class="produto-foto" src="${escaparHtml(p.foto)}" alt="" loading="lazy">`
    : `<div class="produto-foto-vazia">${ICONES.caixa}</div>`;

  if (editandoId === p.id) {
    return `
    <div class="produto-item" data-produto="${p.id}">
      ${foto}
      <div class="produto-info">
        <input class="campo" id="edit-nome" value="${escaparHtml(p.nome)}" placeholder="Nome do produto">
        <div class="linha-flex" style="margin-top:8px;">
          <input class="campo" id="edit-preco" inputmode="decimal"
                 value="${p.preco ? String(p.preco).replace(".", ",") : ""}" placeholder="Preço">
          <input class="campo" id="edit-qtd" inputmode="numeric" type="number" min="0"
                 value="${p.quantidade ?? 0}" placeholder="Qtd">
        </div>
        <div class="produto-botoes" style="margin-top:8px;">
          <button type="button" class="btn-mini" data-acao="salvar-edicao">Salvar</button>
          <button type="button" class="btn-mini" data-acao="cancelar-edicao">Cancelar</button>
        </div>
      </div>
    </div>`;
  }

  const estoqueBaixo = (p.quantidade ?? 0) <= getEstoqueMinimo();
  return `
  <div class="produto-item" data-produto="${p.id}">
    ${foto}
    <div class="produto-info">
      <p class="produto-nome">${escaparHtml(p.nome || "Sem nome")}</p>
      <p class="produto-detalhe">${formatarPreco(p.preco)}${p.ean ? " • EAN " + escaparHtml(p.ean) : ""}</p>
      ${estoqueBaixo ? `<span class="badge-baixo">⚠ Estoque baixo</span>` : ""}
      <div class="produto-botoes" style="margin-top:6px;">
        <button type="button" class="btn-mini" data-acao="editar">Editar</button>
        <button type="button" class="btn-mini excluir" data-acao="excluir">Excluir</button>
      </div>
    </div>
    <div class="produto-acoes">
      <div class="qtd-controle">
        <button type="button" class="qtd-btn" data-acao="diminuir" aria-label="Diminuir">−</button>
        <span class="qtd-valor">${p.quantidade ?? 0}</span>
        <button type="button" class="qtd-btn" data-acao="aumentar" aria-label="Aumentar">+</button>
      </div>
      <span class="produto-detalhe">unidades</span>
    </div>
  </div>`;
}

function renderizar() {
  const container = el("aba-estoque");
  const termo = busca.trim().toLowerCase();
  const visiveis = marcas.filter(m => m.visivel !== false);

  let html = `
    <h2 class="aba-titulo">Estoque</h2>
    <p class="aba-subtitulo">Suas marcas e produtos, com quantidade sempre à mão.</p>
    <input id="estoque-busca" class="busca" type="search"
           placeholder="🔍 Buscar produto ou código de barras"
           value="${escaparHtml(busca)}">
    <div class="estoque-ferramentas">
      <label class="ordenar-rotulo" for="estoque-ordenar">Ordenar por</label>
      <select id="estoque-ordenar" class="campo ordenar-select">
        <option value="nome" ${ordenacao === "nome" ? "selected" : ""}>Nome</option>
        <option value="quantidade" ${ordenacao === "quantidade" ? "selected" : ""}>Quantidade (menor primeiro)</option>
        <option value="preco" ${ordenacao === "preco" ? "selected" : ""}>Preço (maior primeiro)</option>
      </select>
    </div>
    <button id="btn-relatorio-estoque" class="btn-secundario" type="button">
      📋 Copiar relatório
    </button>
    <p id="relatorio-estoque-status" class="status-msg"></p>`;

  if (!marcas.length) {
    html += estadoVazio(
      ICONES.caixa,
      "Nenhuma marca cadastrada ainda",
      "Escaneie o código de barras de um produto e o app cria a marca e o produto para você.",
      { rotulo: "Escanear produto", atributos: 'data-ir-escanear="1"' }
    );
    container.innerHTML = html;
    ligarBusca();
    ligarFerramentas();
    return;
  }
  if (!visiveis.length) {
    html += estadoVazio(
      ICONES.lista,
      "Todas as marcas estão ocultas",
      "Marque alguma marca em Configurações para ela aparecer aqui.",
      { rotulo: "Abrir Configurações", atributos: 'data-ir-configs="1"' }
    );
    container.innerHTML = html;
    ligarBusca();
    ligarFerramentas();
    return;
  }

  let algumResultado = false;
  for (const marca of visiveis) {
    let itens = produtos.filter(p => p.brandId === marca.id);
    if (termo) {
      itens = itens.filter(p =>
        String(p.nome || "").toLowerCase().includes(termo) ||
        String(p.ean || "").includes(termo));
      if (!itens.length) continue;
    }
    algumResultado = true;
    itens = ordenarItens(itens);
    const valorMarca = itens.reduce(
      (s, p) => s + (p.quantidade ?? 0) * (Number(p.preco) || 0), 0);
    const idLista = "estoque-marca-" + marca.id;
    // Com busca ativa, abre os grupos para mostrar o resultado.
    const aberta = !!termo;
    html += `
      <div class="marca-cabecalho" data-alvo="${idLista}">
        <span class="marca-nome">${escaparHtml(String(marca.nome).toUpperCase())}</span>
        <span class="marca-resumo">
          <span class="marca-qtd">${itens.length} ${itens.length === 1 ? "produto" : "produtos"}</span>
          <span class="marca-valor">${formatarPreco(valorMarca)}</span>
        </span>
        <span class="marca-seta">${aberta ? "▾" : "▸"}</span>
      </div>
      <div class="marca-lista${aberta ? "" : " fechada"}" id="${idLista}">
        ${itens.length ? itens.map(linhaProduto).join("")
                       : `<p class="aviso-vazio">Nenhum produto nesta marca ainda.</p>`}
      </div>`;
  }
  if (!algumResultado) {
    html += estadoVazio(
      ICONES.lista,
      "Nada encontrado",
      `Nenhum produto para "${escaparHtml(busca)}". Confira o nome ou o código de barras.`
    );
  }
  container.innerHTML = html;
  ligarBusca();
  ligarFerramentas();
  ligarAcoes();
}

function ligarBusca() {
  const input = el("estoque-busca");
  if (!input) return;
  input.oninput = () => {
    busca = input.value;
    const pos = input.selectionStart;
    renderizar();
    const novo = el("estoque-busca");
    novo.focus();
    try { novo.setSelectionRange(pos, pos); } catch (e) { /* ok */ }
  };
}

function ligarFerramentas() {
  const select = el("estoque-ordenar");
  if (select) {
    select.onchange = () => {
      ordenacao = select.value;
      renderizar();
    };
  }
  const btnRelatorio = el("btn-relatorio-estoque");
  if (btnRelatorio) {
    btnRelatorio.onclick = async () => {
      const status = el("relatorio-estoque-status");
      if (!produtos.length) {
        mostrarStatus(status, "Cadastre um produto antes de gerar o relatório.", "erro");
        return;
      }
      const ok = await copiarTexto(gerarRelatorioEstoque(marcas, produtos));
      mostrarStatus(status,
        ok ? "Relatório copiado! É só colar no WhatsApp."
           : "Não deu para copiar neste aparelho.",
        ok ? "ok" : "erro");
    };
  }
  el("aba-estoque").querySelectorAll("[data-ir-escanear]").forEach(btn => {
    btn.onclick = () => irParaAba("configs", { acao: "escanear" });
  });
  el("aba-estoque").querySelectorAll("[data-ir-configs]").forEach(btn => {
    btn.onclick = () => irParaAba("configs");
  });
}

function ligarAcoes() {
  const container = el("aba-estoque");

  container.querySelectorAll(".marca-cabecalho").forEach(cab => {
    cab.onclick = () => {
      const lista = el(cab.dataset.alvo);
      if (!lista) return;
      const fechada = lista.classList.toggle("fechada");
      cab.querySelector(".marca-seta").textContent = fechada ? "▸" : "▾";
    };
  });

  container.querySelectorAll("[data-acao]").forEach(btn => {
    btn.onclick = async () => {
      const item = btn.closest("[data-produto]");
      const produto = produtos.find(p => p.id === item?.dataset.produto);
      if (!produto) return;
      const ref = doc(db, "users", uid, "products", produto.id);
      const acao = btn.dataset.acao;

      if (acao === "aumentar" || acao === "diminuir") {
        const qtdAntes = produto.quantidade ?? 0;
        const novaQtd = Math.max(0, qtdAntes + (acao === "aumentar" ? 1 : -1));
        if (novaQtd === qtdAntes) return;
        produto.quantidade = novaQtd;
        item.querySelector(".qtd-valor").textContent = novaQtd;
        registrarMovimento(uid, produto,
          acao === "aumentar" ? "entrada" : "saida", qtdAntes, novaQtd);
        updateDoc(ref, {
          quantidade: novaQtd,
          atualizado_em: new Date().toISOString()
        }).catch(() => recarregar());
      } else if (acao === "editar") {
        editandoId = produto.id;
        renderizar();
      } else if (acao === "cancelar-edicao") {
        editandoId = null;
        renderizar();
      } else if (acao === "salvar-edicao") {
        const nome = el("edit-nome").value.trim();
        if (!nome) return;
        const qtdAntes = produto.quantidade ?? 0;
        const novaQtd = Math.max(0, parseInt(el("edit-qtd").value, 10) || 0);
        btn.disabled = true;
        try {
          await updateDoc(ref, {
            nome,
            preco: lerPreco(el("edit-preco").value),
            quantidade: novaQtd,
            atualizado_em: new Date().toISOString()
          });
          registrarMovimento(uid, { ...produto, nome }, "ajuste", qtdAntes, novaQtd);
          editandoId = null;
          await recarregar();
        } catch (e) {
          btn.disabled = false;
        }
      } else if (acao === "excluir") {
        // Exclusão em dois toques (sem confirm(), que abre o navegador no WebView).
        if (btn.dataset.confirmando !== "1") {
          btn.dataset.confirmando = "1";
          btn.textContent = "Toque de novo para excluir";
          setTimeout(() => {
            btn.dataset.confirmando = "";
            btn.textContent = "Excluir";
          }, 3000);
          return;
        }
        btn.disabled = true;
        try {
          await deleteDoc(ref);
          await recarregar();
        } catch (e) {
          btn.disabled = false;
        }
      }
    };
  });
}

async function recarregar() {
  await carregar();
  renderizar();
}

export async function initEstoque(user) {
  uid = user.uid;
  editandoId = null;
  el("aba-estoque").innerHTML = `<p class="aviso-vazio">Carregando estoque...</p>`;
  try {
    await recarregar();
  } catch (e) {
    el("aba-estoque").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar o estoque. Verifique a internet e abra a aba de novo.</p>`;
  }
}
