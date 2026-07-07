const EXAM_DURATION_MS = 2 * 60 * 60 * 1000;

const SAMPLE_BANK = {
  summary: { total: 3 },
  questions: [
    {
      question: 1,
      review_status: "correcta",
      stem: "Which practice best reduces risk when a service account needs only one automation permission?",
      format: "single",
      content_mapping_title: "Access Control",
      options: [
        {
          index: 1,
          text: "Grant the smallest permission set needed for the task.",
          rationale: "This follows least privilege.",
          is_correct: true,
          selected: false
        },
        {
          index: 2,
          text: "Reuse a shared administrator account.",
          rationale: "Shared privileged accounts reduce accountability.",
          is_correct: false,
          selected: false
        },
        {
          index: 3,
          text: "Disable logging for the automation account.",
          rationale: "Logging is needed for review and investigation.",
          is_correct: false,
          selected: false
        }
      ]
    },
    {
      question: 2,
      review_status: "parcial",
      stem: "Select the controls that help protect data if a laptop is lost.",
      format: "multiple",
      content_mapping_title: "Data Security",
      options: [
        {
          index: 1,
          text: "Full-disk encryption",
          rationale: "Encryption protects data at rest.",
          is_correct: true,
          selected: false
        },
        {
          index: 2,
          text: "Screen lock with strong authentication",
          rationale: "Authentication helps prevent casual access.",
          is_correct: true,
          selected: false
        },
        {
          index: 3,
          text: "Publicly post the recovery key",
          rationale: "Recovery keys must be protected.",
          is_correct: false,
          selected: false
        }
      ]
    },
    {
      question: 3,
      review_status: "incorrecta",
      stem: "What does a security baseline provide?",
      format: "single",
      content_mapping_title: "Security Operations",
      options: [
        {
          index: 1,
          text: "A consistent minimum configuration standard",
          rationale: "Baselines define expected secure configuration.",
          is_correct: true,
          selected: false
        },
        {
          index: 2,
          text: "A guarantee that compromise is impossible",
          rationale: "No baseline can guarantee perfect security.",
          is_correct: false,
          selected: false
        },
        {
          index: 3,
          text: "A replacement for monitoring",
          rationale: "Monitoring is still required.",
          is_correct: false,
          selected: false
        }
      ]
    }
  ]
};

const STORAGE_KEY = "cyber-quiz-lab-exam-v2";
const BANK_KEY = "cyber-quiz-lab-local-bank-v2";

const els = {
  fileInput: document.querySelector("#fileInput"),
  loadFile: document.querySelector("#loadFile"),
  emptyLoadFile: document.querySelector("#emptyLoadFile"),
  emptyStartExam: document.querySelector("#emptyStartExam"),
  emptyTitle: document.querySelector("#emptyTitle"),
  emptyText: document.querySelector("#emptyText"),
  loadSample: document.querySelector("#loadSample"),
  dropZone: document.querySelector("#dropZone"),
  fileMeta: document.querySelector("#fileMeta"),
  rememberBank: document.querySelector("#rememberBank"),
  timerLabel: document.querySelector("#timerLabel"),
  startExam: document.querySelector("#startExam"),
  submitExam: document.querySelector("#submitExam"),
  submitExamBottom: document.querySelector("#submitExamBottom"),
  exportProgress: document.querySelector("#exportProgress"),
  resetProgress: document.querySelector("#resetProgress"),
  statTotal: document.querySelector("#statTotal"),
  statCorrect: document.querySelector("#statCorrect"),
  statPartial: document.querySelector("#statPartial"),
  statMissed: document.querySelector("#statMissed"),
  statCorrectLabel: document.querySelector("#statCorrectLabel"),
  statPartialLabel: document.querySelector("#statPartialLabel"),
  statMissedLabel: document.querySelector("#statMissedLabel"),
  visibleCount: document.querySelector("#visibleCount"),
  questionList: document.querySelector("#questionList"),
  shuffleOrder: document.querySelector("#shuffleOrder"),
  emptyState: document.querySelector("#emptyState"),
  quizCard: document.querySelector("#quizCard"),
  questionDomain: document.querySelector("#questionDomain"),
  questionTitle: document.querySelector("#questionTitle"),
  questionMode: document.querySelector("#questionMode"),
  questionStem: document.querySelector("#questionStem"),
  answerList: document.querySelector("#answerList"),
  resultPanel: document.querySelector("#resultPanel"),
  resultBadge: document.querySelector("#resultBadge"),
  resultText: document.querySelector("#resultText"),
  rationaleList: document.querySelector("#rationaleList"),
  prevQuestion: document.querySelector("#prevQuestion"),
  nextQuestion: document.querySelector("#nextQuestion"),
  clearAnswer: document.querySelector("#clearAnswer"),
  flagQuestion: document.querySelector("#flagQuestion"),
  originalStatus: document.querySelector("#originalStatus"),
  originalAnswer: document.querySelector("#originalAnswer"),
  correctAnswer: document.querySelector("#correctAnswer"),
  practiceProgress: document.querySelector("#practiceProgress"),
  meterFill: document.querySelector("#meterFill"),
  sessionText: document.querySelector("#sessionText"),
  finalReport: document.querySelector("#finalReport"),
  finalScore: document.querySelector("#finalScore"),
  finalScoreText: document.querySelector("#finalScoreText"),
  finalCounts: document.querySelector("#finalCounts"),
  missedList: document.querySelector("#missedList")
};

