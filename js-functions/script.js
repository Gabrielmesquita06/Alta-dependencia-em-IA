// Onde está a API?
// - No seu computador (Live Server na 5500/5501): o json-server roda à parte, na 3000
// - Publicado (Render, Railway, túnel...): o json-server entrega site + API
//   no mesmo endereço, então basta usar o endereço onde a página abriu
const rodandoLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
const API = rodandoLocal ? "http://localhost:3000" : location.origin;

const users = `${API}/users`;
// Obs.: as coleções NÃO podem ter o nome de uma pasta do site (form/, exercises/...),
// senão, com o json-server servindo o site (-s .), a pasta "tapa" a rota da API.
const form = `${API}/form_questions`;
const exercises = `${API}/exercise_bank`;
//Requisição de fetch universal criada
async function request (url, metodo = "GET", objectpost) {
    const response = await fetch(url, 
    {
        method: metodo,
        headers:{'Content-Type': 'application/json'},
        body: JSON.stringify(objectpost)
    });
    if (!response.ok){
        const error = new Error(`Erro HTTP! status: ${response.status}`);
        error.status = response.status;
        throw error;
    }
    return response.json();
}

async function getAwnserScore (FormId, letter){
try{
    const response = await request(`${form}/${FormId}`);
    const alternates = response.alternates
    let points = 0;
    for(let i = 0; i < alternates.length; i++){
        if (alternates[i].letter == letter.toUpperCase()) points += alternates[i].points;
    }
    return points;
}catch(error){
    throw error;
};
}

export async function GetUserData(UserId) 
 {
   try { const response = await request(`${users}/${UserId}`);
        return response;
}
   catch(error){
    throw error;
   };
}
// Recebe UM objeto com tudo que o formulário coletou:
// {
//   answers: [{ questionId, letter }, ...],
//   routine: { time_no_IA_start, time_no_IA_end, exercise_time }
// }
export async function SubmitForm(formData){
    const UserResponse = formData.answers;
    const routine = formData.routine;
    const savedUserId = localStorage.getItem('userId');
    const userexists = savedUserId ? await checkUserExists(savedUserId) : false;
    let score = 0;
    const user_object = {
        form_answers : [],
        level : '',
        routine : {
           time_without_IA : null,
           time_no_IA_start : routine.time_no_IA_start,
           time_no_IA_end : routine.time_no_IA_end,
           exercise_time : routine.exercise_time,
        },
        progress: {
            day : 1,
            quiz_answers : [],
            feedback : []
        }
    }
    for(let i = 0; i < UserResponse.length; i++){
        user_object.form_answers[i] = UserResponse[i];
        score += await getAwnserScore(UserResponse[i].questionId, UserResponse[i].letter)
    }

    if (score >= 80) {
        user_object.level = 'critical';
                user_object.routine.time_without_IA = 3;
    } else if (score >= 60) {
        user_object.level = 'attention';
        user_object.routine.time_without_IA = 2;
    }  else {
        user_object.level = 'low-level';
        user_object.routine.time_without_IA = 1;
    }

    let response;
    if (userexists) {
        // Usuário já existe: atualiza respostas, nível e rotina, sem criar outro registro.
        // O progresso recomeça do dia 1, porque o nível novo tem outra lista de exercícios.
        response = await request(`${users}/${savedUserId}`, 'PATCH', {
            form_answers: user_object.form_answers,
            level: user_object.level,
            routine: user_object.routine,
            progress: user_object.progress
        });
    } else {
        response = await request(users, 'POST', user_object);
    }
    localStorage.setItem('userId', response.id);
    return response;
}

export async function checkUserExists(userId) {
    try {
        await request(`${users}/${userId}`);
        return true;
    } catch (error) {
        if (error.status === 404) {
            return false; 
        }
        throw error;
    }
}

export async function getUserExercises(userId) {
    let userExists = await checkUserExists(userId);
    if (!userExists) {
        throw new Error('Usuário não encontrado');
    }
     try {
        let userLevel = await request(`${users}/${userId}`);
        let level = userLevel.level;
        const allExercises = await request(exercises);
        // Cada nível é uma LISTA de exercícios: [{ id, day, category, tip, question, alternates, correct_awnser }, ...]
        let exercise = allExercises[level];
        return exercise;
    } catch (error) {
        throw new Error('Erro ao buscar exercícios do usuário', { cause: error });
    }
}

// Só os exercícios do dia atual do usuário (progress.day)
export async function getTodayExercises(userId) {
    const userdata = await GetUserData(userId);
    const allExercises = await getUserExercises(userId);
    return allExercises.filter(ex => ex.day === userdata.progress.day);
}
// true se o usuário já pode fazer o exercício hoje (hoje é um dia depois do último envio)
export function podeFazerHoje(progress) {
    const hoje = new Date().toLocaleDateString("sv-SE");
    if (!progress.last_submit_date) return true;
    return hoje > progress.last_submit_date;
}

