import { getUserID, GetUserData, feedbackPendente, getResultadoDoDia, SubimitUserFeedback } from "../js-functions/script.js";

const form = document.getElementById("FeedbackForm");
const aviso = document.getElementById("aviso");
const botaoEnviar = form.querySelector('button[type="submit"]');

// Opções das perguntas. "value" é o que vai para o banco.
const opcoesHumor = [
    { value: 1, text: "Muito difícil" },
    { value: 2, text: "Difícil" },
    { value: 3, text: "Normal" },
    { value: 4, text: "Fácil" },
    { value: 5, text: "Muito fácil" }
];
const opcoesMeta = [
    { value: "yes", text: "Sim, cumpri" },
    { value: "partial", text: "Em parte" },
    { value: "no", text: "Não cumpri" }
];

// Mostra uma mensagem no lugar do formulário, com um botão de próximo passo
function mostrarAviso(texto, link, textoLink) {
    aviso.innerHTML = `<p class="text-dark mb-3">${texto}</p>
        <a href="${link}" class="btn bg-blue text-white fw-bold align-self-start">${textoLink}</a>`;
    aviso.classList.add("d-flex", "flex-column");
    aviso.hidden = false;
    form.hidden = true;
}

// Evita que o texto digitado pelo usuário vire HTML na tela
function escaparHtml(texto) {
    const div = document.createElement("div");
    div.textContent = texto;
    return div.innerHTML;
}

// Mostra, só para leitura, um feedback já enviado (e a nota do dia, se houver)
function mostrarFeedbackEnviado(fb, resultado) {
    const humor = opcoesHumor.find(o => o.value === fb.mood)?.text ?? "-";
    const meta = opcoesMeta.find(o => o.value === fb.goal)?.text ?? "-";
    const comentario = fb.comment
        ? `<p class="mb-0 fst-italic">"${escaparHtml(fb.comment)}"</p>`
        : `<p class="mb-0 text-secondary">Sem comentário.</p>`;
    const nota = resultado ? `<span class="badge text-bg-dark ms-2">Nota ${resultado.hits}/${resultado.total}</span>` : "";

    aviso.innerHTML = `
        <h2 class="fs-5 fw-semibold text-dark mb-3">Seu feedback do dia ${fb.day} ${nota}</h2>
        <dl class="row text-dark mb-3">
            <dt class="col-sm-5">Como foi resolver sem IA</dt><dd class="col-sm-7">${humor}</dd>
            <dt class="col-sm-5">Meta de horas sem IA</dt><dd class="col-sm-7">${meta}</dd>
            <dt class="col-sm-5">Comentário</dt><dd class="col-sm-7">${comentario}</dd>
        </dl>
        <div class="d-flex flex-column flex-sm-row gap-2">
            ${resultado ? `<a href="../results/index.html?dia=${fb.day}" class="btn btn-outline-primary fw-bold">Ver resultado do dia ${fb.day}</a>` : ""}
            <a href="../user_dashboard/index.html" class="btn bg-blue text-white fw-bold">Ir para o painel</a>
        </div>`;
    aviso.classList.add("d-flex", "flex-column");
    aviso.hidden = false;
    form.hidden = true;
}

// Cria os botões de opção (radio) dentro de um container
function criarOpcoes(containerId, nome, opcoes) {
    const container = document.getElementById(containerId);
    for (let i = 0; i < opcoes.length; i++) {
        container.innerHTML += `
            <input type="radio" class="btn-check" name="${nome}" id="${nome}${i}" value="${opcoes[i].value}" required>
            <label class="btn btn-outline-primary" for="${nome}${i}">${opcoes[i].text}</label>`;
    }
}

// Mensagem de acordo com a porcentagem de acertos
function mensagemDaNota(acertos, total) {
    const pct = total ? acertos / total : 0;
    if (pct >= 0.8) return "Excelente! Seu raciocínio está afiado.";
    if (pct >= 0.5) return "Bom trabalho! Cada erro é uma chance de aprender.";
    return "Dia difícil, e tudo bem. O importante é ter tentado sozinho.";
}

// 1. Descobre o usuário e qual lição está sem feedback.
// Com ?dia=N mostra o feedback já enviado daquele dia (vindo da página de resultado).
const userId = getUserID();
const params = new URLSearchParams(window.location.search);
const diaPedido = params.has("dia") ? Number(params.get("dia")) : null;
let pendente = null;

if (!userId) {
    window.location.replace("../form/index.html");
} else {
    try {
        const userdata = await GetUserData(userId);
        pendente = feedbackPendente(userdata.progress);
        const feedbacks = userdata.progress.feedback || [];
        // Feedback já enviado que deve ser exibido: o do dia pedido, ou o último
        const enviado = diaPedido !== null
            ? feedbacks.find(f => f.day === diaPedido)
            : (!pendente ? feedbacks[feedbacks.length - 1] : null);

        if (enviado) {
            mostrarFeedbackEnviado(enviado, getResultadoDoDia(userdata.progress, enviado.day));
        } else if (!pendente || (diaPedido !== null && pendente.day !== diaPedido)) {
            mostrarAviso("Não há feedback pendente. Faça a lição do dia para registrar como foi.",
                "../user_dashboard/index.html", "Ir para o painel");
        } else {
            // 2. Preenche o resumo e as perguntas
            document.getElementById("diaConcluido").textContent = pendente.day;
            document.getElementById("notaDia").textContent = `${pendente.hits}/${pendente.total}`;
            document.getElementById("mensagemNota").textContent = mensagemDaNota(pendente.hits, pendente.total);
            document.getElementById("metaHoras").textContent = userdata.routine.time_without_IA ?? "-";
            document.getElementById("metaInicio").textContent = userdata.routine.time_no_IA_start ?? "--:--";
            document.getElementById("metaFim").textContent = userdata.routine.time_no_IA_end ?? "--:--";
            criarOpcoes("opcoesHumor", "humor", opcoesHumor);
            criarOpcoes("opcoesMeta", "meta", opcoesMeta);
            form.hidden = false;
        }
    } catch (error) {
        console.error(error);
        mostrarAviso("Não foi possível carregar seus dados.", "../user_dashboard/index.html", "Voltar ao painel");
    }
}

// 3. Envio do feedback
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const humor = form.querySelector('input[name="humor"]:checked');
    const meta = form.querySelector('input[name="meta"]:checked');
    if (!humor || !meta) {
        alert("Responda as perguntas 1 e 2 antes de enviar.");
        return;
    }

    botaoEnviar.disabled = true;
    botaoEnviar.textContent = "Enviando...";

    const feedback = {
        day: pendente.day,
        date: new Date().toLocaleDateString("sv-SE"),
        mood: Number(humor.value),
        goal: meta.value,
        comment: document.getElementById("comentario").value.trim()
    };

    try {
        await SubimitUserFeedback(feedback, userId);
        // Salvo no banco: vai para o painel, que mostra a confirmação
        window.location.replace("../user_dashboard/index.html?feedback=enviado");
    } catch (error) {
        console.error(error);
        alert("Erro ao enviar o feedback");
        botaoEnviar.disabled = false;
        botaoEnviar.textContent = "Enviar feedback";
    }
});
