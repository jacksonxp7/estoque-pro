// Estoque Pro — ponto de entrada: login + navegação entre abas.
// Navegação toda dentro da página (sem recarregar nem abrir
// navegador), para funcionar no WebView do celular.
import { initAuth } from "./auth.js";
import { initInicio } from "./inicio.js";
import { initEstoque } from "./estoque.js";
import { initValidades, sairValidades } from "./validades.js";
import { initLayout } from "./layout.js";
import { initChat } from "./chat.js";
import { initPerfil } from "./perfil.js";
import { initConfigs, sairConfigs } from "./configs.js";
import { registrarNavegacao } from "./navegacao.js";
import { aplicarTemaSalvoNoAparelho, carregarPreferencias } from "./preferencias.js";
import { agendarNotificacoesValidades } from "./notificacoes.js";
import { el } from "./utils.js";

const ABAS = {
  inicio: initInicio,
  estoque: initEstoque,
  validades: initValidades,
  layout: initLayout,
  chat: initChat,
  perfil: initPerfil,
  configs: initConfigs
};

let usuarioLogado = null;
let abaAtual = "inicio";

function mostrarAba(nome, opcoes = {}) {
  if (abaAtual === "configs" && nome !== "configs") sairConfigs();
  if (abaAtual === "validades" && nome !== "validades") sairValidades();
  abaAtual = nome;
  for (const chave of Object.keys(ABAS)) {
    document.getElementById("aba-" + chave)
      .classList.toggle("oculto", chave !== nome);
  }
  document.querySelectorAll(".menu-btn").forEach(btn => {
    btn.classList.toggle("ativo", btn.dataset.aba === nome);
  });
  el("conteudo").scrollTop = 0;
  if (usuarioLogado) ABAS[nome](usuarioLogado, opcoes);
}

registrarNavegacao(mostrarAba);

document.querySelectorAll(".menu-btn").forEach(btn => {
  btn.onclick = () => mostrarAba(btn.dataset.aba);
});

// Tema do aparelho já na tela de login.
aplicarTemaSalvoNoAparelho();

initAuth(
  async user => {
    usuarioLogado = user;
    const primeiroNome = (user.displayName || user.email.split("@")[0]).split(" ")[0];
    el("topo-saudacao").textContent = `Olá, ${primeiroNome}!`;
    await carregarPreferencias(user.uid);
    mostrarAba(abaAtual);
    // Avisos de validade no celular (só no APK; no site não faz nada).
    agendarNotificacoesValidades(user.uid);
  },
  () => {
    usuarioLogado = null;
    sairConfigs();
    sairValidades();
  }
);
