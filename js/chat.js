// Aba Chat: conversa geral simples entre os usuários do app
// (coleção chatMessages, últimas 100 mensagens).
import {
  collection, query, orderBy, limit, getDocs, addDoc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import { el, escaparHtml, mostrarStatus } from "./utils.js";
import { ICONES, estadoVazio } from "./icones.js";

let usuario = null;
let mensagens = [];

async function carregar() {
  const q = query(
    collection(db, "chatMessages"),
    orderBy("criado_em", "desc"),
    limit(100)
  );
  const snap = await getDocs(q);
  mensagens = snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
}

function renderizar() {
  const container = el("aba-chat");
  container.innerHTML = `
    <h2 class="aba-titulo">Chat</h2>
    <p class="aba-subtitulo">Conversa com os outros promotores do app.</p>
    <div id="chat-lista">
      ${mensagens.length ? mensagens.map(m => {
        const minha = m.uid === usuario.uid;
        const hora = m.criado_em
          ? new Date(m.criado_em).toLocaleString("pt-BR",
              { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
          : "";
        return `
        <div class="chat-msg${minha ? " minha" : ""}">
          <p class="chat-autor">${escaparHtml(m.nome || "Promotor")}</p>
          <p class="chat-texto">${escaparHtml(m.texto)}</p>
          <p class="chat-hora">${hora}</p>
        </div>`;
      }).join("")
      : estadoVazio(
          ICONES.chat,
          "Nenhuma mensagem ainda",
          "Mande a primeira mensagem para a equipe aqui embaixo."
        )}
    </div>
    <div class="chat-enviar">
      <input id="chat-texto" class="campo" placeholder="Escreva uma mensagem...">
      <button id="btn-enviar-chat" class="btn-principal" type="button">Enviar</button>
    </div>
    <p id="chat-status" class="status-msg"></p>`;

  const lista = el("chat-lista");
  lista.scrollTop = lista.scrollHeight;
  window.scrollTo(0, document.body.scrollHeight);

  const enviar = async () => {
    const texto = el("chat-texto").value.trim();
    if (!texto) return;
    const btn = el("btn-enviar-chat");
    btn.disabled = true;
    try {
      await addDoc(collection(db, "chatMessages"), {
        uid: usuario.uid,
        nome: usuario.displayName || usuario.email.split("@")[0],
        texto,
        criado_em: new Date().toISOString()
      });
      await carregar();
      renderizar();
    } catch (e) {
      btn.disabled = false;
      mostrarStatus(el("chat-status"),
        "Não deu para enviar. Verifique a internet e tente de novo.", "erro");
    }
  };
  el("btn-enviar-chat").onclick = enviar;
  el("chat-texto").onkeydown = evento => {
    if (evento.key === "Enter") enviar();
  };
}

export async function initChat(user) {
  usuario = user;
  el("aba-chat").innerHTML = `<p class="aviso-vazio">Carregando mensagens...</p>`;
  try {
    await carregar();
    renderizar();
  } catch (e) {
    el("aba-chat").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar o chat. Verifique a internet e abra a aba de novo.</p>`;
  }
}
