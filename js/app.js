// ================= STATE APLIKASI =================
let rawLines = [];
let executionTrace = [];
let currentStep = -1;
let quizMode = true;
let waitingForQuizAnswer = false;
let xp = 120;
let hearts = 5;
let streak = 5;

// ================= INISIALISASI AWAL =================
window.addEventListener("DOMContentLoaded", () => {
  loadDemoRepos();
  loadSample("js");
});

// ================= LOAD & INIT KODE =================
function loadSample(key, customPath) {
  const sample = SAMPLE_CODES[key];
  if (!sample) return;
  document.getElementById("currentFileName").textContent = customPath || sample.filename;
  document.getElementById("fileBadge").textContent = sample.lang;
  initCodeVisualizer(sample.code);
}

function initCodeVisualizer(codeText) {
  document.getElementById("rawCodeInput").value = codeText;
  rawLines = codeText.split("\n");
  executionTrace = buildUniversalTrace(rawLines);
  renderCodeLines();
  resetVisualizer();
}

// ================= RENDER UI & INTERAKSI VISUALIZER =================
function renderCodeLines() {
  const container = document.getElementById("codeLinesContainer");
  container.innerHTML = "";
  rawLines.forEach((line, idx) => {
    const row = document.createElement("div");
    row.id = `code-line-${idx}`;
    row.className = "px-3 py-1.5 rounded-lg flex items-center gap-3 transition-all";
    row.innerHTML = `
      <span class="w-6 text-right text-gray-400 select-none text-xs font-bold">${idx + 1}</span>
      <span class="w-4 text-center" id="pointer-${idx}"></span>
      <pre class="flex-1 overflow-x-auto text-gray-800">${escapeHtml(line || " ")}</pre>
    `;
    container.appendChild(row);
  });
}

function nextStep() {
  if (waitingForQuizAnswer) return;

  if (currentStep < executionTrace.length - 1) {
    currentStep++;
    const stepData = executionTrace[currentStep];

    // Jika Mode Tantangan ON dan baris ini mengubah angka/variabel, munculkan Kuis Tebakan dulu!
    if (quizMode && stepData.type === "assign" && typeof stepData.newValue === "number") {
      triggerQuizForStep(stepData);
      return;
    }

    applyStepVisuals(stepData);
  } else {
    // Selesai semua baris!
    celebrateCompletion();
  }
}

function prevStep() {
  if (currentStep > 0) {
    waitingForQuizAnswer = false;
    document.getElementById("quizChallengeCard").classList.add("hidden");
    currentStep--;
    applyStepVisuals(executionTrace[currentStep]);
  } else {
    resetVisualizer();
  }
}

function triggerQuizForStep(stepData) {
  waitingForQuizAnswer = true;
  highlightActiveLine(stepData.lineIndex);
  updateProgressBar();

  const card = document.getElementById("quizChallengeCard");
  const qText = document.getElementById("quizQuestionText");
  const grid = document.getElementById("quizOptionsGrid");

  card.classList.remove("hidden");
  qText.textContent = `Perhatikan baris ${stepData.lineIndex + 1}! Berapa nilai '${stepData.changedVar}' sekarang?`;

  const correct = stepData.newValue;
  const options = Array.from(
    new Set([
      correct,
      correct + 5000,
      Math.max(0, correct - 5000),
      correct * 2 + 10
    ])
  )
    .slice(0, 4)
    .sort(() => Math.random() - 0.5);

  grid.innerHTML = "";
  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.className = "duo-btn duo-outline py-3 text-base";
    btn.textContent = opt;
    btn.onclick = () => checkQuizAnswer(opt, correct, stepData, btn);
    grid.appendChild(btn);
  });

  setBottomFeedback(
    "🦉",
    "GILIRAN KAMU MENEBAK!",
    `Kira-kira setelah baris ke-${stepData.lineIndex + 1} dijalankan, berapa isi laci '${stepData.changedVar}'?`,
    "neutral"
  );
  document.getElementById("nextBtn").disabled = true;
}