const state = {
  bank: [],
  bankHash: "",
  bankName: "",
  progress: {},
  filter: "all",
  order: [],
  activeOrderIndex: 0,
  examStarted: false,
  examSubmitted: false,
  examStartedAt: null,
  examEndsAt: null,
  submittedAt: null,
  finalResults: null,
  timerId: null
};

function statusLabel(status) {
  return {
    answered: "Answered",
    correct: "Correct",
    incorrect: "Mala",
    partial: "Parcial",
    unanswered: "Abierta"
  }[status] || "Abierta";
}

function normalizeQuestion(raw, index) {
  const options = Array.isArray(raw.options) ? raw.options : [];
  const correctText = new Set((Array.isArray(raw.correct_answers) ? raw.correct_answers : []).map(normalizeAnswerText));
  const normalizedOptions = options.map((option, optionIndex) => ({
    id: Number(option.index ?? optionIndex + 1),
    text: String(option.text ?? "").trim(),
    rationale: String(option.rationale ?? "").trim(),
    isCorrect: Boolean(option.is_correct) || correctText.has(normalizeAnswerText(option.text)),
    selected: Boolean(option.selected)
  }));

  const correctIndexes = normalizedOptions
    .map((option, optionIndex) => (option.isCorrect ? optionIndex : null))
    .filter((value) => value !== null);

  return {
    id: String(raw.interaction_id || raw.question || index + 1),
    number: Number(raw.question || index + 1),
    stem: String(raw.stem || raw.prompt || raw.question_text || "").trim(),
    format: String(raw.format || (correctIndexes.length > 1 ? "multiple" : "single")),
    domain: String(raw.content_mapping_title || raw.domain || "Unmapped").trim(),
    correctIndexes,
    options: normalizedOptions
  };
}

function parseBank(payload) {
  const rawQuestions = Array.isArray(payload) ? payload : payload?.questions;
  if (!Array.isArray(rawQuestions)) {
    throw new Error("The JSON must contain a questions array.");
  }

  const bank = rawQuestions.map(normalizeQuestion).filter((question) => {
    return question.stem && question.options.length;
  });

  if (!bank.length) {
    throw new Error("No usable questions were found in this JSON.");
  }

  return bank.sort((a, b) => a.number - b.number);
}

