// Estoque Pro — ponto de entrada: login + navegação entre abas.
// Navegação toda dentro da página (sem recarregar nem abrir
// navegador), para funcionar no WebView do celular.
import { initAuth } from "./auth.js";
import { initEstoque } from "./estoque.js";
import { initValidades } from "./validades.js";
import { initLayout } from "./layout.js";
import { initChat } from "./chat.js";
import { initPerfil } from "./perfil.js";
import { initConfigs, sairConfigs } from "./configs.js";

const ABAS = {
  estoque: initEstoque,
  validades: initValidades,
  layout: initLayout,
  chat: initChat,
  perfil: initPerfil,
  configs: initConfigs
};

let usuarioLogado = null;
let abaAtual = "estoque";

function mostrarAba(nome) {
  if (abaAtual === "configs" && nome !== "configs") sairConfigs();
  abaAtual = nome;
  for (const chave of Object.keys(ABAS)) {
    document.getElementById("aba-" + chave)
      .classList.toggle("oculto", chave !== nome);
  }
  document.querySelectorAll(".menu-btn").forEach(btn => {
    btn.classList.toggle("ativo", btn.dataset.aba === nome);
  });
  if (usuarioLogado) ABAS[nome](usuarioLogado);
}

document.querySelectorAll(".menu-btn").forEach(btn => {
  btn.onclick = () => mostrarAba(btn.dataset.aba);
});

initAuth(
  user => {
    usuarioLogado = user;
    mostrarAba(abaAtual);
  },
  () => {
    usuarioLogado = null;
    sairConfigs();
  }
);
