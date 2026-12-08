import { getUserID, GetUserData, getUserExercises, getResultadoDoDia, feedbackPendente } from "../js-functions/script.js";

// Página de resultado: mostra a correção de uma lição já enviada.
// Tudo vem do banco, então recarregar a página não perde nada.
// Por padrão mostra a última lição; com ?dia=N mostra a lição do dia N.

const aviso = document.getElementById("aviso");
const conteudo = document.getElementById("conteudo");
const correcao = document.getElementById("correcao");

function mostrarAviso(texto, link, textoLink) {
    aviso.innerHTML = `<p class="text-dark mb-3">${texto}</p>
        <a href="${link}" class="btn bg-blue text-white fw-bold align-self-start">${textoLink}</a>`;
    aviso.classList.add("d-flex", "flex-column");
    aviso.hidden = false;
}

function mensagemDaNota(acertos, total) {
    const pct = total ? acertos / total : 0;
    if (pct === 1) return "Gabaritou! Raciocínio 100% seu.";
    if (pct >= 0.8) return "Excelente! Seu raciocínio está afiado.";
    if (pct >= 0.5) return "Bom trabalho! Revise os erros abaixo para fixar.";
    return "Dia difícil, e tudo bem. Revise os erros com calma: é assim que se aprende.";
}

// Converte "AAAA-MM-DD" em "DD/MM/AAAA"
function formatarData(iso) {
    if (!iso) return "";
    const [a, m, d] = iso.split("-");
    return `${d}/${m}/${a}`;
}

// Um card por exercício, com a alternativa certa e a marcada pelo usuário
function cardDoExercicio(ex, numero, marcada) {
    const acertou = marcada === ex.correct_awnser;
    let alternativas = "";
    for (const alt of ex.alternates) {
        let classe = "alternativa";
        let selo = "";
        if (alt.letter === ex.correct_awnser) {
            classe += " certa";
            selo = `<span class="badge text-bg-success ms-2">Resposta certa</span>`;
        } else if (alt.letter === marcada) {
            classe += " errada";
        }
        if (alt.letter === marcada) {
            selo += `<span class="badge text-bg-secondary ms-2">Sua resposta</span>`;
        }
        alternativas += `<div class="${classe}">${alt.letter}) ${alt.text}${selo}</div>`;
    }

    const status = acertou
        ? `<span class="badge text-bg-success">Acertou</span>`
        : `<span class="badge text-bg-danger">Errou</span>`;
    const dica = !acertou && ex.tip
        ? `<p class="small text-secondary mt-3 mb-0"><strong>Dica para revisar:</strong> ${ex.tip}</p>`
        : "";

    return `
        <div class="card mb-3 border-light shadow-sm ${acertou ? "card-acerto" : "card-erro"}" data-acertou="${acertou}">
            <div class="card-body p-4">
                <div class="d-flex justify-content-between align-items-start gap-3 mb-3">
                    <h5 class="card-title fs-6 fw-semibold text-dark mb-0">${numero}. ${ex.question}</h5>
                    ${status}
                </div>
                <span class="badge bg-primary mb-3">${ex.category ?? ""}</span>
                <div class="d-flex flex-column gap-2">${alternativas}</div>
                ${dica}
            </div>
        </div>`;
}

// Filtro "Todos" / "Só os que errei"
function aplicarFiltro() {
    const soErros = document.getElementById("filtroErros").checked;
    for (const card of correcao.querySelectorAll(".card")) {
        card.hidden = soErros && card.dataset.acertou === "true";
    }
}

async function carregar() {
    const userId = getUserID();
    if (!userId) {
        window.location.replace("../form/index.html");
        return;
    }

    try {
        const userdata = await GetUserData(userId);
        const params = new URLSearchParams(window.location.search);
        const dia = params.has("dia") ? Number(params.get("dia")) : null;
        const resultado = getResultadoDoDia(userdata.progress, dia);

        if (!resultado) {
            mostrarAviso("Você ainda não tem lição corrigida. Faça a lição do dia para ver seu resultado.",
                "../user_dashboard/index.html", "Ir para o painel");
            return;
        }

        // Respostas daquele dia, no formato { questionId: letra }.
        // Registros antigos não têm "answers": usa a última resposta salva de cada exercício.
        const respostas = {};
        const lista = resultado.answers || userdata.progress.quiz_answers;
        for (const r of lista) respostas[r.questionId] = r.letter;

        const todos = await getUserExercises(userId);
        const doDia = todos.filter(ex => ex.day === resultado.day);

        // Resumo
        const erros = resultado.total - resultado.hits;
        document.getElementById("titulo").textContent = `Resultado do dia ${resultado.day}`;
        document.getElementById("nota").textContent = `${resultado.hits}/${resultado.total}`;
        document.getElementById("mensagemNota").textContent = mensagemDaNota(resultado.hits, resultado.total);
        document.getElementById("dataLicao").textContent = `Lição enviada em ${formatarData(resultado.date)}`;
        document.getElementById("qtdAcertos").textContent = `${resultado.hits} ${resultado.hits === 1 ? "acerto" : "acertos"}`;
        document.getElementById("qtdErros").textContent = `${erros} ${erros === 1 ? "erro" : "erros"}`;

        // Correção
        correcao.innerHTML = doDia.map((ex, i) => cardDoExercicio(ex, i + 1, respostas[ex.id])).join("");
        document.getElementById("filtroTodos").addEventListener("change", aplicarFiltro);
        document.getElementById("filtroErros").addEventListener("change", aplicarFiltro);

        // Próximo passo: ver o feedback (se já enviado), enviar (se pendente) ou painel
        const pendente = feedbackPendente(userdata.progress);
        const jaTemFeedback = (userdata.progress.feedback || []).some(f => f.day === resultado.day);
        const acoes = document.getElementById("acoes");
        acoes.innerHTML = `<a href="../user_dashboard/index.html" class="btn btn-outline-light fw-bold px-4">Voltar ao painel</a>`;
        if (jaTemFeedback) {
            acoes.innerHTML += `<a href="../feedback/index.html?dia=${resultado.day}" class="btn bg-blue text-white fw-bold px-4">Ver feedback do dia</a>`;
        } else if (pendente && pendente.day === resultado.day) {
            acoes.innerHTML += `<a href="../feedback/index.html" class="btn bg-blue text-white fw-bold px-4">Continuar para o feedback do dia</a>`;
        }

        conteudo.hidden = false;
    } catch (error) {
        console.error(error);
        mostrarAviso("Não foi possível carregar seu resultado.", "../user_dashboard/index.html", "Voltar ao painel");
    }
}

carregar();