async function shortHash(text) {
  if (!globalThis.crypto?.subtle) return String(text.length);
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function getSavedStateStore() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function loadExamState() {
  const saved = getSavedStateStore()[state.bankHash] || {};
  state.progress = saved.progress || {};
  state.examStarted = Boolean(saved.examStarted);
  state.examSubmitted = Boolean(saved.examSubmitted);
  state.examStartedAt = saved.examStartedAt || null;
  state.examEndsAt = saved.examEndsAt || null;
  state.submittedAt = saved.submittedAt || null;
  state.finalResults = state.examSubmitted ? buildFinalResults() : null;

  if (state.examStarted && !state.examSubmitted && remainingMs() <= 0) {
    finalizeExam({ auto: true, silent: true });
  }
}

function saveExamState() {
  if (!state.bankHash) return;
  try {
    const saved = getSavedStateStore();
    saved[state.bankHash] = {
      progress: state.progress,
      examStarted: state.examStarted,
      examSubmitted: state.examSubmitted,
      examStartedAt: state.examStartedAt,
      examEndsAt: state.examEndsAt,
      submittedAt: state.submittedAt
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Exam state is still kept in memory if localStorage is unavailable.
  }
}

function saveRememberedBank(rawText, name) {
  if (!els.rememberBank.checked) return;
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify({ rawText, name }));
  } catch {
    els.rememberBank.checked = false;
  }
}

function getProgress(question) {
  return state.progress[question.id] || {};
}

function hasSelectedAnswer(question) {
  return Boolean(getProgress(question).selected?.length);
}

function isFlagged(question) {
  return Boolean(getProgress(question).flagged);
}

function getQuestionStatus(question) {
  const progress = getProgress(question);
  if (state.examSubmitted) return progress.result || "unanswered";
  return progress.selected?.length ? "answered" : "unanswered";
}

function questionMatchesFilter(question) {
  if (state.filter === "all") return true;
  if (state.filter === "flagged") return isFlagged(question);
  return getQuestionStatus(question) === state.filter;
}

function rebuildOrder(keepCurrentId = null) {
  const currentId = keepCurrentId || getCurrentQuestion()?.id || null;
  state.order = state.bank
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => questionMatchesFilter(question))
    .map(({ index }) => index);

  const nextIndex = currentId
    ? state.order.findIndex((bankIndex) => state.bank[bankIndex].id === currentId)
    : -1;
  state.activeOrderIndex = nextIndex >= 0 ? nextIndex : 0;
}

function getCurrentQuestion() {
  const bankIndex = state.order[state.activeOrderIndex];
  return Number.isInteger(bankIndex) ? state.bank[bankIndex] : null;
}

function setBank(bank, hash, name, rawText = "") {
  state.bank = bank;
  state.bankHash = hash;
  state.bankName = name;
  state.activeOrderIndex = 0;
  state.filter = "all";
  loadExamState();
  rebuildOrder();
  saveRememberedBank(rawText, name);
  startTimerLoop();
  render();
}

async function loadFromText(rawText, name) {
  const payload = JSON.parse(rawText);
  const bank = parseBank(payload);
  const hash = await shortHash(rawText);
  setBank(bank, hash, name, rawText);
}

function startExam() {
  if (!state.bank.length) return;
  const hasExisting = Object.keys(state.progress).length || state.examSubmitted;
  if (hasExisting && !confirm("Iniciar un examen nuevo borra las respuestas guardadas. Continuar?")) return;

  state.progress = {};
  state.examStarted = true;
  state.examSubmitted = false;
  state.examStartedAt = new Date().toISOString();
  state.examEndsAt = Date.now() + EXAM_DURATION_MS;
  state.submittedAt = null;
  state.finalResults = null;
  state.filter = "all";
  state.activeOrderIndex = 0;
  saveExamState();
  rebuildOrder();
  startTimerLoop();
  render();
}

function resetExam() {
  if (!state.bank.length) return;
  if (!confirm("Reiniciar borra el examen actual en este navegador. Continuar?")) return;
  state.progress = {};
  state.examStarted = false;
  state.examSubmitted = false;
  state.examStartedAt = null;
  state.examEndsAt = null;
  state.submittedAt = null;
  state.finalResults = null;
  state.filter = "all";
  state.activeOrderIndex = 0;
  saveExamState();
  rebuildOrder();
  startTimerLoop();
  render();
}

function submitExam() {
  if (!state.examStarted || state.examSubmitted) return;
  const open = state.bank.filter((question) => !hasSelectedAnswer(question)).length;
  const message = open
    ? `Te quedan ${open} preguntas abiertas. Entregar ahora?`
    : "Entregar examen ahora?";
  if (!confirm(message)) return;
  finalizeExam({ auto: false, silent: false });
  render();
}

