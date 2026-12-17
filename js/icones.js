// Ícones SVG (traço, cor herdada do texto) usados nos estados
// vazios, ações rápidas e cabeçalhos de seção.
const svg = caminho =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${caminho}</svg>`;

export const ICONES = {
  caixa: svg('<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>'),
  calendario: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  imagem: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
  chat: svg('<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  codigoBarras: svg('<path d="M4 6v12M8 6v12M11 6v12M15 6v12M18 6v12M21 6v12"/>'),
  alerta: svg('<path d="M12 3L2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.5"/>'),
  relogio: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  dinheiro: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>'),
  lista: svg('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
  mais: svg('<path d="M12 5v14M5 12h14"/>')
};

// Estado vazio amigável: ícone + título + texto + botão opcional.
// botao: { rotulo, atributos } — atributos é HTML pronto
// (ex.: 'data-ir-aba="configs" data-acao-aba="escanear"').
export function estadoVazio(icone, titulo, texto, botao = null) {
  return `
  <div class="estado-vazio">
    <div class="estado-vazio-icone">${icone}</div>
    <p class="estado-vazio-titulo">${titulo}</p>
    <p class="estado-vazio-texto">${texto}</p>
    ${botao ? `<button type="button" class="btn-principal estado-vazio-btn" ${botao.atributos || ""}>${botao.rotulo}</button>` : ""}
  </div>`;
}
