// Aba Perfil: nome, e-mail, editar nome de exibição e sair.
import { updateProfile } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import { sair } from "./auth.js";
import { el, escaparHtml, mostrarStatus } from "./utils.js";

export function initPerfil(user) {
  const nome = user.displayName || user.email.split("@")[0];
  const inicial = nome.trim().charAt(0).toUpperCase() || "?";
  el("aba-perfil").innerHTML = `
    <h2 class="aba-titulo">Perfil</h2>
    <p class="aba-subtitulo">Sua conta no Estoque Pro.</p>
    <div class="card">
      <div class="perfil-avatar">${escaparHtml(inicial)}</div>
      <p class="perfil-nome">${escaparHtml(nome)}</p>
      <p class="perfil-email">${escaparHtml(user.email)}</p>
    </div>
    <div class="card">
      <h3>Editar nome</h3>
      <input id="perfil-nome" class="campo" value="${escaparHtml(nome)}"
             placeholder="Seu nome">
      <button id="btn-salvar-perfil" class="btn-principal" type="button">Salvar nome</button>
      <p id="perfil-status" class="status-msg"></p>
    </div>
    <button id="btn-sair" class="btn-perigo" type="button">Sair da conta</button>
    <p class="versao-app">Estoque Pro v1.1</p>`;

  el("btn-salvar-perfil").onclick = async () => {
    const novoNome = el("perfil-nome").value.trim();
    const status = el("perfil-status");
    if (!novoNome) {
      mostrarStatus(status, "Digite um nome.", "erro");
      return;
    }
    const btn = el("btn-salvar-perfil");
    btn.disabled = true;
    try {
      await updateProfile(user, { displayName: novoNome });
      await setDoc(doc(db, "users", user.uid), { nome: novoNome }, { merge: true });
      el("topo-usuario").textContent = novoNome;
      el("topo-saudacao").textContent = `Olá, ${novoNome.split(" ")[0]}!`;
      initPerfil(user);
      mostrarStatus(el("perfil-status"), "Nome salvo.", "ok");
    } catch (e) {
      btn.disabled = false;
      mostrarStatus(status, "Não deu para salvar. Tente de novo.", "erro");
    }
  };

  el("btn-sair").onclick = () => sair();
}
