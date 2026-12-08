export type LanguageId =
  | 'html'
  | 'blade'
  | 'javascript'
  | 'typescript'
  | 'css'
  | 'php'
  | 'python'
  | 'go'
  | 'java'
  | 'cpp'
  | 'c'
  | 'csharp'
  | 'rust'
  | 'ruby'
  | 'kotlin'
  | 'swift'
  | 'dart'
  | 'bash'
  | 'lua'
  | 'r'
  | 'perl'
  | 'scala'
  | 'elixir'
  | 'sql'
  | 'json'
  | 'markdown'
  | 'yaml'
  | 'text';

export type LanguageRunMode =
  | 'browser-html'
  | 'browser-css'
  | 'browser-js'
  | 'backend'
  | 'preview-text';

export interface LanguageOption {
  id: LanguageId;
  label: string;
  extension: string;
  defaultFileName: string;
  runMode: LanguageRunMode;
  requiresThirdParty: boolean;
  thirdPartyTools?: string;
  thirdPartyAlert?: string;
  starterCode: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'html',
    label: 'HTML',
    extension: 'html',
    defaultFileName: 'Testing.html',
    runMode: 'browser-html',
    requiresThirdParty: false,
    starterCode: `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: sans-serif; padding: 16px; background: #f8fafc; }
    h1 { color: #1899d6; }
  </style>
</head>
<body>
  <h1>Halo dari Testing.html!</h1>
  <p>Edit kode HTML ini untuk melihat Live Preview.</p>
</body>
</html>`
  },
  {
    id: 'blade',
    label: 'Laravel Blade',
    extension: 'blade.php',
    defaultFileName: 'welcome.blade.php',
    runMode: 'browser-html',
    requiresThirdParty: false,
    starterCode: `<div class="card">
  <h1>Halo dari Laravel Blade!</h1>
  <p>Preview template Blade langsung tampil di Console.</p>
</div>`
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    extension: 'js',
    defaultFileName: 'Testing.js',
    runMode: 'browser-js',
    requiresThirdParty: false,
    starterCode: `// Testing.js - Jalankan langsung di Console
const nama = "ExCode";
const angka = [10, 20, 30];
const total = angka.reduce((acc, n) => acc + n, 0);

console.log("Halo,", nama + "!");
console.log("Total angka:", total);`
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    extension: 'ts',
    defaultFileName: 'Testing.ts',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `const nama: string = "ExCode";
const angka: number[] = [10, 20, 30];
console.log("Halo,", nama, "Total:", angka.reduce((a, b) => a + b, 0));`
  },
  {
    id: 'css',
    label: 'CSS',
    extension: 'css',
    defaultFileName: 'Testing.css',
    runMode: 'browser-css',
    requiresThirdParty: false,
    starterCode: `/* Testing.css - Preview Styling */
.card {
  background: linear-gradient(135deg, #ddf4ff, #f0fff4);
  border: 2px solid #84d8ff;
  border-radius: 16px;
  padding: 18px;
  font-family: sans-serif;
}

.card h2 {
  color: #1899d6;
  margin: 0 0 6px 0;
}`
  },
  {
    id: 'php',
    label: 'PHP',
    extension: 'php',
    defaultFileName: 'Testing.php',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `<?php
$nama = "ExCode";
$nilai = 90;

echo "Halo, " . $nama . "!\n";
if ($nilai >= 75) {
  echo "Status: Lulus";
}`
  },
  {
    id: 'python',
    label: 'Python',
    extension: 'py',
    defaultFileName: 'Testing.py',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `# Testing.py
nama = "ExCode"
xp = 120

print("Halo,", nama)
if xp >= 100:
    print("Level: Master Koding")`
  },
  {
    id: 'go',
    label: 'Go',
    extension: 'go',
    defaultFileName: 'Testing.go',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `package main

import "fmt"

func main() {
    fmt.Println("Halo dari Testing.go!")
}`
  },
  {
    id: 'java',
    label: 'Java',
    extension: 'java',
    defaultFileName: 'Testing.java',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `public class Testing {
    public static void main(String[] args) {
        System.out.println("Halo dari Testing.java!");
    }
}`
  },
  {
    id: 'cpp',
    label: 'C++',
    extension: 'cpp',
    defaultFileName: 'Testing.cpp',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `#include <iostream>
using namespace std;

int main() {
    cout << "Halo dari Testing.cpp!" << endl;
    return 0;
}`
  },
  {
    id: 'c',
    label: 'C',
    extension: 'c',
    defaultFileName: 'main.c',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `#include <stdio.h>

int main() {
    printf("Halo dari C!\\n");
    return 0;
}`
  },
  {
    id: 'csharp',
    label: 'C#',
    extension: 'cs',
    defaultFileName: 'Program.cs',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `using System;

class Program {
    static void Main() {
        Console.WriteLine("Halo dari C#!");
    }
}`
  },
  {
    id: 'rust',
    label: 'Rust',
    extension: 'rs',
    defaultFileName: 'main.rs',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `fn main() {
    println!("Halo dari Rust!");
}`
  },
  {
    id: 'ruby',
    label: 'Ruby',
    extension: 'rb',
    defaultFileName: 'main.rb',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `puts "Halo dari Ruby!"`
  },
  {
    id: 'kotlin',
    label: 'Kotlin',
    extension: 'kt',
    defaultFileName: 'Main.kt',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `fun main() {
    println("Halo dari Kotlin!")
}`
  },
  {
    id: 'swift',
    label: 'Swift',
    extension: 'swift',
    defaultFileName: 'main.swift',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `print("Halo dari Swift!")`
  },
  {
    id: 'dart',
    label: 'Dart',
    extension: 'dart',
    defaultFileName: 'main.dart',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `void main() {
  print('Halo dari Dart!');
}`
  },
  {
    id: 'bash',
    label: 'Shell / Bash',
    extension: 'sh',
    defaultFileName: 'script.sh',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `echo "Halo dari Bash!"`
  },
  {
    id: 'lua',
    label: 'Lua',
    extension: 'lua',
    defaultFileName: 'main.lua',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `print("Halo dari Lua!")`
  },
  {
    id: 'r',
    label: 'R',
    extension: 'r',
    defaultFileName: 'main.r',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `cat("Halo dari R!\\n")`
  },
  {
    id: 'perl',
    label: 'Perl',
    extension: 'pl',
    defaultFileName: 'main.pl',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `print "Halo dari Perl!\\n";`
  },
  {
    id: 'scala',
    label: 'Scala',
    extension: 'scala',
    defaultFileName: 'Main.scala',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `object Main extends App {
  println("Halo dari Scala!")
}`
  },
  {
    id: 'elixir',
    label: 'Elixir',
    extension: 'exs',
    defaultFileName: 'main.exs',
    runMode: 'backend',
    requiresThirdParty: false,
    starterCode: `IO.puts("Halo dari Elixir!")`
  },
  {
    id: 'sql',
    label: 'SQL',
    extension: 'sql',
    defaultFileName: 'query.sql',
    runMode: 'preview-text',
    requiresThirdParty: false,
    starterCode: `SELECT id, nama FROM users;`
  },
  {
    id: 'json',
    label: 'JSON',
    extension: 'json',
    defaultFileName: 'data.json',
    runMode: 'preview-text',
    requiresThirdParty: false,
    starterCode: `{\n  "name": "ExCode"\n}`
  },
  {
    id: 'markdown',
    label: 'Markdown',
    extension: 'md',
    defaultFileName: 'README.md',
    runMode: 'preview-text',
    requiresThirdParty: false,
    starterCode: `# ExCode\nDokumentasi proyek.`
  },
  {
    id: 'yaml',
    label: 'YAML / Config',
    extension: 'yml',
    defaultFileName: 'config.yml',
    runMode: 'preview-text',
    requiresThirdParty: false,
    starterCode: `app: ExCode`
  },
  {
    id: 'text',
    label: 'Text / Framework File',
    extension: 'txt',
    defaultFileName: 'notes.txt',
    runMode: 'preview-text',
    requiresThirdParty: false,
    starterCode: ``
  }
];