function finalizeExam({ auto = false, silent = false } = {}) {
  for (const question of state.bank) {
    const existing = getProgress(question);
    const selected = Array.isArray(existing.selected) ? existing.selected : [];
    const evaluation = evaluate(question, selected);
    state.progress[question.id] = {
      ...existing,
      selected,
      checked: true,
      result: evaluation.result,
      wrongSelected: evaluation.wrongSelected,
      missedCorrect: evaluation.missedCorrect,
      selectedCorrect: evaluation.selectedCorrect,
      updatedAt: new Date().toISOString()
    };
  }

  state.examStarted = true;
  state.examSubmitted = true;
  state.submittedAt = new Date().toISOString();
  state.finalResults = buildFinalResults();
  state.filter = "all";
  saveExamState();
  rebuildOrder();
  startTimerLoop();

  if (auto && !silent) {
    alert("Se acabo el tiempo. El examen fue entregado automaticamente.");
  }
}

function evaluate(question, selected) {
  const correct = new Set(question.correctIndexes);
  const chosen = new Set(selected);
  const wrongSelected = selected.filter((index) => !correct.has(index));
  const missedCorrect = question.correctIndexes.filter((index) => !chosen.has(index));
  const selectedCorrect = selected.filter((index) => correct.has(index));

  let result = "incorrect";
  if (!selected.length) result = "unanswered";
  else if (!wrongSelected.length && !missedCorrect.length) result = "correct";
  else if (selectedCorrect.length) result = "partial";

  return { result, wrongSelected, missedCorrect, selectedCorrect };
}

function buildFinalResults() {
  const counts = { correct: 0, partial: 0, incorrect: 0, unanswered: 0 };
  const missed = [];

  for (const question of state.bank) {
    const progress = getProgress(question);
    const result = progress.result || "unanswered";
    counts[result] += 1;
    if (result !== "correct") {
      missed.push({
        id: question.id,
        number: question.number,
        domain: question.domain,
        result
      });
    }
  }

  const total = state.bank.length;
  const score = total ? Math.round((counts.correct / total) * 100) : 0;
  return { counts, missed, score, total };
}

function setCurrentProgress(update) {
  const question = getCurrentQuestion();
  if (!question) return;
  state.progress[question.id] = {
    ...(state.progress[question.id] || {}),
    ...update,
    updatedAt: new Date().toISOString()
  };
  saveExamState();
}

function countLive() {
  const answered = state.bank.filter(hasSelectedAnswer).length;
  const flagged = state.bank.filter(isFlagged).length;
  const unanswered = state.bank.length - answered;
  return { answered, flagged, unanswered };
}

function renderStats() {
  const hasBank = state.bank.length > 0;
  const finalResults = state.finalResults || (state.examSubmitted ? buildFinalResults() : null);
  const live = countLive();

  els.statTotal.textContent = String(state.bank.length);
  if (state.examSubmitted && finalResults) {
    els.statCorrect.textContent = String(finalResults.counts.correct);
    els.statPartial.textContent = String(finalResults.counts.partial);
    els.statMissed.textContent = String(finalResults.counts.incorrect + finalResults.counts.unanswered);
    els.statCorrectLabel.textContent = "Correct";
    els.statPartialLabel.textContent = "Partial";
    els.statMissedLabel.textContent = "Missed";
  } else {
    els.statCorrect.textContent = String(live.answered);
    els.statPartial.textContent = String(live.flagged);
    els.statMissed.textContent = String(live.unanswered);
    els.statCorrectLabel.textContent = "Answered";
    els.statPartialLabel.textContent = "Flagged";
    els.statMissedLabel.textContent = "Open";
  }

  els.visibleCount.textContent = `${state.order.length} shown`;
  els.fileMeta.textContent = hasBank ? `${state.bankName} - ${state.bank.length} questions` : "No bank loaded";

  const meterBase = state.examSubmitted && finalResults ? finalResults.counts.correct : live.answered;
  const percentage = state.bank.length ? Math.round((meterBase / state.bank.length) * 100) : 0;
  els.meterFill.style.width = `${percentage}%`;

  if (!hasBank) {
    els.sessionText.textContent = "Carga un JSON para preparar el examen.";
  } else if (!state.examStarted) {
    els.sessionText.textContent = `${state.bank.length} preguntas listas. Inicia cuando estes ready.`;
  } else if (state.examSubmitted && finalResults) {
    els.sessionText.textContent = `Resultado: ${finalResults.counts.correct}/${finalResults.total} correctas.`;
  } else {
    els.sessionText.textContent = `${live.answered}/${state.bank.length} contestadas.`;
  }

  els.shuffleOrder.disabled = !hasBank || state.examStarted;
  els.exportProgress.disabled = !hasBank;
  els.resetProgress.disabled = !hasBank;
  els.startExam.disabled = !hasBank || (state.examStarted && !state.examSubmitted);
  els.startExam.textContent = state.examSubmitted ? "Nuevo examen" : state.examStarted ? "En curso" : "Iniciar 2h";
  els.submitExam.disabled = !state.examStarted || state.examSubmitted;
  els.submitExamBottom.disabled = !state.examStarted || state.examSubmitted;
  els.emptyStartExam.hidden = !hasBank || state.examStarted;
  els.emptyLoadFile.hidden = hasBank && !state.examStarted;
}

