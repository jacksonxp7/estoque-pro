// Aba Configurações:
// - adicionar produto/marca por código de barras (câmera ou EAN digitado)
// - gerenciar marcas (adicionar por nome, mostrar/ocultar, excluir)
// - aparência: cor do tema e estoque mínimo do alerta
import {
  collection, getDocs, doc, setDoc, addDoc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import { el, escaparHtml, lerPreco, slugMarca, mostrarStatus } from "./utils.js";
import { iniciarScanner, pararScanner, consultarEan } from "./scanner.js";
import {
  TEMAS, getTema, getEstoqueMinimo, salvarTema, salvarEstoqueMinimo
} from "./preferencias.js";

let uid = null;
let marcas = [];
// Produto aguardando conferência antes de salvar (vindo do scan/EAN).
let produtoPendente = null;

async function carregarMarcas() {
  const snap = await getDocs(collection(db, "users", uid, "brands"));
  marcas = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.ordem ?? 999) - (b.ordem ?? 999) ||
                    String(a.nome).localeCompare(String(b.nome)));
}

// Cria a marca se ainda não existir; devolve o id dela.
async function garantirMarca(nome) {
  const existente = marcas.find(
    m => String(m.nome).trim().toLowerCase() === nome.trim().toLowerCase());
  if (existente) return existente.id;
  const id = slugMarca(nome);
  const ref = doc(db, "users", uid, "brands", id);
  await setDoc(ref, {
    nome: nome.trim(),
    ordem: marcas.length + 1,
    visivel: true
  }, { merge: true });
  await carregarMarcas();
  return id;
}

function renderizar() {
  const container = el("aba-configs");
  container.innerHTML = `
    <h2 class="aba-titulo">Configurações</h2>
    <p class="aba-subtitulo">Produtos, marcas e a cara do seu app.</p>

    <div class="card">
      <h3>📷 Adicionar por código de barras</h3>
      <p style="font-size:13px; opacity:0.85;">
        Escaneie o código do produto ou digite o número dele.
        O app procura nome, marca e foto na internet; se não achar,
        você completa na mão.
      </p>
      <div id="scanner-area" class="scanner-area"></div>
      <button id="btn-escanear" class="btn-principal" type="button">📷 Escanear com a câmera</button>
      <button id="btn-parar-scan" class="btn-secundario oculto" type="button">Parar câmera</button>
      <div class="linha-flex">
        <input id="ean-manual" class="campo" inputmode="numeric"
               placeholder="Código de barras (EAN)">
        <button id="btn-buscar-ean" class="btn-secundario" type="button" style="flex:0 0 110px;">Buscar</button>
      </div>
      <p id="scan-status" class="status-msg"></p>
      <div id="produto-pendente"></div>
    </div>

    <div class="card">
      <h3>📦 Marcas do Estoque</h3>
      <div class="linha-flex">
        <input id="nova-marca" class="campo" placeholder="Nome da marca (ex: Nissin)">
        <button id="btn-add-marca" class="btn-principal" type="button" style="flex:0 0 120px;">＋ Adicionar</button>
      </div>
      <p id="marca-status" class="status-msg"></p>
      <div id="lista-marcas" style="display:flex; flex-direction:column; gap:8px;">
        ${marcas.length ? marcas.map(m => `
          <div class="marca-config-item" data-marca="${m.id}">
            <span class="marca-config-nome">${escaparHtml(String(m.nome).toUpperCase())}</span>
            <input type="checkbox" class="check-visivel" ${m.visivel !== false ? "checked" : ""}
                   title="Mostrar no Estoque">
            <button type="button" class="btn-mini excluir" data-acao="excluir-marca">Excluir</button>
          </div>`).join("")
        : `<p class="status-msg">Nenhuma marca ainda. Adicione a primeira acima ou escaneie um produto.</p>`}
      </div>
    </div>

    <div class="card">
      <h3>🎨 Aparência</h3>
      <p style="font-size:13px; opacity:0.85;">Escolha a cor do aplicativo:</p>
      <div class="temas-grade">
        ${TEMAS.map(t => `
          <button type="button" class="tema-opcao ${getTema() === t.id ? "selecionado" : ""}"
                  data-tema="${t.id}" aria-label="Tema ${t.nome}">
            <span class="tema-bolinha" style="background: linear-gradient(135deg, ${t.secundaria}, ${t.destaque});"></span>
            ${t.nome}
          </button>`).join("")}
      </div>
      <label>Estoque mínimo para alerta (unidades)</label>
      <div class="linha-flex">
        <input id="estoque-minimo" class="campo" inputmode="numeric" type="number" min="0"
               value="${getEstoqueMinimo()}">
        <button id="btn-salvar-minimo" class="btn-principal" type="button" style="flex:0 0 120px;">Salvar</button>
      </div>
      <p style="font-size:13px; opacity:0.85;">
        Produtos com quantidade igual ou menor que esse número
        ganham o selo "Estoque baixo" e aparecem no Início.
      </p>
      <p id="aparencia-status" class="status-msg"></p>
    </div>

    <p class="versao-app">Estoque Pro v1.1</p>`;

  ligarScanner();
  ligarMarcas();
  ligarAparencia();
  if (produtoPendente) renderizarPendente();
}