function checkQuizAnswer(selected, correct, stepData, btnEl) {
  if (selected === correct) {
    btnEl.className = "duo-btn duo-green py-3 text-base";
    xp += 15;
    document.getElementById("xpCount").textContent = xp;
    waitingForQuizAnswer = false;
    document.getElementById("nextBtn").disabled = false;

    setTimeout(() => {
      document.getElementById("quizChallengeCard").classList.add("hidden");
      applyStepVisuals(stepData, true);
    }, 550);
  } else {
    btnEl.className = "duo-btn bg-red-500 border-b-4 border-red-700 text-white py-3 text-base";
    hearts = Math.max(0, hearts - 1);
    document.getElementById("heartCount").textContent = hearts;
    setBottomFeedback(
      "🙈",
      "UPS, BELUM TEPAT!",
      "Coba hitung lagi operasi matematika pada baris yang disorot kuning!",
      "error"
    );
  }
}

function applyStepVisuals(stepData, fromQuizSuccess = false) {
  highlightActiveLine(stepData.lineIndex);
  updateProgressBar();
  renderMemoryRack(stepData.memory, stepData.changedVar);
  renderConditionAndConsole(stepData);

  document.getElementById("prevBtn").disabled = currentStep <= 0;
  const nextBtn = document.getElementById("nextBtn");
  nextBtn.disabled = false;
  nextBtn.textContent = currentStep === executionTrace.length - 1 ? "SELESAIKAN 🎉" : "JALANKAN BARIS ▶";

  if (fromQuizSuccess) {
    setBottomFeedback("🎉", "TEBAKANMU BENAR! (+15 XP)", stepData.explanation, "success");
  } else {
    setBottomFeedback("🦉", `BARIS KE-${stepData.lineIndex + 1} DIEKSEKUSI`, stepData.explanation, "neutral");
  }
}

