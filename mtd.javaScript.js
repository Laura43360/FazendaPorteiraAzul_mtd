// Símbolos para cotações (ex.: Yahoo Finance)
const symbolsMap = {
  cafe: "KC=F",   
  soja: "ZS=F",   
  milho: "ZC=F"   
};

// Sazonalidade simulada (média R$/saca por mês)
// Substitua por dados reais (API, CSV ou seu banco)
const sazonalidade = {
  cafe: [980, 1005, 995, 1010, 1025, 1040, 1060, 1085, 1100, 1090, 1070, 1000],
  soja: [130, 135, 140, 142, 145, 150, 155, 160, 158, 152, 148, 140],
  milho: [65, 66, 68, 70, 72, 75, 78, 80, 79, 76, 72, 68]
};
const meses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// Chart.js
let chart;

// Inicialização
document.addEventListener("DOMContentLoaded", () => {
  const produtoEl = document.getElementById("produto");
  const fonteEl = document.getElementById("fontePreco");
  const precoEl = document.getElementById("precoMercado");
  const form = document.getElementById("mtdForm");
  const searchInput = document.getElementById("searchInput");

  // Ajusta comportamento do preço conforme fonte
  fonteEl.addEventListener("change", () => {
    const fonte = fonteEl.value;
    precoEl.disabled = fonte === "api";
    if (fonte === "api") {
      buscarCotacao(produtoEl.value);
    }
  });

  // Tenta buscar cotação quando troca o produto
  produtoEl.addEventListener("change", () => {
    atualizarSazonalidade(produtoEl.value);
    if (fonteEl.value === "api") {
      buscarCotacao(produtoEl.value);
    }
  });

  // Monta gráfico e tabela iniciais
  atualizarSazonalidade(produtoEl.value);

  // Busca inicial se estiver em API
  if (fonteEl.value === "api") {
    buscarCotacao(produtoEl.value);
  }

  // Filtrar tabela
  searchInput.addEventListener("input", filtrarTabela);

  // Submissão do formulário: cálculo e alertas
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    analisarDecisao();
  });
});

// Busca cotação via API (exemplo: Yahoo Finance public endpoint)
async function buscarCotacao(produto) {
  const simbolo = symbolsMap[produto];
  const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(simbolo)}`;

  const precoEl = document.getElementById("precoMercado");
  try {
    const resp = await fetch(url);
    const data = await resp.json();
    const result = data?.quoteResponse?.result?.[0];
    const preco = result?.regularMarketPrice;

    if (typeof preco === "number" && !Number.isNaN(preco)) {
      // Ajuste opcional de conversão caso precise alinhar à unidade "saca" local
      precoEl.value = Number(preco).toFixed(2);
    } else {
      throw new Error("Cotação indisponível");
    }
  } catch (err) {
    // Fallback manual
    precoEl.value = "";
    precoEl.disabled = false;
    showAlertBox("Não foi possível obter a cotação automática. Insira manualmente.", "warning");
  }
}

// Atualiza gráfico e tabela de sazonalidade
function atualizarSazonalidade(produto) {
  const ctx = document.getElementById("seasonChart").getContext("2d");
  const data = sazonalidade[produto];

  // Gráfico
  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: meses,
      datasets: [
        {
          label: "Preço médio sazonal (R$/saca)",
          data,
          borderColor: "#2d8a34",
          backgroundColor: "rgba(45, 138, 52, 0.1)",
          tension: 0.25,
          pointRadius: 3
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: true }
      },
      scales: {
        y: {
          beginAtZero: false
        }
      }
    }
  });

  // Tabela
  const tbody = document.querySelector("#seasonTable tbody");
  tbody.innerHTML = "";
  data.forEach((valor, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${meses[idx]}</td><td>${Number(valor).toFixed(2)}</td>`;
    tbody.appendChild(tr);
  });

  // Limpa alertas
  showAlertBox("", "");
}

// Filtra a tabela de sazonalidade
function filtrarTabela() {
  const filtro = document.getElementById("searchInput").value.toLowerCase();
  const rows = document.querySelectorAll("#seasonTable tbody tr");
  rows.forEach((row) => {
    const texto = row.textContent.toLowerCase();
    row.style.display = texto.includes(filtro) ? "" : "none";
  });
}