// quizAnswers: [{ questionId, letter, correct }, ...]
// Também guarda o resultado do dia em progress.results: { day, date, hits, total, answers }
// (answers = as respostas daquele dia, usadas pela página de resultado)
export async function submitQuizAnswers(userId, quizAnswers) {
    let userExists = await checkUserExists(userId);
    if (!userExists) {
        throw new Error('Usuário não encontrado');
    }
    const userdata = await GetUserData(userId);
    const hoje = new Date().toLocaleDateString("sv-SE"); // "AAAA-MM-DD" no horário local
    const resultadoDoDia = {
        day: userdata.progress.day,
        date: hoje,
        hits: quizAnswers.filter(r => r.correct).length,
        total: quizAnswers.length,
        answers: quizAnswers
    };
    const objectToUpdate = {
        progress : {
        ...userdata.progress,
        day : userdata.progress.day + 1,
        last_submit_date : hoje,
        quiz_answers: [...userdata.progress.quiz_answers],
        results: [...(userdata.progress.results || []), resultadoDoDia]
    }};
    for (let i = 0; i < quizAnswers.length; i++) {
    objectToUpdate.progress.quiz_answers.push(quizAnswers[i]);
    }
    try { 
        const response = await request(`${users}/${userId}`,"PATCH", objectToUpdate);
        return response;
    } catch (error) {
        throw new Error('Erro ao enviar respostas do quiz');
    }
}

export async function getFormQuestions(){
   try {
        const objectquestions = await request(form);
        return objectquestions;
    } catch (error) {
        throw new Error('Erro ao buscar perguntas do formulário');
    }
}

export function getUserID(){
    return localStorage.getItem('userId');
}

// Resultado de um dia específico, ou o último se "dia" não for informado (null se não houver)
export function getResultadoDoDia(progress, dia = null) {
    const results = progress.results || [];
    if (dia === null) return results[results.length - 1] || null;
    return results.find(r => r.day === dia) || null;
}

// Último resultado de lição que ainda não recebeu feedback (ou null se não houver)
export function feedbackPendente(progress) {
    const results = progress.results || [];
    const ultimo = results[results.length - 1];
    if (!ultimo) return null;
    const jaEnviado = (progress.feedback || []).some(f => f.day === ultimo.day);
    return jaEnviado ? null : ultimo;
}

// feedback: { day, date, mood, goal, comment }
export async function SubimitUserFeedback(feedback, UserId) {
    const userdata = await request(`${users}/${UserId}`);
    const progress = userdata.progress;
    const objectToUpdate =
    { progress : {
        ...progress,
        feedback : [...(progress.feedback || [])]
    }};
    objectToUpdate.progress.feedback.push(feedback);
    try
    {
        const send = await request(`${users}/${UserId}`,"PATCH", objectToUpdate);
        return send;
    }catch(error){
        throw Error("Erro ao enviar feedback");
    }
}
export async function SubmitUserRoutine(routine) {
    const savedUserId = localStorage.getItem('userId');
    const userexists = savedUserId ? await checkUserExists(savedUserId) : false;
    if (!userexists) {
        throw new Error('Usuário não encontrado');
    }
    const userdata = await request(`${users}/${savedUserId}`);
    let hoursNoIA = 1;
    if (userdata.level === 'critical') {
        hoursNoIA = 3;
    } else if (userdata.level === 'attention') {
        hoursNoIA = 2;
    }
    const objectToUpdate = {
        routine: {
            time_without_IA: hoursNoIA,
            time_no_IA_start: routine.time_no_IA_start,
            time_no_IA_end: routine.time_no_IA_end,
            exercise_time: routine.exercise_time 

        }
    };
    try {
        const response = await request(`${users}/${savedUserId}`, "PATCH", objectToUpdate);
        return response;
    } catch (error) {
        throw new Error('Erro ao enviar rotina do usuário');
    }   
}
export async function getDashboardData(){
    const savedUserId = localStorage.getItem('userId');
    const userexists = savedUserId ? await checkUserExists(savedUserId) : false;
    if (!userexists) {
        // Sem usuário salvo (ou apagado do banco): volta para o formulário
        window.location.replace("../form/index.html");
        return null;
    }
    const userdata = await request(`${users}/${savedUserId}`);
// getUserExercises devolve a LISTA de exercicios do nivel do usuario (todos os dias)
const userExercises = await getUserExercises(savedUserId);
const objecttoReturn = {
    level : userdata.level,
    userprogress : userdata.progress,
    routine_start : userdata.routine.time_no_IA_start,
    routine_end : userdata.routine.time_no_IA_end,
    exercise_time : userdata.routine.exercise_time,
    time_without_IA : userdata.routine.time_without_IA,
    // cada item: { id, day, category, tip, question, alternates, correct_awnser }
    exercise : userExercises
}
return objecttoReturn;
}
