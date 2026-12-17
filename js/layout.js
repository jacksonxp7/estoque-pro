// Aba Layout: fotos dos pontos/exposições do usuário.
// A foto é comprimida no aparelho (máx. 1024px, JPEG 0.8) e salva
// em base64 no Firestore, com teto de ~900 mil caracteres por doc.
import {
  collection, getDocs, addDoc, deleteDoc, doc
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";
import { el, escaparHtml, mostrarStatus } from "./utils.js";
import { ICONES, estadoVazio } from "./icones.js";

let uid = null;
let fotos = [];

async function carregar() {
  const snap = await getDocs(collection(db, "users", uid, "layoutPhotos"));
  fotos = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
}

// Lê o arquivo, reduz para no máximo 1024px no maior lado e
// devolve JPEG base64. Se ainda ficar grande, reduz a qualidade.
function comprimirFoto(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const escala = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      let qualidade = 0.8;
      let base64 = canvas.toDataURL("image/jpeg", qualidade);
      while (base64.length > 900000 && qualidade > 0.3) {
        qualidade -= 0.15;
        base64 = canvas.toDataURL("image/jpeg", qualidade);
      }
      resolve(base64);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("imagem inválida"));
    };
    img.src = url;
  });
}

function renderizar() {
  const container = el("aba-layout");
  container.innerHTML = `
    <h2 class="aba-titulo">Layout</h2>
    <p class="aba-subtitulo">Fotos dos seus pontos e exposições.</p>
    <div class="card">
      <h3>Adicionar foto do layout</h3>
      <input id="layout-arquivo" class="campo" type="file" accept="image/*">
      <input id="layout-legenda" class="campo" placeholder="Legenda (ex: Ponta de gôndola Nissin)">
      <button id="btn-add-foto" class="btn-principal" type="button">Salvar foto</button>
      <p id="layout-status" class="status-msg"></p>
    </div>
    ${fotos.length ? `
      <div class="layout-grade">
        ${fotos.map(f => `
          <div class="layout-foto" data-foto="${f.id}">
            <img src="${f.fotoBase64}" alt="">
            ${f.legenda ? `<p class="layout-legenda">${escaparHtml(f.legenda)}</p>` : ""}
            <button type="button" class="btn-mini excluir" data-acao="excluir-foto">Excluir</button>
          </div>`).join("")}
      </div>`
    : estadoVazio(
        ICONES.imagem,
        "Nenhuma foto de layout ainda",
        "Tire uma foto do seu ponto e salve aqui para comparar a exposição depois."
      )}`;

  el("btn-add-foto").onclick = async () => {
    const arquivo = el("layout-arquivo").files?.[0];
    const status = el("layout-status");
    if (!arquivo) {
      mostrarStatus(status, "Escolha ou tire uma foto primeiro.", "erro");
      return;
    }
    const btn = el("btn-add-foto");
    btn.disabled = true;
    mostrarStatus(status, "Comprimindo e salvando a foto...");
    try {
      const fotoBase64 = await comprimirFoto(arquivo);
      if (fotoBase64.length > 950000) {
        mostrarStatus(status, "Foto grande demais mesmo comprimida. Tente outra.", "erro");
        btn.disabled = false;
        return;
      }
      await addDoc(collection(db, "users", uid, "layoutPhotos"), {
        fotoBase64,
        legenda: el("layout-legenda").value.trim(),
        criado_em: new Date().toISOString()
      });
      await carregar();
      renderizar();
      mostrarStatus(el("layout-status"), "Foto salva.", "ok");
    } catch (e) {
      btn.disabled = false;
      mostrarStatus(status, "Não deu para salvar a foto. Tente de novo.", "erro");
    }
  };

  container.querySelectorAll("[data-acao='excluir-foto']").forEach(btn => {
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
      const id = btn.closest("[data-foto]").dataset.foto;
      btn.disabled = true;
      try {
        await deleteDoc(doc(db, "users", uid, "layoutPhotos", id));
        await carregar();
        renderizar();
      } catch (e) {
        btn.disabled = false;
      }
    };
  });
}

export async function initLayout(user) {
  uid = user.uid;
  el("aba-layout").innerHTML = `<p class="aviso-vazio">Carregando fotos...</p>`;
  try {
    await carregar();
    renderizar();
  } catch (e) {
    el("aba-layout").innerHTML =
      `<p class="aviso-vazio">Erro ao carregar. Verifique a internet e abra a aba de novo.</p>`;
  }
}