function renderFilters() {
  document.querySelectorAll(".filter-button").forEach((button) => {
    const resultOnly = ["incorrect", "partial"].includes(button.dataset.filter);
    button.disabled = resultOnly && !state.examSubmitted;
    button.classList.toggle("active", button.dataset.filter === state.filter);
  });
}

function renderQuestionList() {
  els.questionList.innerHTML = "";

  if (!state.order.length) {
    const empty = document.createElement("p");
    empty.className = "session-text";
    empty.textContent = state.bank.length ? "No hay preguntas con este filtro." : "Carga un banco para ver preguntas.";
    els.questionList.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const [orderIndex, bankIndex] of state.order.entries()) {
    const question = state.bank[bankIndex];
    const status = getQuestionStatus(question);
    const button = document.createElement("button");
    button.className = `question-button${orderIndex === state.activeOrderIndex ? " active" : ""}`;
    button.type = "button";
    button.dataset.orderIndex = String(orderIndex);
    button.innerHTML = `
      <span class="q-number">Q${question.number}</span>
      <span class="q-label">${escapeHtml(question.domain)}${isFlagged(question) ? " / flag" : ""}</span>
      <span class="dot ${status}" title="${statusLabel(status)}"></span>
    `;
    fragment.append(button);
  }
  els.questionList.append(fragment);
}

function renderQuestion() {
  const question = getCurrentQuestion();
  const shouldShowQuestion = Boolean(question) && (state.examStarted || state.examSubmitted);
  els.emptyState.hidden = shouldShowQuestion;
  els.quizCard.hidden = !shouldShowQuestion;

  if (!shouldShowQuestion) {
    renderEmptyState();
    renderReview(null);
    return;
  }

  const progress = getProgress(question);
  const selected = new Set(progress.selected ?? []);
  const multiSelect = isMultiSelect(question);
  const inputType = multiSelect ? "checkbox" : "radio";
  const canAnswer = state.examStarted && !state.examSubmitted;

  els.questionDomain.textContent = question.domain;
  els.questionTitle.textContent = `Question ${question.number}`;
  els.questionMode.textContent = multiSelect
    ? "Seleccion multiple: elige todas las que apliquen"
    : "Seleccion unica: elige una respuesta";
  els.questionMode.className = `question-mode ${multiSelect ? "multi" : "single"}`;
  els.questionStem.textContent = question.stem;
  els.flagQuestion.classList.toggle("active", isFlagged(question));
  els.flagQuestion.setAttribute("aria-pressed", String(isFlagged(question)));
  els.flagQuestion.disabled = !canAnswer && !state.examSubmitted;

  els.answerList.innerHTML = "";
  const fragment = document.createDocumentFragment();
  question.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "answer-option";

    if (state.examSubmitted) {
      label.classList.add("locked");
      if (option.isCorrect) label.classList.add("correct-answer");
      if (selected.has(optionIndex) && !option.isCorrect) label.classList.add("wrong-answer");
      if (selected.has(optionIndex) && option.isCorrect && progress.result === "partial") {
        label.classList.add("partial-answer");
      }
    }

    label.innerHTML = `
      <input type="${inputType}" name="answer" value="${optionIndex}" ${selected.has(optionIndex) ? "checked" : ""} ${canAnswer ? "" : "disabled"} />
      <span class="answer-text">${escapeHtml(option.text)}</span>
    `;
    fragment.append(label);
  });
  els.answerList.append(fragment);

  els.prevQuestion.disabled = state.activeOrderIndex <= 0;
  els.nextQuestion.disabled = state.activeOrderIndex >= state.order.length - 1;
  els.clearAnswer.disabled = !canAnswer;

  renderResult(question, progress);
  renderReview(question);
}