export function getLanguageById(id: LanguageId): LanguageOption {
  return LANGUAGE_OPTIONS.find((lang) => lang.id === id) ?? LANGUAGE_OPTIONS[2];
}

export function detectLanguageFromFileName(fileName: string): LanguageOption | null {
  const lower = fileName.trim().toLowerCase();
  const base = lower.split('/').pop() ?? lower;
  if (!base) return null;

  // Deteksi multi-ekstensi & framework khusus lebih dulu
  if (base.endsWith('.blade.php')) return getLanguageById('blade');
  if (base === 'artisan') return getLanguageById('php');
  if (base === 'dockerfile' || base.endsWith('.dockerfile')) return getLanguageById('bash');
  if (base === 'makefile' || base === 'procfile') return getLanguageById('yaml');
  if (base === 'go.mod' || base === 'go.sum') return getLanguageById('go');
  if (base.startsWith('.env') || base.startsWith('.git') || base.endsWith('.lock')) {
    return getLanguageById('yaml');
  }

  const ext = base.includes('.') ? (base.split('.').pop() ?? '') : '';
  switch (ext) {
    case 'html':
    case 'htm':
    case 'svelte':
    case 'vue':
    case 'astro':
    case 'ejs':
    case 'pug':
    case 'hbs':
    case 'twig':
    case 'erb':
    case 'xml':
    case 'svg':
      return getLanguageById('html');
    case 'js':
    case 'mjs':
    case 'cjs':
    case 'jsx':
      return getLanguageById('javascript');
    case 'ts':
    case 'mts':
    case 'cts':
    case 'tsx':
      return getLanguageById('typescript');
    case 'css':
    case 'scss':
    case 'sass':
    case 'less':
      return getLanguageById('css');
    case 'php':
    case 'phtml':
      return getLanguageById('php');
    case 'py':
      return getLanguageById('python');
    case 'go':
      return getLanguageById('go');
    case 'java':
      return getLanguageById('java');
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
    case 'hh':
      return getLanguageById('cpp');
    case 'c':
    case 'h':
      return getLanguageById('c');
    case 'cs':
      return getLanguageById('csharp');
    case 'rs':
      return getLanguageById('rust');
    case 'rb':
      return getLanguageById('ruby');
    case 'kt':
    case 'kts':
      return getLanguageById('kotlin');
    case 'swift':
      return getLanguageById('swift');
    case 'dart':
      return getLanguageById('dart');
    case 'sh':
    case 'bash':
    case 'zsh':
      return getLanguageById('bash');
    case 'lua':
      return getLanguageById('lua');
    case 'r':
      return getLanguageById('r');
    case 'pl':
    case 'pm':
      return getLanguageById('perl');
    case 'scala':
      return getLanguageById('scala');
    case 'ex':
    case 'exs':
      return getLanguageById('elixir');
    case 'sql':
      return getLanguageById('sql');
    case 'json':
    case 'jsonc':
      return getLanguageById('json');
    case 'md':
    case 'mdx':
    case 'markdown':
      return getLanguageById('markdown');
    case 'yml':
    case 'yaml':
    case 'toml':
    case 'ini':
    case 'cfg':
    case 'conf':
      return getLanguageById('yaml');
    case 'txt':
    case 'csv':
    case 'tsv':
      return getLanguageById('text');
    default:
      return null;
  }
}

