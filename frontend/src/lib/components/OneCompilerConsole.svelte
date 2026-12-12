<script lang="ts">
  import { onMount } from 'svelte';
  import type { LanguageOption } from '../languages';
  import type { AiAnalysisResult } from '../ai';

  interface ConsoleEntry {
    id: number;
    level: 'log' | 'info' | 'warn' | 'error';
    text: string;
  }

  interface Props {
    fileName: string;
    code: string;
    language: LanguageOption | null;
    autoRunSignal?: number;
    activePanelTab?: 'terminal' | 'ai';
    aiResult?: AiAnalysisResult | null;
    aiLoading?: boolean;
    aiError?: string;
    canReanalyzeProject?: boolean;
    onAnalyzeFile?: () => void;
    onAnalyzeProject?: () => void;
    onClose?: () => void;
  }

  let {
    fileName,
    code,
    language,
    autoRunSignal = 0,
    activePanelTab = $bindable<'terminal' | 'ai'>('terminal'),
    aiResult = null,
    aiLoading = false,
    aiError = '',
    canReanalyzeProject = true,
    onAnalyzeFile,
    onAnalyzeProject,
    onClose
  }: Props = $props();

  let logs = $state<ConsoleEntry[]>([]);
  let previewSrcdoc = $state('');
  let jsRunnerSrcdoc = $state('');
  let statusText = $state('Siap dijalankan');
  let activeRunId = $state(0);
  let nextEntryId = 1;
  let lastAutoSignal = -1;

  function buildConsoleBridge(runId: number): string {
    const openTag = '<scr' + 'ipt>';
    const closeTag = '</scr' + 'ipt>';
    return `${openTag}
(function() {
  var id = ${runId};
  function formatVal(v) {
    if (typeof v === 'string') return v;
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    if (v instanceof Error) return v.stack || v.message || String(v);
    try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
  }
  function emit(level, args) {
    var list = [];
    for (var i = 0; i < args.length; i++) list.push(formatVal(args[i]));
    parent.postMessage({ type: 'excode-console', runId: id, level: level, text: list.join(' ') }, '*');
  }
  console.log = function() { emit('log', arguments); };
  console.info = function() { emit('info', arguments); };
  console.warn = function() { emit('warn', arguments); };
  console.error = function() { emit('error', arguments); };
  window.addEventListener('error', function(e) {
    emit('error', [e.message || 'Runtime error']);
  });
})();
${closeTag}`;
  }

  function buildJsRunnerDoc(runId: number, userCode: string): string {
    const openTag = '<scr' + 'ipt>';
    const closeTag = '</scr' + 'ipt>';
    const bridge = buildConsoleBridge(runId);
    return `<!doctype html>
<html>
<head><meta charset="utf-8" />${bridge}</head>
<body>
${openTag}
(function() {
  try {
    var fn = new Function(${JSON.stringify(userCode)});
    fn();
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
  } finally {
    parent.postMessage({ type: 'excode-done', runId: ${runId} }, '*');
  }
})();
${closeTag}
</body>
</html>`;
  }

  function buildHtmlPreviewDoc(runId: number, htmlCode: string): string {
    const openTag = '<scr' + 'ipt>';
    const closeTag = '</scr' + 'ipt>';
    const bridge = buildConsoleBridge(runId);
    const doneScript = `${openTag}parent.postMessage({ type: 'excode-done', runId: ${runId} }, '*');${closeTag}`;

    if (/<head[^>]*>/i.test(htmlCode)) {
      return htmlCode.replace(/<head([^>]*)>/i, `<head$1>${bridge}`) + doneScript;
    }
    return `<!doctype html><html><head><meta charset="utf-8" />${bridge}</head><body>${htmlCode}${doneScript}</body></html>`;
  }

  function buildCssPreviewDoc(cssCode: string): string {
    const safeCss = cssCode.replace(/<\/style/gi, '<\\/style');
    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>${safeCss}</style>
</head>
<body style="margin:0;padding:16px;font-family:sans-serif;">
  <div class="card">
    <h2>Preview CSS</h2>
    <p>Contoh elemen HTML untuk menguji style CSS dari <strong>${fileName || 'Testing.css'}</strong>.</p>
    <button type="button">Contoh Tombol</button>
  </div>
</body>
</html>`;
  }

  function clearConsole() {
    logs = [];
    previewSrcdoc = '';
    jsRunnerSrcdoc = '';
    statusText = 'Console dibersihkan';
  }

  function appendLog(level: ConsoleEntry['level'], text: string) {
    logs = [
      ...logs,
      {
        id: nextEntryId++,
        level,
        text
      }
    ];
  }

  async function runBackendCode(runId: number, lang: LanguageOption, sourceCode: string, currentFile: string) {
    previewSrcdoc = '';
    jsRunnerSrcdoc = '';
    statusText = `Menjalankan ${lang.label}...`;

    try {
      const response = await fetch('/api/code/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang.id,
          code: sourceCode,
          file_name: currentFile
        })
      });

      const payload = await response.json().catch(() => null);
      if (runId !== activeRunId) return;

      if (!response.ok || !payload?.success) {
        appendLog('error', payload?.message || `Gagal menjalankan kode ${lang.label} (HTTP ${response.status})`);
        statusText = 'Eksekusi gagal';
        return;
      }

      const data = payload.data as {
        language?: string;
        version?: string;
        stdout?: string;
        stderr?: string;
        compile_output?: string;
        exit_code?: number;
      };

      let hasOutput = false;
      if (data?.compile_output?.trim()) {
        appendLog('error', data.compile_output.trimEnd());
        hasOutput = true;
      }
      if (data?.stdout) {
        appendLog('log', data.stdout.replace(/\r?\n$/, ''));
        hasOutput = true;
      }
      if (data?.stderr) {
        appendLog('error', data.stderr.replace(/\r?\n$/, ''));
        hasOutput = true;
      }
      if (!hasOutput) {
        appendLog('info', '(Program selesai tanpa output)');
      }

      const exitCode = data?.exit_code ?? 0;
      const versionSuffix = data?.version ? ` ${data.version}` : '';
      statusText =
        exitCode === 0
          ? `Selesai (${lang.label}${versionSuffix})`
          : `Error exit code ${exitCode}`;
    } catch (err) {
      if (runId !== activeRunId) return;
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', `Gagal terhubung ke backend runner: ${msg}`);
      statusText = 'Koneksi runner gagal';
    }
  }

  export function runCode(_showNativeAlertForThirdParty: boolean = true) {
    if (!fileName) {
      statusText = 'Belum ada file terbuka';
      return;
    }

    const runId = activeRunId + 1;
    activeRunId = runId;
    logs = [];
    statusText = 'Menjalankan...';

    if (language?.runMode === 'browser-html' || language?.id === 'html' || language?.id === 'blade') {
      jsRunnerSrcdoc = '';
      previewSrcdoc = buildHtmlPreviewDoc(runId, code);
      return;
    }

    if (language?.runMode === 'browser-css' || language?.id === 'css') {
      jsRunnerSrcdoc = '';
      previewSrcdoc = buildCssPreviewDoc(code);
      statusText = 'Preview CSS diperbarui';
      return;
    }

    if (language?.runMode === 'preview-text') {
      previewSrcdoc = '';
      jsRunnerSrcdoc = '';
      if (language.id === 'json') {
        try {
          const parsed = JSON.parse(code);
          appendLog('log', JSON.stringify(parsed, null, 2));
          statusText = 'JSON valid';
        } catch (err) {
          appendLog('error', `JSON tidak valid: ${err instanceof Error ? err.message : String(err)}`);
          statusText = 'JSON error';
        }
        return;
      }
      appendLog('info', `File ${language.label} (${fileName}) siap dibaca dan dibedah di editor.`);
      statusText = `${language.label} siap`;
      return;
    }

    if (language?.runMode === 'backend') {
      void runBackendCode(runId, language, code, fileName);
      return;
    }

    // Default: JavaScript runner in browser
    previewSrcdoc = '';
    jsRunnerSrcdoc = buildJsRunnerDoc(runId, code);
  }

  $effect(() => {
    if (autoRunSignal > 0 && autoRunSignal !== lastAutoSignal) {
      lastAutoSignal = autoRunSignal;
      if (language) {
        runCode(false);
      } else {
        logs = [];
        previewSrcdoc = '';
        jsRunnerSrcdoc = '';
        statusText = 'Siap dijalankan';
      }
    }
  });

  onMount(() => {
    function handleMessage(event: MessageEvent) {
      const data = event.data;
      if (!data || typeof data !== 'object' || data.runId !== activeRunId) return;

      if (data.type === 'excode-console') {
        logs = [
          ...logs,
          {
            id: nextEntryId++,
            level: data.level ?? 'log',
            text: String(data.text ?? '')
          }
        ];
      } else if (data.type === 'excode-done') {
        statusText = 'Eksekusi selesai';
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  });

  function getLogClass(level: ConsoleEntry['level']): string {
    switch (level) {
      case 'error':
        return 'text-rose-400';
      case 'warn':
        return 'text-amber-300';
      case 'info':
        return 'text-sky-300';
      default:
        return 'text-emerald-400';
    }
  }

  function getExecutionBadgeClass(execType: string): string {
    switch ((execType || '').toLowerCase()) {
      case 'parallel':
        return 'bg-purple-100 text-purple-700';
      case 'async':
        return 'bg-amber-100 text-amber-700';
      case 'event':
        return 'bg-sky-100 text-[#1899d6]';
      default:
        return 'bg-emerald-100 text-emerald-700';
    }
  }

  function getExecutionLabel(execType: string): string {
    switch ((execType || '').toLowerCase()) {
      case 'parallel':
        return 'Jalan Bareng';
      case 'async':
        return 'Di Belakang Layar';
      case 'event':
        return 'Saat Dipicu';
      default:
        return 'Berurutan';
    }
  }
</script>

<section class="w-full h-full min-h-0 flex flex-col">
  <div class="overflow-hidden bg-white flex flex-col flex-1 min-h-[240px] sm:min-h-[320px]">
    
    <!-- Header Console ala OneCompiler + Tab Bedah AI -->
    <div class="bg-[#f8fafc] border-b-2 border-[#e5e5e5] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 bg-gray-100 p-0.5 rounded-xl border border-gray-200">
        <button
          type="button"
          onclick={() => (activePanelTab = 'terminal')}
          class="px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer {activePanelTab === 'terminal'
            ? 'bg-white text-gray-800 shadow-2xs'
            : 'text-gray-500 hover:text-gray-700'}"
        >
          &gt;_ Console
        </button>
        <button
          type="button"
          onclick={() => (activePanelTab = 'ai')}
          class="px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer flex items-center gap-1 {activePanelTab === 'ai'
            ? 'bg-white text-[#1899d6] shadow-2xs'
            : 'text-gray-500 hover:text-gray-700'}"
        >
          <span>Bedah AI</span>
          {#if aiLoading}
            <span class="w-1.5 h-1.5 rounded-full bg-[#1cb0f6] animate-ping"></span>
          {/if}
        </button>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        {#if activePanelTab === 'terminal'}
          <button
            type="button"
            onclick={clearConsole}
            class="duo-btn duo-outline px-2.5 py-1.5 text-[11px]"
            title="Bersihkan Console"
          >
            Clear
          </button>
          <button
            type="button"
            onclick={() => runCode(true)}
            class="duo-btn duo-green px-3.5 py-1.5 text-xs gap-1"
            title="Jalankan Kode di Console"
          >
            <span>▶</span>
            <span>Jalankan</span>
          </button>
        {:else}
          {#if onAnalyzeFile}
            <button
              type="button"
              onclick={onAnalyzeFile}
              disabled={aiLoading}
              class="duo-btn duo-outline px-2.5 py-1.5 text-[11px] disabled:opacity-50"
            >
              Analisis File
            </button>
          {/if}
          {#if onAnalyzeProject}
            <button
              type="button"
              onclick={onAnalyzeProject}
              disabled={aiLoading || !canReanalyzeProject}
              title={canReanalyzeProject
                ? 'Analisis ulang alur proyek dengan Gemini AI'
                : 'Belum ada perubahan logic yang berarti sejak analisis terakhir'}
              class="px-3 py-1.5 text-[11px] font-black rounded-xl border-b-4 transition-all {canReanalyzeProject
                ? 'duo-btn duo-blue'
                : 'bg-gray-200 text-gray-500 border-gray-300 cursor-not-allowed'} disabled:opacity-70"
            >
              Analisis Proyek
            </button>
          {/if}
        {/if}
        {#if onClose}
          <button
            type="button"
            onclick={onClose}
            class="w-7 h-7 rounded-xl flex items-center justify-center text-gray-400 hover:bg-rose-100 hover:text-rose-600 font-black text-base transition-colors cursor-pointer"
            title="Tutup Panel"
            aria-label="Tutup Panel"
          >
            ×
          </button>
        {/if}
      </div>
    </div>

    <!-- Body Console / Bedah AI -->
    <div class="flex-1 flex flex-col gap-3 p-3.5 overflow-y-auto bg-[#fbfcfd]">
      {#if activePanelTab === 'ai'}
        {#if aiLoading}
          <div class="rounded-2xl border-2 border-[#bae6fd] bg-[#f0faff] p-5 text-center space-y-2">
            <p class="text-xs font-black text-[#1899d6] animate-pulse">
              Gemini AI sedang memetakan fungsi dan alur eksekusi kode...
            </p>
            <p class="text-[11px] font-bold text-gray-500">
              Mengidentifikasi entry point, urutan proses, serta kode yang berjalan bersamaan.
            </p>
          </div>
        {:else if aiError}
          <div class="rounded-2xl border-2 border-rose-200 bg-rose-50 p-4 space-y-2 text-rose-700">
            <p class="text-xs font-black">Analisis AI belum bisa dijalankan</p>
            <p class="text-xs font-bold leading-relaxed">{aiError}</p>
          </div>
        {:else if aiResult}
          <div class="space-y-3">
            <div class="rounded-2xl border-2 border-[#e5e5e5] bg-white p-3.5 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-black uppercase tracking-wider text-[#1899d6]">Ini Proyek Apa Sih?</span>
                {#if aiResult.model}
                  <span class="text-[10px] font-bold text-gray-400">{aiResult.model}</span>
                {/if}
              </div>
              <p class="text-xs font-bold text-gray-700 leading-relaxed">{aiResult.project_summary}</p>
              {#if aiResult.entry_points?.length}
                <div class="pt-1 flex flex-wrap gap-1.5">
                  {#each aiResult.entry_points as ep}
                    <span class="text-[10px] font-black bg-[#ddf4ff] text-[#1899d6] px-2 py-0.5 rounded-lg">
                      Mulai dari: {ep}
                    </span>
                  {/each}
                </div>
              {/if}
            </div>

            {#if aiResult.parallel_notes}
              <div class="rounded-2xl border-2 border-purple-200 bg-purple-50/70 p-3.5 space-y-1">
                <span class="text-[11px] font-black uppercase tracking-wider text-purple-700">Yang Jalan Barengan / Di Belakang Layar</span>
                <p class="text-xs font-bold text-purple-900 leading-relaxed">{aiResult.parallel_notes}</p>
              </div>
            {/if}

            {#if aiResult.execution_flow?.length}
              <div class="rounded-2xl border-2 border-[#e5e5e5] bg-white p-3.5 space-y-2">
                <span class="text-[11px] font-black uppercase tracking-wider text-gray-500">Urutan Jalan Kodenya</span>
                <div class="space-y-2">
                  {#each aiResult.execution_flow as flow}
                    <div class="p-2.5 rounded-xl bg-gray-50 border border-gray-200 space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-black text-gray-800">{flow.step}. {flow.title}</span>
                        <span class="text-[10px] font-black px-2 py-0.5 rounded-full {getExecutionBadgeClass(flow.execution)}">
                          {getExecutionLabel(flow.execution)}
                        </span>
                      </div>
                      <p class="text-[11px] font-bold text-gray-600 leading-relaxed">{flow.detail}</p>
                      {#if flow.files}
                        <p class="text-[10px] font-bold text-gray-400 truncate">File: {flow.files}</p>
                      {/if}
                    </div>
                  {/each}
                </div>
              </div>
            {/if}

            {#if aiResult.functions?.length}
              <div class="rounded-2xl border-2 border-[#e5e5e5] bg-white p-3.5 space-y-2">
                <span class="text-[11px] font-black uppercase tracking-wider text-gray-500">Fungsi & Bagian Penting</span>
                <div class="space-y-2">
                  {#each aiResult.functions as fn}
                    <div class="p-2.5 rounded-xl bg-[#fbfcfd] border border-gray-200 space-y-0.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-black text-[#1899d6] truncate">{fn.name}</span>
                        <span class="text-[10px] font-bold text-gray-400 truncate max-w-[120px]">{fn.file}</span>
                      </div>
                      <p class="text-[11px] font-bold text-gray-700">{fn.role}</p>
                      {#if fn.runs_with}
                        <p class="text-[10px] font-bold text-purple-600">Alur: {fn.runs_with}</p>
                      {/if}
                    </div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
        {:else}
          <div class="rounded-2xl border-2 border-dashed border-gray-200 bg-white p-6 text-center space-y-2">
            <p class="text-xs font-black text-gray-700">Bedah Proyek & Alur Kode dengan Gemini AI</p>
            <p class="text-[11px] font-bold text-gray-400 leading-relaxed">
              Klik <strong>Analisis Proyek</strong> atau <strong>Analisis File</strong> di atas untuk memetakan fungsi, urutan eksekusi, dan proses yang berjalan bersamaan.
            </p>
          </div>
        {/if}
      {:else}
      
      <!-- Alert Khusus Bahasa yang Membutuhkan Pihak Ketiga -->
      {#if language?.requiresThirdParty}
        <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-amber-900 shadow-2xs animate-pop">
          <div class="flex items-start gap-2.5">
            <svg class="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <div class="space-y-1">
              <h4 class="text-xs font-black uppercase tracking-wide text-amber-800">
                Console Ini Tidak Bisa Digunakan ({language.label})
              </h4>
              <p class="text-xs font-bold leading-relaxed text-amber-900/90">
                {language.thirdPartyAlert}
              </p>
            </div>
          </div>
        </div>
      {/if}

      <!-- Preview Visual untuk HTML / CSS -->
      {#if (language?.runMode === 'browser-html' || language?.runMode === 'browser-css' || language?.id === 'html' || language?.id === 'blade' || language?.id === 'css') && previewSrcdoc}
        <div class="flex flex-col border-2 border-[#e5e5e5] rounded-2xl overflow-hidden bg-white min-h-[190px] flex-1">
          <div class="px-3 py-1.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-[11px] font-extrabold text-gray-500">
            <span class="inline-flex items-center gap-1.5">
              <svg class="w-3.5 h-3.5 text-[#1cb0f6]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></svg>
              Live Preview ({language.id.toUpperCase()})
            </span>
            <span class="text-[10px] text-emerald-600 font-black">Sandboxed</span>
          </div>
          <iframe
            title="Preview Output"
            sandbox="allow-scripts"
            srcdoc={previewSrcdoc}
            class="w-full flex-1 bg-white min-h-[160px]"
          ></iframe>
        </div>
      {/if}

      <!-- Terminal Output Log ala OneCompiler -->
      <div class="flex flex-col flex-1 min-h-[160px] rounded-2xl overflow-hidden border-2 border-slate-800 bg-slate-900 shadow-inner">
        <div class="px-3 py-1.5 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between text-[11px] font-bold text-slate-300">
          <span>Output Terminal</span>
          <span class="text-[10px] text-slate-400">{logs.length} baris log</span>
        </div>

        <div class="p-3.5 flex-1 overflow-y-auto code-font text-xs space-y-1.5">
          {#if language?.requiresThirdParty}
            <p class="text-amber-300/90">
              // Console tidak tersedia untuk {language.label}. Jalankan melalui {language.thirdPartyTools}.
            </p>
          {:else if logs.length === 0}
            <p class="text-slate-500">
              {#if language?.id === 'html' || language?.id === 'blade'}
                // Klik "Jalankan" untuk merender HTML/Blade & melihat console.log dari &lt;script&gt;...
              {:else if language?.id === 'css'}
                // Klik "Jalankan" untuk melihat preview style CSS pada elemen contoh...
              {:else}
                // Klik "Jalankan" untuk melihat output console di sini...
              {/if}
            </p>
          {:else}
            {#each logs as entry (entry.id)}
              <div class="whitespace-pre-wrap break-words {getLogClass(entry.level)}">
                {entry.text}
              </div>
            {/each}
          {/if}
        </div>
      </div>
      {/if}
    </div>

    <!-- Hidden Sandbox Runner untuk JavaScript -->
    {#if jsRunnerSrcdoc}
      <iframe
        title="JS Sandbox Runner"
        sandbox="allow-scripts"
        srcdoc={jsRunnerSrcdoc}
        class="hidden"
      ></iframe>
    {/if}
  </div>
</section>