function renderEmptyState() {
  if (!state.bank.length) {
    els.emptyTitle.textContent = "Carga el JSON privado para iniciar.";
    els.emptyText.textContent = "El examen dura 2 horas y la correccion sale al final.";
  } else if (!state.examStarted) {
    els.emptyTitle.textContent = `${state.bank.length} preguntas cargadas.`;
    els.emptyText.textContent = "Pulsa Iniciar 2h para comenzar el examen.";
  } else {
    els.emptyTitle.textContent = "No hay preguntas para mostrar.";
    els.emptyText.textContent = "Cambia el filtro o reinicia el examen.";
  }
}

function renderResult(question, progress) {
  els.resultPanel.hidden = !state.examSubmitted;
  els.rationaleList.innerHTML = "";

  if (!state.examSubmitted) return;

  const result = progress.result || "unanswered";
  els.resultBadge.className = `result-badge ${result}`;
  els.resultBadge.textContent = statusLabel(result);
  els.resultText.textContent = buildResultText(progress);

  const fragment = document.createDocumentFragment();
  question.options.forEach((option, index) => {
    if (!option.rationale && !option.isCorrect) return;
    const item = document.createElement("div");
    item.className = "rationale-item";
    const marker = option.isCorrect ? "Correcta" : `Opcion ${index + 1}`;
    item.textContent = option.rationale ? `${marker}: ${option.rationale}` : marker;
    fragment.append(item);
  });
  els.rationaleList.append(fragment);
}

function buildResultText(progress) {
  const selectedCount = progress.selected?.length || 0;
  if (!selectedCount) return "No contestaste esta pregunta.";
  if (progress.result === "correct") return "Esta respuesta esta correcta.";
  if (progress.result === "partial") return "Esta respuesta quedo parcial.";
  return "Esta respuesta esta mala.";
}

function renderReview(question) {
  if (!question) {
    els.originalStatus.className = "status-pill neutral";
    els.originalStatus.textContent = state.examSubmitted ? "Final" : state.examStarted ? "En curso" : "Ready";
    els.originalAnswer.textContent = "-";
    els.correctAnswer.textContent = state.examSubmitted ? "-" : "Oculta hasta entregar";
    els.practiceProgress.textContent = "-";
    return;
  }

  const progress = getProgress(question);
  const status = getQuestionStatus(question);
  els.originalStatus.className = `status-pill ${status === "answered" ? "neutral" : status}`;
  els.originalStatus.textContent = statusLabel(status);
  els.originalAnswer.textContent = listAnswers(question, progress.selected || []);
  els.correctAnswer.textContent = state.examSubmitted ? listAnswers(question, question.correctIndexes) : "Oculta hasta entregar";
  els.practiceProgress.textContent = state.examSubmitted ? statusLabel(progress.result || "unanswered") : "Pendiente";
}