export function detectLanguageFromCode(code: string): LanguageOption | null {
  const trimmed = code.trim();
  if (!trimmed) return null;

  if (/@(extends|section|yield|include|foreach|forelse|if|csrf|vite)\b/i.test(trimmed)) {
    return getLanguageById('blade');
  }

  if (/<\?(php|=)/i.test(trimmed)) {
    return getLanguageById('php');
  }

  if (
    /<!doctype\s+html/i.test(trimmed) ||
    /<(html|head|body|div|span|h1|h2|p|script|style|section|main|button|template)\b[^>]*>/i.test(trimmed)
  ) {
    return getLanguageById('html');
  }

  if (
    /^\s*package\s+[a-zA-Z_]\w*/m.test(trimmed) ||
    /\bfunc\s+main\s*\(/.test(trimmed) ||
    /\bfmt\.(Print|Println|Printf|Sprintf)\b/.test(trimmed)
  ) {
    return getLanguageById('go');
  }

  if (/\bfn\s+main\s*\(\s*\)/.test(trimmed) || /\bprintln!\s*\(/.test(trimmed)) {
    return getLanguageById('rust');
  }

  if (/\busing\s+System\s*;/.test(trimmed) || /\bConsole\.Write(Line)?\s*\(/.test(trimmed)) {
    return getLanguageById('csharp');
  }

  if (
    /^\s*#\s*include\s*<(iostream|vector|string|algorithm)>/m.test(trimmed) ||
    /\bstd::(cout|cin|endl|string|vector)\b/.test(trimmed) ||
    /\busing\s+namespace\s+std\s*;/.test(trimmed)
  ) {
    return getLanguageById('cpp');
  }

  if (/^\s*#\s*include\s*<stdio\.h>/m.test(trimmed) || /\bprintf\s*\(/.test(trimmed)) {
    return getLanguageById('c');
  }

  if (
    /\bpublic\s+class\s+[A-Z]\w*/.test(trimmed) ||
    /\bpublic\s+static\s+void\s+main\s*\(/.test(trimmed) ||
    /\bSystem\.out\.(println|print|printf)\b/.test(trimmed)
  ) {
    return getLanguageById('java');
  }

  if (
    /^\s*def\s+[a-zA-Z_]\w*\s*\([^)]*\)\s*:/m.test(trimmed) ||
    /^\s*elif\b.*:/m.test(trimmed) ||
    /^\s*from\s+[a-zA-Z_]\w*\s+import\s+/m.test(trimmed) ||
    (/\bprint\s*\([^)]*\)/.test(trimmed) && !/\b(console\.|function\s|const\s|let\s|var\s)/.test(trimmed))
  ) {
    return getLanguageById('python');
  }

  if (/^\s*(SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|CREATE\s+TABLE)\b/im.test(trimmed)) {
    return getLanguageById('sql');
  }

  if (/^#!\/bin\/(ba)?sh\b/m.test(trimmed)) {
    return getLanguageById('bash');
  }

  if (
    !/\b(function|const|let|var|console\.|=>)\b/.test(trimmed) &&
    /[.#@a-zA-Z][\w\s,>~+:\-\[\]="'*.]*\{[^}]*[a-z-]+\s*:\s*[^;{}]+;/s.test(trimmed)
  ) {
    return getLanguageById('css');
  }

  if (/:\s*(string|number|boolean|unknown|any|Record<|Promise<)\b/.test(trimmed)) {
    return getLanguageById('typescript');
  }

  if (
    /\b(console\.(log|warn|error|info)|const\s+|let\s+|var\s+|function\s+[a-zA-Z_$]\w*\s*\(|=>|document\.|window\.)\b/.test(
      trimmed
    )
  ) {
    return getLanguageById('javascript');
  }

  return null;
}

export function detectLanguage(
  fileName: string,
  code: string,
  fallbackId: LanguageId = 'javascript'
): LanguageOption {
  if (fileName) {
    const byName = detectLanguageFromFileName(fileName);
    if (byName) return byName;
  }
  const byCode = detectLanguageFromCode(code);
  if (byCode) return byCode;
  return getLanguageById(fallbackId);
}