function ligarAparencia() {
  el("aba-configs").querySelectorAll("[data-tema]").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.tema;
      el("aba-configs").querySelectorAll("[data-tema]").forEach(b =>
        b.classList.toggle("selecionado", b.dataset.tema === id));
      try {
        await salvarTema(uid, id);
        mostrarStatus(el("aparencia-status"), "Cor do aplicativo salva.", "ok");
      } catch (e) {
        mostrarStatus(el("aparencia-status"),
          "A cor mudou aqui, mas não deu para salvar na conta.", "erro");
      }
    };
  });

  el("btn-salvar-minimo").onclick = async () => {
    const btn = el("btn-salvar-minimo");
    btn.disabled = true;
    try {
      const minimo = await salvarEstoqueMinimo(uid, el("estoque-minimo").value);
      el("estoque-minimo").value = minimo;
      mostrarStatus(el("aparencia-status"),
        `Estoque mínimo salvo: alerta com ${minimo} un. ou menos.`, "ok");
    } catch (e) {
      mostrarStatus(el("aparencia-status"), "Não deu para salvar. Tente de novo.", "erro");
    } finally {
      btn.disabled = false;
    }
  };
}

function ligarScanner() {
  const status = el("scan-status");

  el("btn-escanear").onclick = async () => {
    el("btn-escanear").classList.add("oculto");
    el("btn-parar-scan").classList.remove("oculto");
    mostrarStatus(status, "Abrindo a câmera... aponte para o código de barras.");
    await iniciarScanner("scanner-area",
      ean => {
        el("ean-manual").value = ean;
        el("btn-escanear").classList.remove("oculto");
        el("btn-parar-scan").classList.add("oculto");
        buscarEan(ean);
      },
      mensagem => {
        el("btn-escanear").classList.remove("oculto");
        el("btn-parar-scan").classList.add("oculto");
        mostrarStatus(status, mensagem, "erro");
      });
  };

  el("btn-parar-scan").onclick = async () => {
    await pararScanner();
    el("btn-escanear").classList.remove("oculto");
    el("btn-parar-scan").classList.add("oculto");
    mostrarStatus(status, "");
  };

  el("btn-buscar-ean").onclick = () => {
    const ean = el("ean-manual").value.replace(/\D/g, "");
    if (!ean) {
      mostrarStatus(status, "Digite o código de barras primeiro.", "erro");
      return;
    }
    buscarEan(ean);
  };
}

async function buscarEan(ean) {
  const status = el("scan-status");
  mostrarStatus(status, `Procurando o produto ${ean} na internet...`);
  const achado = await consultarEan(ean);
  produtoPendente = {
    ean,
    nome: achado?.nome || "",
    marca: achado?.marca || "",
    foto: achado?.foto || ""
  };
  if (achado) {
    mostrarStatus(status, "Produto encontrado! Confira os dados e salve.", "ok");
  } else {
    mostrarStatus(status,
      "Produto não encontrado na base. Preencha nome e marca na mão e salve.", "erro");
  }
  renderizarPendente();
}