function highlightActiveLine(lineIdx) {
  rawLines.forEach((_, idx) => {
    const row = document.getElementById(`code-line-${idx}`);
    const ptr = document.getElementById(`pointer-${idx}`);
    if (!row || !ptr) return;
    if (idx === lineIdx) {
      row.classList.add("active-line");
      ptr.textContent = "▶";
      ptr.className = "w-4 text-center text-amber-500 font-black animate-bounce";
      row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else {
      row.classList.remove("active-line");
      ptr.textContent = "";
    }
  });
}

function renderMemoryRack(memoryObj, changedVar) {
  const rack = document.getElementById("memoryRack");
  const keys = Object.keys(memoryObj);
  document.getElementById("memoryCountBadge").textContent = `${keys.length} Laci`;

  if (keys.length === 0) {
    rack.innerHTML = `
      <div class="col-span-2 flex flex-col items-center justify-center text-gray-400 py-8 text-center">
        <span class="text-3xl mb-1">📦</span>
        <p class="text-xs font-bold">Belum ada variabel yang disimpan di memori.</p>
      </div>`;
    return;
  }

  rack.innerHTML = "";
  keys.forEach(k => {
    const val = memoryObj[k];
    const isJustUpdated = k === changedVar;
    const card = document.createElement("div");
    card.className = `duo-card p-3 flex flex-col justify-between ${isJustUpdated ? "animate-update border-[#58cc02]" : ""}`;
    card.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-black px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 code-font">${escapeHtml(k)}</span>
        <span class="text-xs">${typeof val === "number" ? "🔢" : "🔤"}</span>
      </div>
      <div class="mt-2 text-lg font-black text-gray-800 code-font truncate">
        ${escapeHtml(JSON.stringify(val))}
      </div>
    `;
    rack.appendChild(card);
  });
}

function renderConditionAndConsole(stepData) {
  const condBox = document.getElementById("conditionBadgeContainer");
  if (stepData.type === "condition") {
    condBox.classList.remove("hidden");
    document.getElementById("conditionExpr").textContent = stepData.conditionExpr;
    const resBadge = document.getElementById("conditionResult");
    if (stepData.conditionResult) {
      condBox.className = "mb-3 p-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 flex items-center justify-between animate-pop";
      resBadge.className = "text-xs font-black px-2.5 py-0.5 rounded-full bg-emerald-500 text-white";
      resBadge.textContent = "TRUE (BENAR)";
    } else {
      condBox.className = "mb-3 p-3 rounded-xl border-2 border-rose-300 bg-rose-50 flex items-center justify-between animate-pop";
      resBadge.className = "text-xs font-black px-2.5 py-0.5 rounded-full bg-rose-500 text-white";
      resBadge.textContent = "FALSE (LEWATI)";
    }
  } else {
    condBox.classList.add("hidden");
  }

  const consoleBox = document.getElementById("consoleBox");
  if (!stepData.logs || stepData.logs.length === 0) {
    consoleBox.innerHTML = `<span class="text-slate-500">// Output console/echo akan tampil di sini...</span>`;
  } else {
    consoleBox.innerHTML = stepData.logs.map(l => `<div>&gt; ${escapeHtml(l)}</div>`).join("");
  }
}

function updateProgressBar() {
  const total = executionTrace.length || 1;
  const current = currentStep + 1;
  const pct = Math.min(100, Math.round((current / total) * 100));
  document.getElementById("progressBar").style.width = `${pct}%`;
  document.getElementById("stepCounterText").textContent = `${Math.max(0, current)} / ${total}`;
}

function resetVisualizer() {
  currentStep = -1;
  waitingForQuizAnswer = false;
  document.getElementById("quizChallengeCard").classList.add("hidden");
  document.getElementById("conditionBadgeContainer").classList.add("hidden");
  document.getElementById("progressBar").style.width = "0%";
  document.getElementById("stepCounterText").textContent = `0 / ${executionTrace.length}`;
  document.getElementById("prevBtn").disabled = true;
  document.getElementById("nextBtn").disabled = false;
  document.getElementById("nextBtn").textContent = "JALANKAN BARIS ▶";
  highlightActiveLine(-1);
  renderMemoryRack({}, null);
  document.getElementById("consoleBox").innerHTML = `<span class="text-slate-500">// Output console/echo akan tampil di sini...</span>`;
  setBottomFeedback(
    "🦉",
    "SIAP MEMBEDAH KODE!",
    "Klik tombol hijau di kanan untuk melihat jalannya logika kodingan baris demi baris!",
    "neutral"
  );
}

function celebrateCompletion() {
  xp += 25;
  streak += 1;
  document.getElementById("xpCount").textContent = xp;
  document.getElementById("streakCount").textContent = streak;
  setBottomFeedback(
    "🏆",
    "LUAR BIASA! EKSEKUSI SELESAI (+25 XP)",
    "Kamu sudah membedah seluruh alur logika di file ini sampai tuntas!",
    "success"
  );
  document.getElementById("nextBtn").textContent = "ULANGI LAGI ↺";
  document.getElementById("nextBtn").onclick = () => {
    document.getElementById("nextBtn").onclick = nextStep;
    resetVisualizer();
  };
}

function setBottomFeedback(emoji, title, desc, mood) {
  const bar = document.getElementById("bottomBar");
  const avatar = document.getElementById("mascotAvatar");
  document.getElementById("explanationTitle").textContent = title;
  document.getElementById("explanationText").textContent = desc;
  avatar.textContent = emoji;

  if (mood === "success") {
    bar.className = "bg-[#d7ffb8] border-t-2 border-[#58cc02] px-6 py-4 sticky bottom-0 z-20 transition-colors";
  } else if (mood === "error") {
    bar.className = "bg-[#ffdfe0] border-t-2 border-[#ff4b4b] px-6 py-4 sticky bottom-0 z-20 transition-colors";
  } else {
    bar.className = "bg-white border-t-2 border-gray-200 px-6 py-4 sticky bottom-0 z-20 transition-colors";
  }
}

function toggleQuizMode() {
  quizMode = !quizMode;
  const btn = document.getElementById("quizModeBtn");
  if (quizMode) {
    btn.classList.add("selected");
    btn.textContent = "🎯 Mode Tantangan: ON";
  } else {
    btn.classList.remove("selected");
    btn.textContent = "👀 Mode Nonton: ON";
    waitingForQuizAnswer = false;
    document.getElementById("quizChallengeCard").classList.add("hidden");
    document.getElementById("nextBtn").disabled = false;
  }
}

function toggleEditMode() {
  const linesBox = document.getElementById("codeLinesContainer");
  const editorBox = document.getElementById("codeEditorContainer");
  linesBox.classList.toggle("hidden");
  editorBox.classList.toggle("hidden");
}

function applyEditedCode() {
  const newCode = document.getElementById("rawCodeInput").value;
  toggleEditMode();
  initCodeVisualizer(newCode);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
