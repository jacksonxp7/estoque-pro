// Login / cadastro / logout com Firebase Auth (e-mail e senha).
// Tudo dentro da página: sem confirm(), sem recarregar, sem abrir
// navegador — funciona no WebView do celular.
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { auth, db, firebaseConfigurado } from "./firebase.js";
import { el, mostrarStatus } from "./utils.js";

let modoCadastro = false;

function traduzirErroAuth(erro) {
  const codigo = erro?.code || "";
  if (codigo.includes("invalid-email")) return "E-mail inválido.";
  if (codigo.includes("user-not-found") || codigo.includes("wrong-password") ||
      codigo.includes("invalid-credential")) return "E-mail ou senha incorretos.";
  if (codigo.includes("email-already-in-use")) return "Esse e-mail já tem conta. Toque em Entrar.";
  if (codigo.includes("weak-password")) return "Senha fraca: use pelo menos 6 caracteres.";
  if (codigo.includes("network")) return "Sem internet. Verifique a conexão e tente de novo.";
  if (codigo.includes("operation-not-allowed")) {
    return "Login por e-mail/senha não está ativado no Firebase (Authentication > Sign-in method).";
  }
  return "Não deu para entrar. Tente de novo.";
}

async function garantirDocUsuario(user, nomeInformado = "") {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref).catch(() => null);
  if (!snap || !snap.exists()) {
    await setDoc(ref, {
      nome: nomeInformado || user.displayName || user.email.split("@")[0],
      email: user.email,
      criado_em: new Date().toISOString()
    });
  }
}

// Liga a tela de login. Chama aoEntrar(user) quando há sessão e
// aoSair() quando a sessão termina.
export function initAuth(aoEntrar, aoSair) {
  const status = el("login-status");

  if (!firebaseConfigurado) {
    mostrarStatus(status,
      "Firebase ainda não configurado: cole a configuração do projeto novo em js/firebase.js (veja o README).",
      "erro");
  }

  el("btn-alternar-login").onclick = () => {
    modoCadastro = !modoCadastro;
    el("login-nome-wrap").classList.toggle("oculto", !modoCadastro);
    el("btn-entrar").classList.toggle("oculto", modoCadastro);
    el("btn-cadastrar").classList.toggle("oculto", !modoCadastro);
    el("btn-alternar-login").textContent = modoCadastro
      ? "Já tenho conta" : "Ainda não tenho conta";
    mostrarStatus(status, "");
  };

  el("btn-entrar").onclick = async () => {
    const email = el("login-email").value.trim();
    const senha = el("login-senha").value;
    if (!email || !senha) {
      mostrarStatus(status, "Preencha e-mail e senha.", "erro");
      return;
    }
    el("btn-entrar").disabled = true;
    mostrarStatus(status, "Entrando...");
    try {
      const cred = await signInWithEmailAndPassword(auth, email, senha);
      await garantirDocUsuario(cred.user);
    } catch (erro) {
      mostrarStatus(status, traduzirErroAuth(erro), "erro");
    } finally {
      el("btn-entrar").disabled = false;
    }
  };

  el("btn-cadastrar").onclick = async () => {
    const nome = el("login-nome").value.trim();
    const email = el("login-email").value.trim();
    const senha = el("login-senha").value;
    if (!nome || !email || !senha) {
      mostrarStatus(status, "Preencha nome, e-mail e senha.", "erro");
      return;
    }
    el("btn-cadastrar").disabled = true;
    mostrarStatus(status, "Criando conta...");
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);
      await updateProfile(cred.user, { displayName: nome }).catch(() => {});
      await garantirDocUsuario(cred.user, nome);
    } catch (erro) {
      mostrarStatus(status, traduzirErroAuth(erro), "erro");
    } finally {
      el("btn-cadastrar").disabled = false;
    }
  };

  onAuthStateChanged(auth, user => {
    if (user) {
      el("tela-login").classList.add("oculto");
      el("app").classList.remove("oculto");
      el("topo-usuario").textContent = user.displayName || user.email;
      aoEntrar(user);
    } else {
      el("app").classList.add("oculto");
      el("tela-login").classList.remove("oculto");
      aoSair();
    }
  });
}

export async function sair() {
  await signOut(auth).catch(() => {});
}

export function usuarioAtual() {
  return auth.currentUser;
}
