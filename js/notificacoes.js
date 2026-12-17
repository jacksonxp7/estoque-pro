// Notificações locais de validade (somente no app Android via
// Capacitor, plugin @capacitor/local-notifications).
//
// No site/PWA o plugin não existe e este módulo não faz nada —
// nenhum erro, nenhuma quebra. No APK, agenda para cada
// validade ainda não vencida:
// - aviso 3 dias antes do vencimento, às 8h;
// - aviso no dia do vencimento, às 8h.
// É chamado ao entrar no app e sempre que as validades mudam;
// os avisos antigos do app são cancelados e reagendados.
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { db } from "./firebase.js";

// Faixa de IDs reservada aos avisos de validade deste app.
const ID_BASE = 100000;
const ID_LIMITE = 200000;

function pluginNotificacoes() {
  const cap = window.Capacitor;
  const plugin = cap?.Plugins?.LocalNotifications;
  return plugin && typeof plugin.schedule === "function" ? plugin : null;
}

// ID numérico estável a partir do id do documento da validade.
function idNotificacao(docId, tipo) {
  let hash = 0;
  const texto = String(docId);
  for (let i = 0; i < texto.length; i++) {
    hash = (hash * 31 + texto.charCodeAt(i)) >>> 0;
  }
  return ID_BASE + (hash % 40000) * 2 + tipo; // tipo: 0 = 3 dias antes, 1 = no dia
}

function dataAviso(dataValidade, diasAntes) {
  const data = new Date(dataValidade + "T08:00:00");
  data.setDate(data.getDate() - diasAntes);
  return data;
}

export async function agendarNotificacoesValidades(uid) {
  const plugin = pluginNotificacoes();
  if (!plugin || !uid) return { agendadas: 0, motivo: "sem-plugin" };

  try {
    const permissao = await plugin.requestPermissions();
    if (permissao?.display !== "granted") {
      return { agendadas: 0, motivo: "sem-permissao" };
    }

    // Cancela os avisos antigos deste app para não duplicar.
    const pendentes = await plugin.getPending().catch(() => null);
    const antigas = (pendentes?.notifications || [])
      .filter(n => n.id >= ID_BASE && n.id < ID_LIMITE);
    if (antigas.length) {
      await plugin.cancel({ notifications: antigas.map(n => ({ id: n.id })) })
        .catch(() => {});
    }

    const snap = await getDocs(collection(db, "users", uid, "validities"));
    const agora = new Date();
    const notificacoes = [];

    for (const docSnap of snap.docs) {
      const v = docSnap.data();
      if (!v.dataValidade) continue;
      const nome = v.produtoNome || "Produto";
      const qtd = v.quantidade ?? 0;

      const tresDias = dataAviso(v.dataValidade, 3);
      if (tresDias > agora) {
        notificacoes.push({
          id: idNotificacao(docSnap.id, 0),
          title: "Validade chegando",
          body: `${nome} vence em 3 dias (${qtd} un.). Confira o estoque.`,
          schedule: { at: tresDias }
        });
      }
      const noDia = dataAviso(v.dataValidade, 0);
      if (noDia > agora) {
        notificacoes.push({
          id: idNotificacao(docSnap.id, 1),
          title: "Vence hoje",
          body: `${nome} vence hoje (${qtd} un.).`,
          schedule: { at: noDia }
        });
      }
    }

    if (notificacoes.length) {
      await plugin.schedule({ notifications: notificacoes });
    }
    return { agendadas: notificacoes.length, motivo: "ok" };
  } catch (e) {
    return { agendadas: 0, motivo: "erro" };
  }
}
