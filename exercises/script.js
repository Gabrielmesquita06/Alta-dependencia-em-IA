import { getUserID, getTodayExercises, submitQuizAnswers, GetUserData, podeFazerHoje } from "../js-functions/script.js";

const form = document.getElementById("ExercisesForm");
const container = document.getElementById("exercises");
const botaoEnviar = form.querySelector('button[type="submit"]');

// A correção fica na página de resultado (results/), que lê tudo do banco.
const paginaResultado = "../results/index.html";

// 1. Descobre quem é o usuário. Sem usuário, volta para o formulário.
const userId = getUserID();
if (!userId) {
    window.location.replace("../form/index.html");
}

// 2. Busca os exercícios DO DIA do usuário (nível e dia atual vêm do js-functions)
let exercicios = [];
if (userId) {
    try {
        const userdata = await GetUserData(userId);
        if (!podeFazerHoje(userdata.progress)) {
            // Lição de hoje já enviada: o lugar dela é a página de resultado
            window.location.replace(paginaResultado);
        } else {
            exercicios = await getTodayExercises(userId);
            if (exercicios.length === 0) {
                // Sem exercícios para o dia atual: o usuário já concluiu todos os dias
                container.innerHTML = `<p class="text-white">Você concluiu todos os exercícios.</p>
                    <a href="../user_dashboard/index.html" class="btn bg-blue text-white fw-bold">Voltar ao painel</a>`;
                botaoEnviar.hidden = true;
            }
        }
    } catch (error) {
        console.error(error);
        container.innerHTML = `<p class="text-white">Não foi possível carregar seus exercícios.</p>`;
        botaoEnviar.hidden = true;
    }
}

// 3. Mostra cada exercício na tela
for (let i = 0; i < exercicios.length; i++) {
    let html = `
        <div class="card mb-4 border-light shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title fs-6 fw-semibold text-dark mb-3">${i + 1}. ${exercicios[i].question}</h5>
                <div class="d-flex flex-column gap-2">`;

    for (let j = 0; j < exercicios[i].alternates.length; j++) {
        html += `
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="e${i}" id="e${i}_opt${j}" value="${exercicios[i].alternates[j].letter}" required>
                        <label class="form-check-label" role="button" for="e${i}_opt${j}">${exercicios[i].alternates[j].letter}) ${exercicios[i].alternates[j].text}</label>
                    </div>`;
    }

    // Dica opcional (campo "tip" do JSON), escondida até o usuário abrir
    const dica = exercicios[i].tip
        ? `<details class="mt-3 text-secondary small"><summary role="button">Ver dica</summary>${exercicios[i].tip}</details>`
        : "";

    html += `
                </div>
                ${dica}
            </div>
        </div>`;

    container.innerHTML += html;
}

// 4. Quando clicar em "Enviar Respostas": salva e vai para a página de resultado
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Bloqueia o botão para não enviar duas vezes
    botaoEnviar.disabled = true;
    botaoEnviar.textContent = "Enviando...";

    const respostas = [];
    for (let i = 0; i < exercicios.length; i++) {
        const marcada = form.querySelector(`input[name="e${i}"]:checked`);
        const letraMarcada = marcada ? marcada.value : null;
        respostas.push({
            questionId: exercicios[i].id,
            letter: letraMarcada,
            correct: letraMarcada === exercicios[i].correct_awnser
        });
    }

    try {
        // Salva as respostas e o resultado do dia (e avança o dia do usuário)
        await submitQuizAnswers(userId, respostas);
        window.location.replace(paginaResultado);

    } catch (error) {
        console.error(error);
        alert("Erro ao salvar as respostas");
        botaoEnviar.disabled = false;
        botaoEnviar.textContent = "Enviar Respostas";
    }
});
