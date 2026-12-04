export type LanguageId =
  | 'html'
  | 'javascript'
  | 'css'
  | 'php'
  | 'python'
  | 'go'
  | 'java'
  | 'cpp';

export interface LanguageOption {
  id: LanguageId;
  label: string;
  extension: string;
  defaultFileName: string;
  starterCode: string;
  requiresThirdParty: boolean;
  thirdPartyTools?: string;
  thirdPartyAlert?: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'html',
    label: 'HTML',
    extension: 'html',
    defaultFileName: 'Testing.html',
    requiresThirdParty: false,
    starterCode: `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Testing HTML</title>
  <style>
    body { font-family: sans-serif; padding: 16px; color: #1e293b; }
    h1 { color: #1899d6; margin-bottom: 8px; }
  </style>
</head>
<body>
  <h1>Halo dari Testing.html!</h1>
  <p>Edit kode HTML di sebelah kiri lalu klik Jalankan.</p>
  <script>
    console.log("HTML dan JavaScript berjalan di console!");
  </script>
</body>
</html>`
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    extension: 'js',
    defaultFileName: 'Testing.js',
    requiresThirdParty: false,
    starterCode: `// Testing.js - Jalankan langsung di Console
const nama = "ExCode";
const angka = [10, 20, 30];
const total = angka.reduce((acc, n) => acc + n, 0);

console.log("Halo,", nama + "!");
console.log("Total angka:", total);`
  },
  {
    id: 'css',
    label: 'CSS',
    extension: 'css',
    defaultFileName: 'Testing.css',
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
    requiresThirdParty: true,
    thirdPartyTools: 'Laragon, XAMPP, atau PHP CLI',
    thirdPartyAlert:
      'Console ini tidak bisa digunakan untuk bahasa PHP secara langsung di browser karena membutuhkan pihak ketiga seperti Laragon, XAMPP, atau PHP CLI.',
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
    requiresThirdParty: true,
    thirdPartyTools: 'Python Interpreter atau Anaconda',
    thirdPartyAlert:
      'Console ini tidak bisa digunakan untuk bahasa Python secara langsung di browser karena membutuhkan pihak ketiga seperti Python Interpreter atau Anaconda.',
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
    requiresThirdParty: true,
    thirdPartyTools: 'Go Compiler / Go SDK',
    thirdPartyAlert:
      'Console ini tidak bisa digunakan untuk bahasa Go secara langsung di browser karena membutuhkan pihak ketiga seperti Go Compiler / Go SDK.',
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
    requiresThirdParty: true,
    thirdPartyTools: 'JDK (Java Development Kit)',
    thirdPartyAlert:
      'Console ini tidak bisa digunakan untuk bahasa Java secara langsung di browser karena membutuhkan pihak ketiga seperti JDK (Java Development Kit).',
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
    requiresThirdParty: true,
    thirdPartyTools: 'GCC / MinGW / Clang',
    thirdPartyAlert:
      'Console ini tidak bisa digunakan untuk bahasa C++ secara langsung di browser karena membutuhkan pihak ketiga seperti compiler GCC / MinGW.',
    starterCode: `#include <iostream>
using namespace std;

int main() {
    cout << "Halo dari Testing.cpp!" << endl;
    return 0;
}`
  }
];

export function getLanguageById(id: LanguageId): LanguageOption {
  return LANGUAGE_OPTIONS.find((lang) => lang.id === id) ?? LANGUAGE_OPTIONS[1];
}

export function detectLanguageFromFileName(fileName: string): LanguageOption | null {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'html':
    case 'htm':
      return getLanguageById('html');
    case 'js':
    case 'mjs':
    case 'ts':
      return getLanguageById('javascript');
    case 'css':
      return getLanguageById('css');
    case 'php':
      return getLanguageById('php');
    case 'py':
      return getLanguageById('python');
    case 'go':
      return getLanguageById('go');
    case 'java':
      return getLanguageById('java');
    case 'cpp':
    case 'cc':
    case 'c':
      return getLanguageById('cpp');
    default:
      return null;
  }
}
