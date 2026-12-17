// Leitura de código de barras pela câmera (html5-qrcode via CDN)
// e consulta do produto pelo EAN na Open Food Facts (gratuita).
//
// Limites conhecidos:
// - A câmera exige permissão e HTTPS; dentro de alguns WebViews
//   ela pode não abrir — por isso o campo manual de EAN fica
//   sempre visível como plano B.
// - A Open Food Facts é forte em alimentos, mas nem todo produto
//   brasileiro está lá. Sem resultado, o usuário digita na mão.

let scanner = null;
let escaneando = false;

export function scannerDisponivel() {
  return typeof window.Html5Qrcode !== "undefined";
}

// Inicia a câmera no elemento de id `areaId`.
// aoLer(ean) é chamado uma única vez com o código lido.
// aoErro(mensagem) recebe texto pronto para mostrar ao usuário.
export async function iniciarScanner(areaId, aoLer, aoErro) {
  if (!scannerDisponivel()) {
    aoErro("Leitor de câmera não carregou. Digite o código de barras no campo abaixo.");
    return;
  }
  await pararScanner();
  try {
    scanner = new window.Html5Qrcode(areaId, { verbose: false });
    escaneando = true;
    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 260, height: 160 } },
      async codigo => {
        if (!escaneando) return;
        escaneando = false;
        await pararScanner();
        aoLer(String(codigo).replace(/\D/g, ""));
      },
      () => { /* quadros sem código: ignorar */ }
    );
  } catch (erro) {
    escaneando = false;
    const texto = String(erro?.message || erro || "");
    if (/permission|denied|notallowed/i.test(texto)) {
      aoErro("Permissão da câmera negada. Libere a câmera nas configurações do aparelho ou digite o código abaixo.");
    } else if (/notfound|no camera|devices/i.test(texto)) {
      aoErro("Nenhuma câmera encontrada neste aparelho. Digite o código de barras abaixo.");
    } else {
      aoErro("Não deu para abrir a câmera aqui. Digite o código de barras abaixo.");
    }
  }
}

export async function pararScanner() {
  escaneando = false;
  if (scanner) {
    try { await scanner.stop(); } catch (e) { /* já parado */ }
    try { scanner.clear(); } catch (e) { /* ok */ }
    scanner = null;
  }
}

// Consulta o EAN na Open Food Facts.
// Retorna { nome, marca, foto } ou null se não encontrar / falhar.
export async function consultarEan(ean) {
  const codigo = String(ean || "").replace(/\D/g, "");
  if (!codigo) return null;
  try {
    const resp = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${codigo}.json` +
      `?fields=product_name,product_name_pt,brands,image_front_url`
    );
    if (!resp.ok) return null;
    const dados = await resp.json();
    if (dados.status !== 1 || !dados.product) return null;
    const p = dados.product;
    const nome = (p.product_name_pt || p.product_name || "").trim();
    const marca = String(p.brands || "").split(",")[0].trim();
    if (!nome && !marca) return null;
    return { nome, marca, foto: p.image_front_url || "" };
  } catch (e) {
    return null;
  }
}
