// Aba Início (dashboard): resumo do estoque, validades
// vencendo, estoque baixo, últimas movimentações e ações rápidas.
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import {
  el, escaparHtml, formatarPreco, diasAte, textoPrazo, dataBR,
  gerarRelatorioEstoque, copiarTexto, mostrarStatus
} from "./utils.js";
import { ICONES, estadoVazio } from "./icones.js";
import { irParaAba } from "./navegacao.js";
import { getEstoqueMinimo } from "./preferencias.js";
import { listarMovimentos } from "./movimentos.js";

let uid = null;
let marcas = [];
let produtos = [];

function saudacao() {
  const hora = new Date().getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

function fotoMini(p) {
  return p.foto
    ? `<img class="mini-foto" src="${escaparHtml(p.foto)}" alt="" loading="lazy">`
    : `<div class="mini-foto-vazia">${ICONES.caixa}</div>`;
}

function linhaValidade(v) {
  const dias = diasAte(v.dataValidade);
  const classe = dias < 0 ? "vencido" : dias <= 7 ? "urgente" : "";
  return `
  <div class="resumo-linha">
    ${fotoMini(v)}
    <div class="resumo-linha-info">
      <p class="resumo-linha-nome">${escaparHtml(v.produtoNome || "Sem nome")}</p>
      <p class="resumo-linha-detalhe">${dataBR(v.dataValidade)} • ${v.quantidade ?? 0} un.</p>
    </div>
    <span class="validade-badge ${classe}">${textoPrazo(dias)}</span>
  </div>`;
}

function linhaEstoqueBaixo(p) {
  return `
  <div class="resumo-linha">
    ${fotoMini(p)}
    <div class="resumo-linha-info">
      <p class="resumo-linha-nome">${escaparHtml(p.nome || "Sem nome")}</p>
      <p class="resumo-linha-detalhe">${formatarPreco(p.preco)}</p>
    </div>
    <span class="badge-baixo">${p.quantidade ?? 0} un.</span>
  </div>`;
}

function linhaMovimento(m) {
  const sinal = m.delta > 0 ? "+" : "";
  const classe = m.tipo === "entrada" ? "mov-entrada"
    : m.tipo === "saida" ? "mov-saida" : "mov-ajuste";
  const rotulo = m.tipo === "entrada" ? "Entrada"
    : m.tipo === "saida" ? "Saída" : "Ajuste";
  const quando = m.criado_em
    ? new Date(m.criado_em).toLocaleString("pt-BR",
        { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "";
  return `
  <div class="resumo-linha">
    <div class="resumo-linha-info">
      <p class="resumo-linha-nome">${escaparHtml(m.nome || "Produto")}</p>
      <p class="resumo-linha-detalhe">${rotulo} • ${quando} • ficou ${m.qtdDepois ?? "—"} un.</p>
    </div>
    <span class="mov-delta ${classe}">${sinal}${m.delta}</span>
  </div>`;
}

async function renderizar(user) {
  const container = el("aba-inicio");
  const minimo = getEstoqueMinimo();
  const primeiroNome = (user.displayName || user.email.split("@")[0]).split(" ")[0];

  const [marcasSnap, produtosSnap, valSnap, movimentos] = await Promise.all([
    getDocs(collection(db, "users", uid, "brands")),
    getDocs(collection(db, "users", uid, "products")),
    getDocs(collection(db, "users", uid, "validities")),
    listarMovimentos(uid, 8)
  ]);
  marcas = marcasSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.ordem ?? 999) - (b.ordem ?? 999) ||
                    String(a.nome).localeCompare(String(b.nome)));
  produtos = produtosSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const validades = valSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(a.dataValidade).localeCompare(String(b.dataValidade)));

  const totalUnidades = produtos.reduce((s, p) => s + (p.quantidade ?? 0), 0);
  const valorEstoque = produtos.reduce(
    (s, p) => s + (p.quantidade ?? 0) * (Number(p.preco) || 0), 0);
  const vencendo = validades.filter(v => diasAte(v.dataValidade) <= 7);
  const estoqueBaixo = produtos
    .filter(p => (p.quantidade ?? 0) <= minimo)
    .sort((a, b) => (a.quantidade ?? 0) - (b.quantidade ?? 0));

  container.innerHTML = `
    <div class="inicio-saudacao">
      <h2>${saudacao()}, ${escaparHtml(primeiroNome)}!</h2>
      <p>Aqui está o resumo do seu estoque.</p>
    </div>

    <div class="acoes-rapidas">
      <button type="button" class="acao-rapida" data-acao-rapida="escanear">
        <span class="acao-rapida-icone">${ICONES.codigoBarras}</span>Escanear produto
      </button>
      <button type="button" class="acao-rapida" data-acao-rapida="nova-validade">
        <span class="acao-rapida-icone">${ICONES.calendario}</span>Nova validade
      </button>
      <button type="button" class="acao-rapida" data-acao-rapida="ver-estoque">
        <span class="acao-rapida-icone">${ICONES.caixa}</span>Ver estoque
      </button>
    </div>

    <div class="resumo-grade">
      <div class="resumo-card">
        <span class="resumo-icone">${ICONES.lista}</span>
        <strong>${produtos.length}</strong>
        <span>${produtos.length === 1 ? "produto" : "produtos"}</span>
      </div>
      <div class="resumo-card">
        <span class="resumo-icone">${ICONES.caixa}</span>
        <strong>${totalUnidades}</strong>
        <span>unidades em estoque</span>
      </div>
      <div class="resumo-card destaque">
        <span class="resumo-icone">${ICONES.dinheiro}</span>
        <strong>${formatarPreco(valorEstoque)}</strong>
        <span>valor em estoque</span>
      </div>
      <div class="resumo-card ${vencendo.length ? "atencao" : ""}">
        <span class="resumo-icone">${ICONES.alerta}</span>
        <strong>${vencendo.length}</strong>
        <span>vencendo em 7 dias</span>
      </div>
    </div>

    ${!produtos.length ? estadoVazio(
      ICONES.caixa,
      "Seu estoque está vazio",
      "Escaneie o código de barras do primeiro produto e o app preenche nome, marca e foto para você.",
      { rotulo: "Escanear primeiro produto", atributos: 'data-acao-rapida="escanear"' }
    ) : ""}

    <div class="card">
      <h3 class="secao-titulo">${ICONES.calendario} Validades vencendo</h3>
      ${vencendo.length
        ? vencendo.slice(0, 5).map(linhaValidade).join("") +
          (vencendo.length > 5
            ? `<button type="button" class="btn-link" data-acao-rapida="ver-validades">Ver todas (${vencendo.length})</button>`
            : "")
        : `<p class="resumo-vazio">Nada vencendo nos próximos 7 dias. 🎉</p>`}
    </div>

    <div class="card">
      <h3 class="secao-titulo">${ICONES.alerta} Estoque baixo <span class="secao-sub">(até ${minimo} un.)</span></h3>
      ${estoqueBaixo.length
        ? estoqueBaixo.slice(0, 5).map(linhaEstoqueBaixo).join("") +
          (estoqueBaixo.length > 5
            ? `<button type="button" class="btn-link" data-acao-rapida="ver-estoque">Ver no estoque (${estoqueBaixo.length})</button>`
            : "")
        : `<p class="resumo-vazio">Nenhum produto com estoque baixo.</p>`}
    </div>

    <div class="card">
      <h3 class="secao-titulo">${ICONES.relogio} Últimas movimentações</h3>
      ${movimentos.length
        ? movimentos.map(linhaMovimento).join("")
        : `<p class="resumo-vazio">Quando você mudar quantidades no Estoque, o histórico aparece aqui.</p>`}
    </div>

    <button id="btn-relatorio-inicio" class="btn-secundario" type="button">
      📋 Copiar relatório do estoque
    </button>
    <p id="relatorio-inicio-status" class="status-msg"></p>`;

  container.querySelectorAll("[data-acao-rapida]").forEach(btn => {
    btn.onclick = () => {
      const acao = btn.dataset.acaoRapida;
      if (acao === "escanear") irParaAba("configs", { acao: "escanear" });
      else if (acao === "nova-validade") irParaAba("validades", { acao: "nova-validade" });
      else if (acao === "ver-validades") irParaAba("validades");
      else irParaAba("estoque");
    };
  });

  el("btn-relatorio-inicio").onclick = async () => {
    const status = el("relatorio-inicio-status");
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

export async function initInicio(user) {
  uid = user.uid;
  el("aba-inicio").innerHTML = `<p class="aviso-vazio">Carregando resumo...</p>`;
  try {
    await renderizar(user);
  } catch (e) {
    el("aba-inicio").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar o resumo. Verifique a internet e abra a aba de novo.</p>`;
  }
}
