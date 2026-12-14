# UseMind: documentação técnica

Este documento descreve como o UseMind foi construído, como os dados são organizados e como rodar e publicar o projeto. O contexto, os objetivos e o processo de produto estão no [README](../README.md).

## 1. Visão geral

O UseMind é uma aplicação web que:

1. aplica um **formulário de diagnóstico** de 16 perguntas sobre o uso de IA;
2. classifica o usuário em um de três **níveis de dependência**: Crítico, Atenção ou Uso correto;
3. monta uma **rotina** com o horário de exercícios e uma janela diária sem IA;
4. libera **uma lição por dia**, com exercícios de raciocínio adequados ao nível;
5. coleta um **feedback diário** e mostra a evolução no **painel do usuário**.

## 2. Tecnologias

| Camada | Tecnologia | Papel |
|---|---|---|
| Interface | HTML, CSS e JavaScript puro (módulos ES), Bootstrap 5.3 | Páginas e interação |
| API e banco | [json-server](https://github.com/typicode/json-server) sobre `database/db.json` | API REST gerada a partir do arquivo JSON |
| Hospedagem | Render (plano grátis) | Um único serviço entrega o site e a API |
| Versionamento | Git e GitHub | Código, branches e pull requests |

Não há etapa de build: o navegador carrega os arquivos como estão.

## 3. Estrutura de pastas

| Pasta | Conteúdo |
|---|---|
| `main/` | Landing page (página inicial) |
| `form/` | Formulário de diagnóstico e, em seguida, a escolha dos horários da rotina |
| `diagnostic/` | Resultado do diagnóstico, com o nível do usuário |
| `user_dashboard/` | Painel do usuário: nível, rotina, progresso e atalho para o feedback pendente |
| `exercises/` | Lição do dia (quiz de exercícios) |
| `results/` | Resultado da lição, com filtro por exercício |
| `feedback/` | Feedback diário sobre o uso de IA |
| `js-functions/` | `script.js`: funções compartilhadas de acesso à API e regras de negócio |
| `database/` | `db.json`: o banco de dados usado pelo json-server |
| `public/` | Redireciona a raiz do site para `main/` (exigida pelo json-server) |
| `icons/` | Logo |
| `render.yaml` | Configuração de deploy no Render |

## 4. Fluxo do usuário

```
Landing page → Formulário (16 perguntas) → Resultado do diagnóstico
  → Escolha dos horários (rotina) → Painel do usuário
  → Lição do dia → Resultado da lição → Feedback do dia → Painel
```

O identificador do usuário fica no `localStorage` do navegador (`userId`). Assim, quem volta ao site cai direto no seu painel, sem login.

## 5. Regras de negócio

### 5.1 Diagnóstico

Cada pergunta (`form_questions`) tem quatro alternativas (A a D), e cada alternativa vale pontos: 0, 3, 5 ou 7. A soma define o nível:

| Pontuação | Nível (`level`) | Exibido como |
|---|---|---|
| 80 ou mais | `critical` | Crítico |
| 60 a 79 | `attention` | Atenção |
| abaixo de 60 | `low-level` | Uso correto |

A soma é feita em `SubmitForm` (`js-functions/script.js`), que consulta a pontuação de cada resposta na API.

### 5.2 Rotina

Depois do diagnóstico, o usuário informa o horário dos exercícios e a janela diária sem IA (início e fim). Esses dados ficam em `routine` (`SubmitUserRoutine`).

### 5.3 Lição do dia

- O banco de exercícios (`exercise_bank`) tem 24 exercícios por nível, organizados por dia e categoria.
- O usuário só vê os exercícios do seu dia atual (`progress.day`), em `getTodayExercises`.
- Só é possível fazer **uma lição por dia**: `podeFazerHoje` compara a data de hoje com `progress.last_submit_date`.
- Ao enviar (`submitQuizAnswers`), o resultado do dia é guardado em `progress.results` (dia, data, acertos, total e respostas) e o dia avança.

### 5.4 Feedback diário

Depois da lição, o painel mostra se há feedback pendente (`feedbackPendente`). O feedback é gravado em `progress.feedback` (`SubimitUserFeedback`).

## 6. Dados (`database/db.json`)

| Coleção | Descrição | Campos principais |
|---|---|---|
| `users` | Um registro por usuário | `id`, `form_answers`, `level`, `routine`, `progress` |
| `form_questions` | As 16 perguntas do diagnóstico | `id`, `category`, `question`, `alternates[]` (`text`, `letter`, `points`) |
| `exercise_bank` | Exercícios por nível | `critical`, `attention`, `low-level` |

### Rotas da API (geradas pelo json-server)

| Método | Rota | Uso |
|---|---|---|
| GET | `/form_questions` | Carregar o formulário |
| GET | `/form_questions/:id` | Pontuação de uma resposta |
| POST | `/users` | Criar o usuário com o resultado do diagnóstico |
| GET | `/users/:id` | Dados do painel, da lição e do feedback |
| PATCH | `/users/:id` | Salvar rotina, respostas da lição e feedback |
| GET | `/exercise_bank` | Exercícios do nível do usuário |

O endereço da API é escolhido sozinho: `http://localhost:3000` quando o site roda na máquina, e o próprio domínio quando está publicado (`js-functions/script.js`, constante `API`).

## 7. Como rodar localmente

Pré-requisito: Node.js 22 ou superior.

```bash
git clone https://github.com/Gabrielmesquita06/Alta-dependencia-em-IA.git
cd Alta-dependencia-em-IA
npm install
npm start
```

Abra `http://localhost:3000`. O mesmo comando entrega o site e a API.

Para rodar só a API (por exemplo, abrindo as páginas pelo Live Server do VS Code): `npm run api`.

## 8. Deploy (Render)

O arquivo `render.yaml` cria um serviço web que roda `npm install` e `npm start`, com deploy automático a cada push na branch `main`.

Limitações do plano grátis:

- o servidor dorme depois de cerca de 15 minutos sem uso, e o primeiro acesso seguinte demora alguns segundos;
- a cada reinício, o `db.json` volta ao conteúdo do repositório, então os usuários criados pelo site somem.

Para guardar os dados de forma permanente, o próximo passo seria trocar o json-server por um banco hospedado (por exemplo, Supabase ou MongoDB Atlas).

## 9. Fluxo de trabalho no Git

- `main`: versão publicada no Render.
- `develop` e `feature/*`: desenvolvimento, integrado à `main` por pull request.
