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
