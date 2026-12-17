// Utilidades compartilhadas do Estoque Pro.

export const el = id => document.getElementById(id);

export function escaparHtml(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function formatarPreco(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// "12,50" ou "12.50" -> 12.5 ; vazio/inválido -> 0
export function lerPreco(texto) {
  const n = Number(String(texto ?? "").trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function slugMarca(nome) {
  return String(nome || "")
    .trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "marca";
}

export function mostrarStatus(elemento, texto, tipo = "") {
  if (!elemento) return;
  elemento.textContent = texto;
  elemento.className = "status-msg" + (tipo ? " " + tipo : "");
}

// Dias de hoje até a data (AAAA-MM-DD). Negativo = já passou.
export function diasAte(dataISO) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const data = new Date(dataISO + "T00:00:00");
  return Math.round((data - hoje) / 86400000);
}

export function textoPrazo(dias) {
  if (dias < 0) return `vencido há ${-dias} ${-dias === 1 ? "dia" : "dias"}`;
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "falta 1 dia";
  return `faltam ${dias} dias`;
}

export function dataBR(dataISO) {
  return new Date(dataISO + "T00:00:00").toLocaleDateString("pt-BR");
}

// Relatório de estoque em texto puro, pronto para colar no
// WhatsApp: marca > produto, quantidade e preço.
export function gerarRelatorioEstoque(marcas, produtos) {
  const hoje = new Date().toLocaleDateString("pt-BR");
  const linhas = [`📦 Relatório de Estoque — ${hoje}`, ""];
  let totalUnidades = 0;
  let totalValor = 0;

  for (const marca of marcas) {
    const itens = produtos
      .filter(p => p.brandId === marca.id)
      .sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
    if (!itens.length) continue;
    linhas.push(`🏷️ ${String(marca.nome).toUpperCase()}`);
    for (const p of itens) {
      const qtd = p.quantidade ?? 0;
      const preco = Number(p.preco) || 0;
      totalUnidades += qtd;
      totalValor += qtd * preco;
      linhas.push(`• ${p.nome || "Sem nome"} — ${qtd} un. — ${formatarPreco(preco)}`);
    }
    linhas.push("");
  }

  linhas.push(`Total: ${totalUnidades} unidades • ${formatarPreco(totalValor)} em estoque`);
  return linhas.join("\n");
}

// Copia texto para a área de transferência com plano B para
// WebViews antigos (textarea + execCommand).
export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (e) {
    try {
      const area = document.createElement("textarea");
      area.value = texto;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch (e2) {
      return false;
    }
  }
}
