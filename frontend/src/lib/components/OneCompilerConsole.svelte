<script lang="ts">
  import { onMount } from 'svelte';
  import type { LanguageOption } from '../languages';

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
    onClose?: () => void;
  }

  let { fileName, code, language, autoRunSignal = 0, onClose }: Props = $props();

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

  export function runCode(showNativeAlertForThirdParty: boolean = true) {
    if (!fileName) {
      statusText = 'Belum ada file terbuka';
      return;
    }

    if (language?.requiresThirdParty) {
      logs = [];
      previewSrcdoc = '';
      jsRunnerSrcdoc = '';
      statusText = `Membutuhkan ${language.thirdPartyTools ?? 'pihak ketiga'}`;
      if (showNativeAlertForThirdParty && language.thirdPartyAlert) {
        window.alert(language.thirdPartyAlert);
      }
      return;
    }

    const runId = activeRunId + 1;
    activeRunId = runId;
    logs = [];
    statusText = 'Menjalankan...';

    if (language?.id === 'html') {
      jsRunnerSrcdoc = '';
      previewSrcdoc = buildHtmlPreviewDoc(runId, code);
      return;
    }

    if (language?.id === 'css') {
      jsRunnerSrcdoc = '';
      previewSrcdoc = buildCssPreviewDoc(code);
      statusText = 'Preview CSS diperbarui';
      return;
    }

    // Default: JavaScript runner
    previewSrcdoc = '';
    jsRunnerSrcdoc = buildJsRunnerDoc(runId, code);
  }

  $effect(() => {
    if (autoRunSignal > 0 && autoRunSignal !== lastAutoSignal) {
      lastAutoSignal = autoRunSignal;
      if (language && !language.requiresThirdParty) {
        runCode(false);
      } else {
        logs = [];
        previewSrcdoc = '';
        jsRunnerSrcdoc = '';
        statusText = language?.requiresThirdParty
          ? `Membutuhkan ${language.thirdPartyTools ?? 'pihak ketiga'}`
          : 'Siap dijalankan';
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
</script>

<section class="w-full flex flex-col">
  <div class="duo-card overflow-hidden bg-white shadow-sm flex flex-col min-h-[560px] h-[calc(100vh-175px)]">
    
    <!-- Header Console ala OneCompiler -->
    <div class="bg-[#f8fafc] border-b-2 border-[#e5e5e5] px-4 py-2 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-7 h-7 rounded-xl bg-slate-800 text-emerald-400 flex items-center justify-center text-xs font-black shrink-0">
          &gt;_
        </span>
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="text-xs font-black uppercase tracking-wider text-gray-700">Console Output</h3>
            {#if language}
              <span class="bg-sky-100 text-[#1899d6] text-[10px] font-black px-2 py-0.5 rounded-full">
                {language.label}
              </span>
            {/if}
          </div>
          <p class="text-[11px] font-bold text-gray-400 truncate">
            {fileName || 'Tidak ada file'} • {statusText}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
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
        {#if onClose}
          <button
            type="button"
            onclick={onClose}
            class="w-7 h-7 rounded-xl flex items-center justify-center text-gray-400 hover:bg-rose-100 hover:text-rose-600 font-black text-base transition-colors cursor-pointer"
            title="Tutup Tab Console"
            aria-label="Tutup Tab Console"
          >
            ×
          </button>
        {/if}
      </div>
    </div>

    <!-- Body Console -->
    <div class="flex-1 flex flex-col gap-3 p-3.5 overflow-y-auto bg-[#fbfcfd]">
      
      <!-- Alert Khusus Bahasa yang Membutuhkan Pihak Ketiga -->
      {#if language?.requiresThirdParty}
        <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-amber-900 shadow-2xs animate-pop">
          <div class="flex items-start gap-2.5">
            <span class="text-xl shrink-0">⚠️</span>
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
      {#if (language?.id === 'html' || language?.id === 'css') && previewSrcdoc}
        <div class="flex flex-col border-2 border-[#e5e5e5] rounded-2xl overflow-hidden bg-white min-h-[190px] flex-1">
          <div class="px-3 py-1.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between text-[11px] font-extrabold text-gray-500">
            <span>🌐 Live Preview ({language.id.toUpperCase()})</span>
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
              {#if language?.id === 'html'}
                // Klik "Jalankan" untuk merender HTML & melihat console.log dari &lt;script&gt;...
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
