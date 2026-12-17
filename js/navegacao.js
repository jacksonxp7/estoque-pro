// Navegação entre abas: o app.js registra a função que troca de
// aba e os módulos chamam irParaAba() (ex.: ações rápidas do
// Início, botões dos estados vazios). Tudo dentro da página.

let trocarAba = null;

export function registrarNavegacao(fn) {
  trocarAba = fn;
}

// opcoes: { acao: "escanear" | "nova-validade" } — a aba de
// destino decide o que fazer com a ação ao abrir.
export function irParaAba(nome, opcoes = {}) {
  if (trocarAba) trocarAba(nome, opcoes);
}