function renderFinalReport() {
  const results = state.finalResults || (state.examSubmitted ? buildFinalResults() : null);
  els.finalReport.hidden = !state.examSubmitted || !results;
  els.finalCounts.innerHTML = "";
  els.missedList.innerHTML = "";

  if (!state.examSubmitted || !results) return;

  els.finalScore.textContent = `${results.score}%`;
  els.finalScoreText.textContent = `${results.counts.correct} de ${results.total} correctas.`;
  els.finalCounts.innerHTML = `
    <span>Correctas: ${results.counts.correct}</span>
    <span>Parciales: ${results.counts.partial}</span>
    <span>Malas: ${results.counts.incorrect}</span>
    <span>Abiertas: ${results.counts.unanswered}</span>
  `;

  if (!results.missed.length) {
    const clean = document.createElement("p");
    clean.className = "session-text";
    clean.textContent = "No hubo preguntas malas.";
    els.missedList.append(clean);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of results.missed) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.questionId = item.id;
    button.innerHTML = `
      <strong>Q${item.number} - ${statusLabel(item.result)}</strong>
      <span>${escapeHtml(item.domain)}</span>
    `;
    fragment.append(button);
  }
  els.missedList.append(fragment);
}

function render() {
  renderFilters();
  renderStats();
  updateTimerDisplay();
  renderQuestionList();
  renderQuestion();
  renderFinalReport();
}

function listAnswers(question, indexes) {
  if (!indexes?.length) return "-";
  return indexes
    .map((index) => question.options[index]?.text)
    .filter(Boolean)
    .join("; ");
}

function getSelectedIndexes() {
  return [...els.answerList.querySelectorAll('input[name="answer"]:checked')].map((input) => Number(input.value));
}

function move(delta) {
  const next = state.activeOrderIndex + delta;
  if (next < 0 || next >= state.order.length) return;
  state.activeOrderIndex = next;
  render();
}

function chooseQuestion(orderIndex) {
  state.activeOrderIndex = orderIndex;
  render();
}

function clearCurrentAnswer() {
  if (!state.examStarted || state.examSubmitted) return;
  const question = getCurrentQuestion();
  if (!question) return;
  setCurrentProgress({ selected: [] });
  rebuildOrder(question.id);
  render();
}

function shuffleVisibleOrder() {
  if (state.examStarted) return;
  for (let i = state.order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.order[i], state.order[j]] = [state.order[j], state.order[i]];
  }
  state.activeOrderIndex = 0;
  render();
}