// Calcula indicadores e mostra alertas
function analisarDecisao() {
  const custoInsumos = parseFloat(document.getElementById("custoInsumos").value) || 0;
  const custoMaoDeObra = parseFloat(document.getElementById("custoMaoDeObra").value) || 0;
  const custoMaquinario = parseFloat(document.getElementById("custoMaquinario").value) || 0;
  const margem = parseFloat(document.getElementById("margem").value) || 0;
  const precoMercado = parseFloat(document.getElementById("precoMercado").value);
  const produto = document.getElementById("produto").value;

  if (Number.isNaN(precoMercado)) {
    showAlertBox("Informe o preço de mercado (via API ou manual) para analisar.", "warning");
    return;
  }

  const custoTotal = custoInsumos + custoMaoDeObra + custoMaquinario;
  const pontoEquilibrio = custoTotal;
  const precoAlvo = custoTotal * (1 + margem / 100);
  const diffMercadoEquilibrio = precoMercado - pontoEquilibrio;
  const diffMercadoAlvo = precoMercado - precoAlvo;

  // Sazonalidade: preço padrão do mês atual (simulado)
  const hoje = new Date();
  const mesIdx = hoje.getMonth();
  const precoSazonal = sazonalidade[produto][mesIdx];

  // Zona de interesse
  const alertaMin = parseFloat(document.getElementById("alertaMin").value);
  const alertaMax = parseFloat(document.getElementById("alertaMax").value);
  const dentroZonaInteresse =
    !Number.isNaN(alertaMin) &&
    !Number.isNaN(alertaMax) &&
    precoMercado >= alertaMin &&
    precoMercado <= alertaMax;

  // Render cards
  const resultado = document.getElementById("resultado");
  resultado.innerHTML = `
    <div class="card">
      <h4>Ponto de equilíbrio</h4>
      <p><strong>Preço mínimo para cobrir custos:</strong> R$ ${pontoEquilibrio.toFixed(2)}</p>
    </div>
    <div class="card">
      <h4>Margem de contribuição</h4>
      <p><strong>Preço-alvo com margem (${margem}%):</strong> R$ ${precoAlvo.toFixed(2)}</p>
    </div>
    <div class="card">
      <h4>Preço de mercado</h4>
      <p><strong>Atual:</strong> R$ ${precoMercado.toFixed(2)}</p>
      <p><strong>vs. equilíbrio:</strong> ${formatDiff(diffMercadoEquilibrio)}</p>
      <p><strong>vs. preço-alvo:</strong> ${formatDiff(diffMercadoAlvo)}</p>
    </div>
    <div class="card">
      <h4>Análise de sazonalidade</h4>
      <p><strong>Mês atual (${meses[mesIdx]}):</strong> R$ ${Number(precoSazonal).toFixed(2)}</p>
      <p><strong>Mercado vs. sazonal:</strong> ${formatDiff(precoMercado - precoSazonal)}</p>
    </div>
  `;

  // Lógica de decisão e alertas
  let mensagemAlerta = "";
  let classe = "warning";

  if (precoMercado < pontoEquilibrio) {
    mensagemAlerta = "Preço abaixo do custo. Não é recomendado vender agora.";
    classe = "danger";
  } else if (precoMercado >= precoAlvo) {
    mensagemAlerta = "Momento ideal para vender! O preço está acima da margem desejada.";
    classe = "success";
  } else {
    mensagemAlerta = "Preço cobre os custos, mas ainda não atinge a margem desejada.";
    classe = "warning";
  }

  // Alerta adicional de zona de interesse
  if (dentroZonaInteresse) {
    mensagemAlerta += " Está dentro da sua zona de interesse.";
    classe = "success";
  }

  showAlertBox(mensagemAlerta, classe);
}

// Formata diferença com sinal
function formatDiff(valor) {
  const sign = valor >= 0 ? "+" : "-";
  return `${sign} R$ ${Math.abs(valor).toFixed(2)}`;
}

// Mostra alerta no dashboard
function showAlertBox(texto, tipo) {
  const box = document.getElementById("alertBox");
  if (!texto) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `<div class="alert ${tipo}">${texto}</div>`;
}