function renderizarPendente() {
  const area = el("produto-pendente");
  if (!area || !produtoPendente) return;
  const p = produtoPendente;
  area.innerHTML = `
    <div class="produto-encontrado">
      ${p.foto ? `<img src="${escaparHtml(p.foto)}" alt="">` : `<span style="font-size:30px;">📦</span>`}
      <div style="flex:1; min-width:0;">
        <strong style="font-size:14px;">${escaparHtml(p.nome || "Produto novo")}</strong><br>
        <span style="font-size:12px; opacity:0.8;">EAN ${escaparHtml(p.ean)}</span>
      </div>
    </div>
    <label>Nome do produto</label>
    <input id="pend-nome" class="campo" value="${escaparHtml(p.nome)}" placeholder="Ex: Lamen Galinha Caipira 85g">
    <label>Marca</label>
    <input id="pend-marca" class="campo" value="${escaparHtml(p.marca)}" placeholder="Ex: Nissin" list="marcas-existentes">
    <datalist id="marcas-existentes">
      ${marcas.map(m => `<option value="${escaparHtml(m.nome)}">`).join("")}
    </datalist>
    <div class="linha-flex">
      <div>
        <label>Preço (R$)</label>
        <input id="pend-preco" class="campo" inputmode="decimal" placeholder="0,00">
      </div>
      <div>
        <label>Quantidade</label>
        <input id="pend-qtd" class="campo" inputmode="numeric" type="number" min="0" value="0">
      </div>
    </div>
    <button id="btn-salvar-produto" class="btn-principal" type="button">Salvar no Estoque</button>
    <button id="btn-cancelar-produto" class="btn-link" type="button">Cancelar</button>`;

  el("btn-cancelar-produto").onclick = () => {
    produtoPendente = null;
    area.innerHTML = "";
    mostrarStatus(el("scan-status"), "");
  };

  el("btn-salvar-produto").onclick = async () => {
    const nome = el("pend-nome").value.trim();
    const marcaNome = el("pend-marca").value.trim();
    const status = el("scan-status");
    if (!nome || !marcaNome) {
      mostrarStatus(status, "Preencha nome do produto e marca para salvar.", "erro");
      return;
    }
    const btn = el("btn-salvar-produto");
    btn.disabled = true;
    try {
      const brandId = await garantirMarca(marcaNome);
      await addDoc(collection(db, "users", uid, "products"), {
        brandId,
        nome,
        ean: produtoPendente.ean,
        foto: produtoPendente.foto || "",
        preco: lerPreco(el("pend-preco").value),
        quantidade: Math.max(0, parseInt(el("pend-qtd").value, 10) || 0),
        atualizado_em: new Date().toISOString()
      });
      produtoPendente = null;
      el("ean-manual").value = "";
      renderizar();
      mostrarStatus(el("scan-status"),
        `"${nome}" salvo no Estoque, na marca ${marcaNome}.`, "ok");
    } catch (e) {
      btn.disabled = false;
      mostrarStatus(status, "Não deu para salvar. Verifique a internet e tente de novo.", "erro");
    }
  };
}

function ligarMarcas() {
  el("btn-add-marca").onclick = async () => {
    const nome = el("nova-marca").value.trim();
    const status = el("marca-status");
    if (!nome) {
      mostrarStatus(status, "Digite o nome da marca.", "erro");
      return;
    }
    if (marcas.some(m => String(m.nome).trim().toLowerCase() === nome.toLowerCase())) {
      mostrarStatus(status, "Essa marca já existe.", "erro");
      return;
    }
    try {
      await garantirMarca(nome);
      renderizar();
      mostrarStatus(el("marca-status"), `Marca "${nome}" adicionada.`, "ok");
    } catch (e) {
      mostrarStatus(status, "Não deu para adicionar. Tente de novo.", "erro");
    }
  };

  el("lista-marcas").querySelectorAll(".marca-config-item").forEach(item => {
    const marcaId = item.dataset.marca;

    item.querySelector(".check-visivel").onchange = async evento => {
      const visivel = evento.target.checked;
      const marca = marcas.find(m => m.id === marcaId);
      if (marca) marca.visivel = visivel;
      updateDoc(doc(db, "users", uid, "brands", marcaId), { visivel })
        .catch(() => initConfigs({ uid }));
    };

    const btnExcluir = item.querySelector("[data-acao='excluir-marca']");
    btnExcluir.onclick = async () => {
      // Dois toques para confirmar (sem confirm()).
      if (btnExcluir.dataset.confirmando !== "1") {
        btnExcluir.dataset.confirmando = "1";
        btnExcluir.textContent = "Excluir marca e produtos?";
        setTimeout(() => {
          btnExcluir.dataset.confirmando = "";
          btnExcluir.textContent = "Excluir";
        }, 3000);
        return;
      }
      btnExcluir.disabled = true;
      try {
        const produtosSnap = await getDocs(collection(db, "users", uid, "products"));
        for (const p of produtosSnap.docs) {
          if (p.data().brandId === marcaId) await deleteDoc(p.ref);
        }
        await deleteDoc(doc(db, "users", uid, "brands", marcaId));
        await carregarMarcas();
        renderizar();
        mostrarStatus(el("marca-status"), "Marca excluída.", "ok");
      } catch (e) {
        btnExcluir.disabled = false;
        mostrarStatus(el("marca-status"), "Não deu para excluir. Tente de novo.", "erro");
      }
    };
  });
}

export async function initConfigs(user, opcoes = {}) {
  uid = user.uid;
  el("aba-configs").innerHTML = `<p class="aviso-vazio">Carregando configurações...</p>`;
  try {
    await carregarMarcas();
    renderizar();
    // Ação rápida "Escanear produto" do Início: já abre a câmera.
    if (opcoes.acao === "escanear") el("btn-escanear")?.click();
  } catch (e) {
    el("aba-configs").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar. Verifique a internet e abra a aba de novo.</p>`;
  }
}

export async function sairConfigs() {
  await pararScanner();
}