function exportProgress() {
  const payload = {
    bankName: state.bankName,
    bankHash: state.bankHash,
    exportedAt: new Date().toISOString(),
    examStarted: state.examStarted,
    examSubmitted: state.examSubmitted,
    startedAt: state.examStartedAt,
    submittedAt: state.submittedAt,
    durationMinutes: 120,
    finalResults: state.examSubmitted ? buildFinalResults() : null,
    progress: state.progress
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `exam-results-${state.bankHash || "export"}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function remainingMs() {
  if (!state.examStarted || state.examSubmitted || !state.examEndsAt) return EXAM_DURATION_MS;
  return Math.max(0, Number(state.examEndsAt) - Date.now());
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function isMultiSelect(question) {
  return question.correctIndexes.length > 1 || /^multi[_-]?select$/i.test(String(question.format || ""));
}

function updateTimerDisplay() {
  const timerBox = els.timerLabel.closest(".timer-box");
  timerBox.classList.remove("warning", "expired");

  if (state.examSubmitted) {
    els.timerLabel.textContent = "FINAL";
    timerBox.classList.add("expired");
    return;
  }

  const ms = remainingMs();
  els.timerLabel.textContent = formatTime(ms);
  if (state.examStarted && ms <= 10 * 60 * 1000) timerBox.classList.add("warning");
  if (state.examStarted && ms <= 0) timerBox.classList.add("expired");
}

function startTimerLoop() {
  if (state.timerId) clearInterval(state.timerId);
  if (!state.examStarted || state.examSubmitted) {
    state.timerId = null;
    updateTimerDisplay();
    return;
  }

  state.timerId = setInterval(() => {
    if (remainingMs() <= 0) {
      finalizeExam({ auto: true, silent: false });
      render();
      return;
    }
    updateTimerDisplay();
  }, 1000);
}

function questionToExportShape(question) {
  return {
    question: question.number,
    stem: question.stem,
    format: question.format,
    content_mapping_title: question.domain,
    options: question.options.map((option, index) => ({
      index: option.id || index + 1,
      text: option.text,
      rationale: option.rationale,
      is_correct: option.isCorrect,
      selected: false
    }))
  };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeAnswerText(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

els.loadFile.addEventListener("click", () => els.fileInput.click());
els.emptyLoadFile.addEventListener("click", () => els.fileInput.click());
els.emptyStartExam.addEventListener("click", startExam);
els.startExam.addEventListener("click", startExam);
els.submitExam.addEventListener("click", submitExam);
els.submitExamBottom.addEventListener("click", submitExam);

els.fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const rawText = await file.text();
    await loadFromText(rawText, file.name);
  } catch (error) {
    alert(error.message || "Could not load this JSON file.");
  } finally {
    event.target.value = "";
  }
});

els.loadSample.addEventListener("click", async () => {
  const rawText = JSON.stringify(SAMPLE_BANK);
  await loadFromText(rawText, "sample-questions.json");
});

els.rememberBank.addEventListener("change", () => {
  if (!els.rememberBank.checked) {
    localStorage.removeItem(BANK_KEY);
    return;
  }
  if (state.bank.length) {
    const payload = { questions: state.bank.map((question) => questionToExportShape(question)) };
    saveRememberedBank(JSON.stringify(payload), state.bankName);
  }
});

els.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  els.dropZone.classList.add("dragging");
});

els.dropZone.addEventListener("dragleave", () => {
  els.dropZone.classList.remove("dragging");
});

els.dropZone.addEventListener("drop", async (event) => {
  event.preventDefault();
  els.dropZone.classList.remove("dragging");
  const file = event.dataTransfer?.files?.[0];
  if (!file) return;
  try {
    await loadFromText(await file.text(), file.name);
  } catch (error) {
    alert(error.message || "Could not load this JSON file.");
  }
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.disabled) return;
    state.filter = button.dataset.filter;
    rebuildOrder();
    render();
  });
});

els.questionList.addEventListener("click", (event) => {
  const button = event.target.closest(".question-button");
  if (!button) return;
  chooseQuestion(Number(button.dataset.orderIndex));
});

els.missedList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-question-id]");
  if (!button) return;
  state.filter = "all";
  rebuildOrder(button.dataset.questionId);
  render();
});

els.prevQuestion.addEventListener("click", () => move(-1));
els.nextQuestion.addEventListener("click", () => move(1));
els.shuffleOrder.addEventListener("click", shuffleVisibleOrder);
els.clearAnswer.addEventListener("click", clearCurrentAnswer);
els.exportProgress.addEventListener("click", exportProgress);
els.resetProgress.addEventListener("click", resetExam);

els.flagQuestion.addEventListener("click", () => {
  const question = getCurrentQuestion();
  if (!question || state.examSubmitted) return;
  setCurrentProgress({ flagged: !isFlagged(question), selected: getSelectedIndexes() });
  rebuildOrder(question.id);
  render();
});

els.answerList.addEventListener("change", () => {
  if (!state.examStarted || state.examSubmitted) return;
  const question = getCurrentQuestion();
  if (!question) return;
  setCurrentProgress({ selected: getSelectedIndexes(), checked: false, result: undefined });
  rebuildOrder(question.id);
  render();
});

document.addEventListener("keydown", (event) => {
  if (!state.bank.length || (!state.examStarted && !state.examSubmitted)) return;
  if (event.key === "ArrowLeft") move(-1);
  if (event.key === "ArrowRight") move(1);
});

(async function bootstrap() {
  if (globalThis.PRIVATE_QUESTION_BANK) {
    try {
      await loadFromText(JSON.stringify(globalThis.PRIVATE_QUESTION_BANK), "questions.private.js");
      return;
    } catch {
      // Fall through to remembered/imported banks if the private bundle is malformed.
    }
  }

  try {
    const saved = JSON.parse(localStorage.getItem(BANK_KEY) || "null");
    if (saved?.rawText) {
      els.rememberBank.checked = true;
      await loadFromText(saved.rawText, saved.name || "remembered-bank.json");
      return;
    }
  } catch {
    localStorage.removeItem(BANK_KEY);
  }
  render();
})();
