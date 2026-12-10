import type { CurriculumQuestion } from './curriculum';

interface CodeSyntaxAdapter {
  ext: string;
  renderCalc: (a: number, b: number, c: number) => string;
  renderIfElse: (val: number, limit: number, passText: string, failText: string) => string;
  renderLoopSum: (items: number[]) => string;
  renderLogicAnd: (x: number, y: number, minX: number, minY: number) => string;
  renderArrayIndex: (arr: number[], idx: number, extra: number) => string;
  renderBugBoundary: (limit: number) => { code: string; bugLine: number };
  renderBugOperator: (base: number, bonus: number) => { code: string; bugLine: number };
  renderStringConcat: (prefix: string, count: number) => string;
}

const ADAPTERS: Record<string, CodeSyntaxAdapter> = {
  javascript: {
    ext: 'js',
    renderCalc: (a, b, c) =>
      `const harga = ${a};\nlet qty = ${b};\nlet total = harga * qty;\ntotal = total + ${c};\nconsole.log(total);`,
    renderIfElse: (val, limit, passText, failText) =>
      `const skor = ${val};\nlet status = "${failText}";\nif (skor >= ${limit}) {\n  status = "${passText}";\n}\nconsole.log(status);`,
    renderLoopSum: (items) =>
      `const angka = [${items.join(', ')}];\nlet jumlah = 0;\nfor (let i = 0; i < angka.length; i++) {\n  jumlah += angka[i];\n}\nconsole.log(jumlah);`,
    renderLogicAnd: (x, y, minX, minY) =>
      `const poin = ${x};\nconst hadir = ${y};\nconst lolos = poin >= ${minX} && hadir >= ${minY};\nconsole.log(lolos);`,
    renderArrayIndex: (arr, idx, extra) =>
      `const daftar = [${arr.join(', ')}];\nconst hasil = daftar[${idx}] + ${extra};\nconsole.log(hasil);`,
    renderBugBoundary: (limit) => ({
      code: `function cekMinimal(nilai) {\n  const batas = ${limit};\n  if (nilai > batas) {\n    return true;\n  }\n  return false;\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `function tambahBonus(saldo) {\n  const awal = ${base};\n  const akhir = awal - ${bonus};\n  return akhir;\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `const label = "${prefix}";\nconst kode = label + "-" + ${count};\nconsole.log(kode);`
  },
  typescript: {
    ext: 'ts',
    renderCalc: (a, b, c) =>
      `const harga: number = ${a};\nlet qty: number = ${b};\nlet total: number = harga * qty + ${c};\nconsole.log(total);`,
    renderIfElse: (val, limit, passText, failText) =>
      `const skor: number = ${val};\nlet status: string = "${failText}";\nif (skor >= ${limit}) {\n  status = "${passText}";\n}\nconsole.log(status);`,
    renderLoopSum: (items) =>
      `const angka: number[] = [${items.join(', ')}];\nlet jumlah: number = 0;\nfor (const n of angka) {\n  jumlah += n;\n}\nconsole.log(jumlah);`,
    renderLogicAnd: (x, y, minX, minY) =>
      `const poin: number = ${x};\nconst hadir: number = ${y};\nconst lolos: boolean = poin >= ${minX} && hadir >= ${minY};\nconsole.log(lolos);`,
    renderArrayIndex: (arr, idx, extra) =>
      `const daftar: number[] = [${arr.join(', ')}];\nconst hasil: number = daftar[${idx}] + ${extra};\nconsole.log(hasil);`,
    renderBugBoundary: (limit) => ({
      code: `function cekMinimal(nilai: number): boolean {\n  const batas: number = ${limit};\n  if (nilai > batas) {\n    return true;\n  }\n  return false;\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `function tambahBonus(): number {\n  const awal: number = ${base};\n  const akhir: number = awal - ${bonus};\n  return akhir;\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `const label: string = "${prefix}";\nconst kode: string = \`\${label}-${count}\`;\nconsole.log(kode);`
  },
  python: {
    ext: 'py',
    renderCalc: (a, b, c) =>
      `harga = ${a}\nqty = ${b}\ntotal = harga * qty + ${c}\nprint(total)`,
    renderIfElse: (val, limit, passText, failText) =>
      `skor = ${val}\nstatus = "${failText}"\nif skor >= ${limit}:\n    status = "${passText}"\nprint(status)`,
    renderLoopSum: (items) =>
      `angka = [${items.join(', ')}]\njumlah = 0\nfor n in angka:\n    jumlah += n\nprint(jumlah)`,
    renderLogicAnd: (x, y, minX, minY) =>
      `poin = ${x}\nhadir = ${y}\nlolos = poin >= ${minX} and hadir >= ${minY}\nprint(lolos)`,
    renderArrayIndex: (arr, idx, extra) =>
      `daftar = [${arr.join(', ')}]\nhasil = daftar[${idx}] + ${extra}\nprint(hasil)`,
    renderBugBoundary: (limit) => ({
      code: `def cek_minimal(nilai):\n    batas = ${limit}\n    if nilai > batas:\n        return True\n    return False`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `def tambah_bonus():\n    awal = ${base}\n    akhir = awal - ${bonus}\n    return akhir`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `label = "${prefix}"\nkode = f"{label}-${count}"\nprint(kode)`
  },
  php: {
    ext: 'php',
    renderCalc: (a, b, c) =>
      `<?php\n$harga = ${a};\n$qty = ${b};\n$total = $harga * $qty + ${c};\necho $total;`,
    renderIfElse: (val, limit, passText, failText) =>
      `<?php\n$skor = ${val};\n$status = "${failText}";\nif ($skor >= ${limit}) {\n  $status = "${passText}";\n}\necho $status;`,
    renderLoopSum: (items) =>
      `<?php\n$angka = [${items.join(', ')}];\n$jumlah = 0;\nforeach ($angka as $n) {\n  $jumlah += $n;\n}\necho $jumlah;`,
    renderLogicAnd: (x, y, minX, minY) =>
      `<?php\n$poin = ${x};\n$hadir = ${y};\n$lolos = ($poin >= ${minX} && $hadir >= ${minY}) ? "true" : "false";\necho $lolos;`,
    renderArrayIndex: (arr, idx, extra) =>
      `<?php\n$daftar = [${arr.join(', ')}];\n$hasil = $daftar[${idx}] + ${extra};\necho $hasil;`,
    renderBugBoundary: (limit) => ({
      code: `<?php\nfunction cekMinimal($nilai) {\n  $batas = ${limit};\n  if ($nilai > $batas) {\n    return true;\n  }\n  return false;\n}`,
      bugLine: 4
    }),
    renderBugOperator: (base, bonus) => ({
      code: `<?php\nfunction tambahBonus() {\n  $awal = ${base};\n  $akhir = $awal - ${bonus};\n  return $akhir;\n}`,
      bugLine: 4
    }),
    renderStringConcat: (prefix, count) =>
      `<?php\n$label = "${prefix}";\n$kode = $label . "-${count}";\necho $kode;`
  },
  go: {
    ext: 'go',
    renderCalc: (a, b, c) =>
      `harga := ${a}\nqty := ${b}\ntotal := harga*qty + ${c}\nfmt.Println(total)`,
    renderIfElse: (val, limit, passText, failText) =>
      `skor := ${val}\nstatus := "${failText}"\nif skor >= ${limit} {\n  status = "${passText}"\n}\nfmt.Println(status)`,
    renderLoopSum: (items) =>
      `angka := []int{${items.join(', ')}}\njumlah := 0\nfor _, n := range angka {\n  jumlah += n\n}\nfmt.Println(jumlah)`,
    renderLogicAnd: (x, y, minX, minY) =>
      `poin := ${x}\nhadir := ${y}\nlolos := poin >= ${minX} && hadir >= ${minY}\nfmt.Println(lolos)`,
    renderArrayIndex: (arr, idx, extra) =>
      `daftar := []int{${arr.join(', ')}}\nhasil := daftar[${idx}] + ${extra}\nfmt.Println(hasil)`,
    renderBugBoundary: (limit) => ({
      code: `func cekMinimal(nilai int) bool {\n  batas := ${limit}\n  if nilai > batas {\n    return true\n  }\n  return false\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `func tambahBonus() int {\n  awal := ${base}\n  akhir := awal - ${bonus}\n  return akhir\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `label := "${prefix}"\nkode := fmt.Sprintf("%s-%d", label, ${count})\nfmt.Println(kode)`
  },
  java: {
    ext: 'java',
    renderCalc: (a, b, c) =>
      `int harga = ${a};\nint qty = ${b};\nint total = harga * qty + ${c};\nSystem.out.println(total);`,
    renderIfElse: (val, limit, passText, failText) =>
      `int skor = ${val};\nString status = "${failText}";\nif (skor >= ${limit}) {\n  status = "${passText}";\n}\nSystem.out.println(status);`,
    renderLoopSum: (items) =>
      `int[] angka = {${items.join(', ')}};\nint jumlah = 0;\nfor (int n : angka) {\n  jumlah += n;\n}\nSystem.out.println(jumlah);`,
    renderLogicAnd: (x, y, minX, minY) =>
      `int poin = ${x};\nint hadir = ${y};\nboolean lolos = poin >= ${minX} && hadir >= ${minY};\nSystem.out.println(lolos);`,
    renderArrayIndex: (arr, idx, extra) =>
      `int[] daftar = {${arr.join(', ')}};\nint hasil = daftar[${idx}] + ${extra};\nSystem.out.println(hasil);`,
    renderBugBoundary: (limit) => ({
      code: `boolean cekMinimal(int nilai) {\n  int batas = ${limit};\n  if (nilai > batas) {\n    return true;\n  }\n  return false;\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `int tambahBonus() {\n  int awal = ${base};\n  int akhir = awal - ${bonus};\n  return akhir;\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `String label = "${prefix}";\nString kode = label + "-${count}";\nSystem.out.println(kode);`
  },
  cpp: {
    ext: 'cpp',
    renderCalc: (a, b, c) =>
      `int harga = ${a};\nint qty = ${b};\nint total = harga * qty + ${c};\ncout << total;`,
    renderIfElse: (val, limit, passText, failText) =>
      `int skor = ${val};\nstring status = "${failText}";\nif (skor >= ${limit}) {\n  status = "${passText}";\n}\ncout << status;`,
    renderLoopSum: (items) =>
      `int angka[] = {${items.join(', ')}};\nint jumlah = 0;\nfor (int i = 0; i < ${items.length}; i++) {\n  jumlah += angka[i];\n}\ncout << jumlah;`,
    renderLogicAnd: (x, y, minX, minY) =>
      `int poin = ${x};\nint hadir = ${y};\nbool lolos = (poin >= ${minX} && hadir >= ${minY});\ncout << (lolos ? "true" : "false");`,
    renderArrayIndex: (arr, idx, extra) =>
      `int daftar[] = {${arr.join(', ')}};\nint hasil = daftar[${idx}] + ${extra};\ncout << hasil;`,
    renderBugBoundary: (limit) => ({
      code: `bool cekMinimal(int nilai) {\n  int batas = ${limit};\n  if (nilai > batas) {\n    return true;\n  }\n  return false;\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `int tambahBonus() {\n  int awal = ${base};\n  int akhir = awal - ${bonus};\n  return akhir;\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `string label = "${prefix}";\nstring kode = label + "-${count}";\ncout << kode;`
  },
  ruby: {
    ext: 'rb',
    renderCalc: (a, b, c) =>
      `harga = ${a}\nqty = ${b}\ntotal = harga * qty + ${c}\nputs total`,
    renderIfElse: (val, limit, passText, failText) =>
      `skor = ${val}\nstatus = "${failText}"\nif skor >= ${limit}\n  status = "${passText}"\nend\nputs status`,
    renderLoopSum: (items) =>
      `angka = [${items.join(', ')}]\njumlah = 0\nangka.each do |n|\n  jumlah += n\nend\nputs jumlah`,
    renderLogicAnd: (x, y, minX, minY) =>
      `poin = ${x}\nhadir = ${y}\nlolos = poin >= ${minX} && hadir >= ${minY}\nputs lolos`,
    renderArrayIndex: (arr, idx, extra) =>
      `daftar = [${arr.join(', ')}]\nhasil = daftar[${idx}] + ${extra}\nputs hasil`,
    renderBugBoundary: (limit) => ({
      code: `def cek_minimal(nilai)\n  batas = ${limit}\n  if nilai > batas\n    return true\n  end\n  false\nend`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `def tambah_bonus\n  awal = ${base}\n  akhir = awal - ${bonus}\n  akhir\nend`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `label = "${prefix}"\nkode = "#{label}-${count}"\nputs kode`
  },
  rust: {
    ext: 'rs',
    renderCalc: (a, b, c) =>
      `let harga = ${a};\nlet qty = ${b};\nlet total = harga * qty + ${c};\nprintln!("{}", total);`,
    renderIfElse: (val, limit, passText, failText) =>
      `let skor = ${val};\nlet mut status = "${failText}";\nif skor >= ${limit} {\n  status = "${passText}";\n}\nprintln!("{}", status);`,
    renderLoopSum: (items) =>
      `let angka = [${items.join(', ')}];\nlet mut jumlah = 0;\nfor n in angka {\n  jumlah += n;\n}\nprintln!("{}", jumlah);`,
    renderLogicAnd: (x, y, minX, minY) =>
      `let poin = ${x};\nlet hadir = ${y};\nlet lolos = poin >= ${minX} && hadir >= ${minY};\nprintln!("{}", lolos);`,
    renderArrayIndex: (arr, idx, extra) =>
      `let daftar = [${arr.join(', ')}];\nlet hasil = daftar[${idx}] + ${extra};\nprintln!("{}", hasil);`,
    renderBugBoundary: (limit) => ({
      code: `fn cek_minimal(nilai: i32) -> bool {\n  let batas = ${limit};\n  if nilai > batas {\n    return true;\n  }\n  false\n}`,
      bugLine: 3
    }),
    renderBugOperator: (base, bonus) => ({
      code: `fn tambah_bonus() -> i32 {\n  let awal = ${base};\n  let akhir = awal - ${bonus};\n  akhir\n}`,
      bugLine: 3
    }),
    renderStringConcat: (prefix, count) =>
      `let label = "${prefix}";\nlet kode = format!("{}-${count}", label);\nprintln!("{}", kode);`
  }
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mengacak urutan opsi pilihan ganda secara deterministik agar posisi kunci jawaban
 * bervariasi merata di A, B, C, dan D (tidak selalu di opsi A).
 */
function shuffleQuestionOptions(q: CurriculumQuestion, seedIndex: number): CurriculumQuestion {
  if (!q.options || q.options.length < 2 || typeof q.correctOptionIndex !== 'number') {
    return q;
  }

  const uniqueOptions = Array.from(new Set(q.options));
  const correctValue = q.options[q.correctOptionIndex] ?? q.options[0];
  if (uniqueOptions.length !== q.options.length) {
    return q;
  }

  const len = uniqueOptions.length;
  const targetSlot = (hashSeed(q.id) + seedIndex) % len;
  const others = uniqueOptions.filter((opt) => opt !== correctValue);

  // Acak urutan pengecoh agar tiap soal punya variasi posisi opsi
  for (let i = others.length - 1; i > 0; i--) {
    const j = hashSeed(`${q.id}:${i}:${seedIndex}`) % (i + 1);
    const tmp = others[i];
    others[i] = others[j];
    others[j] = tmp;
  }

  const reordered: string[] = [];
  let otherIdx = 0;
  for (let i = 0; i < len; i++) {
    if (i === targetSlot) {
      reordered.push(correctValue);
    } else {
      reordered.push(others[otherIdx++]);
    }
  }

  return {
    ...q,
    options: reordered,
    correctOptionIndex: targetSlot
  };
}

function buildHtmlSupplementaryQuestions(lessonKey: string, seed: number): CurriculumQuestion[] {
  const s = seed % 5;
  const headingText = ['Beranda', 'Katalog', 'Profil', 'Kontak', 'Artikel'][s];
  const btnText = ['Daftar', 'Masuk', 'Kirim', 'Simpan', 'Unduh'][s];
  const imgAlt = ['Logo Toko', 'Foto Profil', 'Banner Promo', 'Ikon Menu', 'Sampul Buku'][s];
  const listCount = 2 + s;
  const liLines = Array.from({ length: listCount }, (_, i) => `  <li>Item ${i + 1}</li>`).join('\n');

  return [
    {
      id: `${lessonKey}-html-1`,
      kind: 'flow-quiz',
      prompt: `Tag apa yang tampil paling besar secara default pada potongan HTML "${headingText}" ini?`,
      files: [{ name: 'index.html', code: `<h1>${headingText}</h1>\n<p>Selamat datang</p>\n<small>Catatan</small>` }],
      focusLine: 1,
      options: ['<h1>', '<p>', '<small>', '<span>'],
      correctOptionIndex: 0,
      explanation: 'Tag `<h1>` adalah heading utama dengan ukuran font terbesar secara bawaan.'
    },
    {
      id: `${lessonKey}-html-2`,
      kind: 'flow-quiz',
      prompt: 'Berapa jumlah item daftar (`<li>`) yang dirender pada kode `<ul>` berikut?',
      files: [{ name: 'list.html', code: `<ul>\n${liLines}\n</ul>` }],
      focusLine: 1,
      options: [`${listCount}`, `${listCount + 1}`, `${Math.max(1, listCount - 1)}`, `${listCount + 2}`],
      correctOptionIndex: 0,
      explanation: `Di dalam tag \`<ul>\` terdapat tepat ${listCount} elemen \`<li>\`.`
    },
    {
      id: `${lessonKey}-html-3`,
      kind: 'flow-quiz',
      prompt: 'Apa fungsi atribut `alt` pada elemen `<img>` di bawah ini?',
      files: [{ name: 'media.html', code: `<img src="banner.png" alt="${imgAlt}" />` }],
      focusLine: 1,
      options: [
        `Teks pengganti "${imgAlt}" jika gambar gagal dimuat`,
        'Mengatur lebar gambar dalam piksel',
        'Mengubah warna latar belakang gambar',
        'Membuat gambar otomatis bergerak'
      ],
      correctOptionIndex: 0,
      explanation: 'Atribut `alt` tampil ketika gambar gagal dimuat dan dibaca oleh screen reader.'
    },
    {
      id: `${lessonKey}-html-4`,
      kind: 'flow-quiz',
      prompt: 'Atribut apa yang menentukan alamat tujuan ketika tautan `<a>` diklik?',
      files: [{ name: 'nav.html', code: `<a href="/${headingText.toLowerCase()}" target="_blank">${btnText}</a>` }],
      focusLine: 1,
      options: ['href', 'src', 'action', 'name'],
      correctOptionIndex: 0,
      explanation: 'Elemen anchor `<a>` menggunakan atribut `href` untuk menentukan URL tujuan.'
    },
    {
      id: `${lessonKey}-html-5`,
      kind: 'bug-hunt',
      prompt: 'Tag penutup paragraf pada kode HTML ini salah! Klik baris yang mengandung bug.',
      files: [{ name: 'card.html', code: `<section>\n  <h2>${headingText}</h2>\n  <p>Deskripsi singkat</div>\n</section>` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: 'Baris 3 membuka `<p>` tetapi menutup dengan `</div>`. Seharusnya `</p>`.'
    },
    {
      id: `${lessonKey}-html-6`,
      kind: 'flow-quiz',
      prompt: 'Tipe input apa yang menyembunyikan karakter ketikan menjadi titik/bintang?',
      files: [{ name: 'form.html', code: `<form>\n  <input type="password" placeholder="Sandi" />\n  <button type="submit">${btnText}</button>\n</form>` }],
      focusLine: 2,
      options: ['type="password"', 'type="text"', 'type="email"', 'type="hidden"'],
      correctOptionIndex: 0,
      explanation: '`type="password"` menyamarkan input agar kata sandi tidak terlihat di layar.'
    },
    {
      id: `${lessonKey}-html-7`,
      kind: 'flow-quiz',
      prompt: 'Elemen semantik mana yang tepat untuk membungkus menu navigasi utama halaman?',
      files: [{ name: 'layout.html', code: `<header>\n  <nav>\n    <a href="#home">${headingText}</a>\n  </nav>\n</header>` }],
      focusLine: 2,
      options: ['<nav>', '<aside>', '<footer>', '<figure>'],
      correctOptionIndex: 0,
      explanation: 'Tag `<nav>` dirancang khusus untuk menandai kelompok tautan navigasi.'
    },
    {
      id: `${lessonKey}-html-8`,
      kind: 'bug-hunt',
      prompt: 'Tombol form ini tidak memiliki tag penutup yang benar. Klik baris yang bermasalah!',
      files: [{ name: 'submit.html', code: `<form action="/kirim">\n  <label>Nama</label>\n  <button>${btnText}</span>\n</form>` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: 'Baris 3 membuka `<button>` tetapi ditutup dengan `</span>`. Seharusnya `</button>`.'
    }
  ];
}

function buildCssSupplementaryQuestions(lessonKey: string, seed: number): CurriculumQuestion[] {
  const s = seed % 5;
  const pad = 12 + s * 4;
  const gap = 8 + s * 4;
  const width = 200 + s * 20;

  return [
    {
      id: `${lessonKey}-css-1`,
      kind: 'flow-quiz',
      prompt: 'Berapa jarak ruang dalam (`padding`) yang diterapkan pada `.box`?',
      files: [{ name: 'style.css', code: `.box {\n  width: ${width}px;\n  padding: ${pad}px;\n  border-radius: 12px;\n}` }],
      focusLine: 3,
      options: [`${pad}px`, `${width}px`, `${gap}px`, '4px'],
      correctOptionIndex: 0,
      explanation: `Properti \`padding: ${pad}px;\` memberi ruang dalam sebesar ${pad}px di keempat sisi.`
    },
    {
      id: `${lessonKey}-css-2`,
      kind: 'flow-quiz',
      prompt: 'Apa efek kombinasi `display: flex` dan `justify-content: center` pada `.row`?',
      files: [{ name: 'flex.css', code: `.row {\n  display: flex;\n  justify-content: center;\n  gap: ${gap}px;\n}` }],
      focusLine: 3,
      options: [
        'Menjajarkan item anak ke tengah secara horizontal',
        'Menyembunyikan seluruh item di dalam .row',
        'Mengubah ukuran font menjadi tebal',
        'Membuat elemen menempel di bawah layar'
      ],
      correctOptionIndex: 0,
      explanation: '`justify-content: center` pada flex container menengahkan item sepanjang sumbu utama (horizontal).'
    },
    {
      id: `${lessonKey}-css-3`,
      kind: 'flow-quiz',
      prompt: 'Properti mana yang memberi jarak di LUAR border elemen `.card`?',
      files: [{ name: 'card.css', code: `.card {\n  margin: ${gap}px;\n  padding: ${pad}px;\n  border: 2px solid #ccc;\n}` }],
      focusLine: 2,
      options: ['margin', 'padding', 'border', 'gap'],
      correctOptionIndex: 0,
      explanation: '`margin` mengatur jarak luar antar elemen, sedangkan `padding` mengatur jarak dalam.'
    },
    {
      id: `${lessonKey}-css-4`,
      kind: 'flow-quiz',
      prompt: 'Jika elemen memiliki class `.btn` sekaligus ID `#save`, mana yang memiliki prioritas (specificity) lebih tinggi?',
      files: [{ name: 'priority.css', code: `.btn { color: gray; }\n#save { color: green; }` }],
      focusLine: 2,
      options: ['#save (ID selector)', '.btn (Class selector)', 'Keduanya sama kuat', 'Tag selector div'],
      correctOptionIndex: 0,
      explanation: 'Selector ID (`#save`) selalu memiliki specificity lebih tinggi dibanding class (`.btn`).'
    },
    {
      id: `${lessonKey}-css-5`,
      kind: 'bug-hunt',
      prompt: 'Aturan CSS pada baris ini kurang tanda titik dua (`:`) sehingga warnanya tidak aktif. Klik baris yang salah!',
      files: [{ name: 'error.css', code: `.badge {\n  padding: ${pad}px;\n  color red;\n}` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: 'Baris 3 menulis `color red;` tanpa `:`. Seharusnya `color: red;`.'
    },
    {
      id: `${lessonKey}-css-6`,
      kind: 'flow-quiz',
      prompt: `Berapa jarak antar kolom/item di dalam flex container berikut?`,
      files: [{ name: 'grid.css', code: `.menu {\n  display: flex;\n  gap: ${gap}px;\n  align-items: center;\n}` }],
      focusLine: 3,
      options: [`${gap}px`, `${pad}px`, '0px', `${width}px`],
      correctOptionIndex: 0,
      explanation: `Properti \`gap: ${gap}px;\` memberi jarak sebesar ${gap}px antar item anak.`
    },
    {
      id: `${lessonKey}-css-7`,
      kind: 'flow-quiz',
      prompt: 'Properti CSS apa yang membuat sudut kotak `.pill` menjadi melengkung?',
      files: [{ name: 'pill.css', code: `.pill {\n  background: #58cc02;\n  border-radius: 999px;\n}` }],
      focusLine: 3,
      options: ['border-radius', 'box-shadow', 'z-index', 'opacity'],
      correctOptionIndex: 0,
      explanation: '`border-radius` mengontrol kelengkungan sudut elemen.'
    },
    {
      id: `${lessonKey}-css-8`,
      kind: 'bug-hunt',
      prompt: 'Blok CSS berikut menyebabkan syntax error karena deklarasi warna belum memakai `:`. Klik baris bugnya!',
      files: [{ name: 'alert.css', code: `.alert {\n  font-weight: bold;\n  background #ffe4e6;\n}` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: 'Baris 3 seharusnya ditulis `background: #ffe4e6;` dengan tanda titik dua.'
    }
  ];
}

function buildBladeSupplementaryQuestions(lessonKey: string, seed: number): CurriculumQuestion[] {
  const s = seed % 5;
  const userName = ['Raka', 'Sinta', 'Bima', 'Nadia', 'Dito'][s];
  const minScore = 70 + s * 5;
  const itemCount = 2 + s;

  return [
    {
      id: `${lessonKey}-blade-1`,
      kind: 'flow-quiz',
      prompt: `Apa yang ditampilkan Blade pada baris \`{{ $nama }}\` jika \`$nama = "${userName}"\`?`,
      files: [{ name: 'welcome.blade.php', code: `<h1>Halo, {{ $nama }}!</h1>` }],
      focusLine: 1,
      options: [`Halo, ${userName}!`, 'Halo, $nama!', 'Halo, {{ $nama }}!', 'Error sintaks'],
      correctOptionIndex: 0,
      explanation: `Kurung kurawal ganda \`{{ ... }}\` mencetak isi variabel \`$nama\` (${userName}) secara aman (escaped).`
    },
    {
      id: `${lessonKey}-blade-2`,
      kind: 'flow-quiz',
      prompt: `Jika \`$nilai = ${minScore}\`, teks apa yang dirender oleh direktif \`@if\` berikut?`,
      files: [{ name: 'nilai.blade.php', code: `@if($nilai >= ${minScore})\n  <p>Lulus</p>\n@else\n  <p>Mengulang</p>\n@endif` }],
      focusLine: 1,
      options: ['Lulus', 'Mengulang', 'Tidak tampil apa pun', 'LulusMengulang'],
      correctOptionIndex: 0,
      explanation: `Karena \`${minScore} >= ${minScore}\` bernilai true, Blade merender blok \`<p>Lulus</p>\`.`
    },
    {
      id: `${lessonKey}-blade-3`,
      kind: 'flow-quiz',
      prompt: 'Apa fungsi direktif `@csrf` di dalam `<form method="POST">` Laravel Blade?',
      files: [{ name: 'login.blade.php', code: `<form method="POST" action="/login">\n  @csrf\n  <button type="submit">Masuk</button>\n</form>` }],
      focusLine: 2,
      options: [
        'Menambahkan token keamanan CSRF tersembunyi pada form',
        'Menghapus sesi login sebelumnya',
        'Mengirim form tanpa reload halaman',
        'Mengenkripsi password menjadi MD5'
      ],
      correctOptionIndex: 0,
      explanation: '`@csrf` menghasilkan input hidden `_token` untuk melindungi aplikasi dari serangan Cross-Site Request Forgery.'
    },
    {
      id: `${lessonKey}-blade-4`,
      kind: 'flow-quiz',
      prompt: `Jika \`$items\` berisi ${itemCount} data, berapa kali tag \`<li>\` diulang oleh \`@foreach\`?`,
      files: [{ name: 'list.blade.php', code: `<ul>\n@foreach($items as $item)\n  <li>{{ $item }}</li>\n@endforeach\n</ul>` }],
      focusLine: 2,
      options: [`${itemCount} kali`, '1 kali', '0 kali', `${itemCount + 1} kali`],
      correctOptionIndex: 0,
      explanation: `\`@foreach\` mengulang isi blok satu kali untuk setiap elemen di \`$items\` (${itemCount} kali).`
    },
    {
      id: `${lessonKey}-blade-5`,
      kind: 'bug-hunt',
      prompt: 'Template Blade ini error karena blok `@if` tidak ditutup dengan direktif yang benar. Klik baris yang salah!',
      files: [{ name: 'status.blade.php', code: `@if($aktif)\n  <span>Online</span>\n@endfor` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: 'Blok `@if` harus ditutup dengan `@endif`, bukan `@endfor`.'
    },
    {
      id: `${lessonKey}-blade-6`,
      kind: 'flow-quiz',
      prompt: 'Direktif Blade mana yang digunakan untuk mewarisi layout induk seperti `layouts.app`?',
      files: [{ name: 'home.blade.php', code: `@extends('layouts.app')\n\n@section('content')\n  <p>Isi Halaman</p>\n@endsection` }],
      focusLine: 1,
      options: ['@extends', '@include', '@yield', '@push'],
      correctOptionIndex: 0,
      explanation: '`@extends` menentukan template parent yang diwarisi oleh view anak.'
    },
    {
      id: `${lessonKey}-blade-7`,
      kind: 'flow-quiz',
      prompt: 'Berbeda dengan `{{ $html }}`, apa fungsi sintaks `{!! $html !!}` di Blade?',
      files: [{ name: 'raw.blade.php', code: `<div>{!! $html !!}</div>` }],
      focusLine: 1,
      options: [
        'Menampilkan HTML apa adanya tanpa escaping',
        'Mengubah teks menjadi huruf kapital semua',
        'Menyembunyikan elemen div dari DOM',
        'Menghapus seluruh tag HTML secara otomatis'
      ],
      correctOptionIndex: 0,
      explanation: '`{!! ... !!}` mencetak output tanpa `htmlspecialchars`, sehingga cocok hanya untuk HTML terpercaya.'
    },
    {
      id: `${lessonKey}-blade-8`,
      kind: 'bug-hunt',
      prompt: 'Perulangan `@foreach` berikut ditutup dengan direktif yang keliru. Klik baris penyebab errornya!',
      files: [{ name: 'loop.blade.php', code: `@foreach($users as $u)\n  <p>{{ $u }}</p>\n@endif` }],
      bugFileIndex: 0,
      bugLine: 3,
      explanation: '`@foreach` harus ditutup dengan `@endforeach`, bukan `@endif`.'
    }
  ];
}

function buildImperativeSupplementaryQuestions(
  langId: string,
  lessonKey: string,
  seed: number
): CurriculumQuestion[] {
  const adapter = ADAPTERS[langId] ?? ADAPTERS.javascript;
  const s = seed % 5;

  const a = 4000 + s * 1000;
  const b = 2 + (s % 3);
  const c = 1500 + s * 500;
  const calcAnswer = a * b + c;

  const score = 65 + s * 10;
  const limit = 80;
  const passText = ['Lulus', 'Mantap', 'Hebat', 'Berhasil', 'Aktif'][s];
  const failText = ['Remedial', 'Belum', 'Ulangi', 'CobaLagi', 'Tunda'][s];
  const ifAnswer = score >= limit ? passText : failText;

  const loopItems = [5 + s, 10 + s, 15 + s];
  const loopSum = loopItems.reduce((acc, n) => acc + n, 0);

  const minX = 70;
  const minY = 80;
  const xVal = 65 + s * 5;
  const yVal = 85;
  const logicAnswer = xVal >= minX && yVal >= minY ? 'true' : 'false';

  const arr = [12 + s, 24 + s, 36 + s, 48 + s];
  const idx = (s + 1) % 3;
  const extra = 5 + s * 2;
  const arrAnswer = arr[idx] + extra;

  const boundaryLimit = 50 + s * 10;
  const opBase = 2000 + s * 500;
  const opBonus = 500 + s * 100;

  const prefix = ['EXO', 'DEV', 'KODE', 'PRO', 'LAB'][s];
  const tagNum = 101 + s * 7;

  const bugBoundary = adapter.renderBugBoundary(boundaryLimit);
  const bugOp = adapter.renderBugOperator(opBase, opBonus);

  return [
    {
      id: `${lessonKey}-imp-1`,
      kind: 'flow-quiz',
      prompt: 'Berapa angka akhir variabel `total` yang dicetak oleh potongan kode ini?',
      hint: 'Kerjakan perkalian lebih dulu sebelum penjumlahan.',
      files: [{ name: `hitung.${adapter.ext}`, code: adapter.renderCalc(a, b, c) }],
      focusLine: 3,
      options: [
        String(calcAnswer),
        String(calcAnswer + 1000),
        String(a * b),
        String((a + c) * b)
      ],
      correctOptionIndex: 0,
      explanation: `\`${a} * ${b} = ${a * b}\`, lalu ditambah \`${c}\` menghasilkan \`${calcAnswer}\`.`
    },
    {
      id: `${lessonKey}-imp-2`,
      kind: 'flow-quiz',
      prompt: `Teks apa yang dicetak oleh kondisi \`if (skor >= ${limit})\` di bawah ini?`,
      hint: `Bandingkan nilai \`skor\` (${score}) dengan batas \`${limit}\`.`,
      files: [{ name: `cek_skor.${adapter.ext}`, code: adapter.renderIfElse(score, limit, passText, failText) }],
      focusLine: 3,
      options: [ifAnswer, ifAnswer === passText ? failText : passText, String(score), 'Error'],
      correctOptionIndex: 0,
      explanation: `Karena \`${score} >= ${limit}\` bernilai ${score >= limit}, maka yang tercetak adalah "${ifAnswer}".`
    },
    {
      id: `${lessonKey}-imp-3`,
      kind: 'flow-quiz',
      prompt: 'Berapa nilai akhir `jumlah` setelah perulangan selesai menjumlahkan seluruh elemen?',
      hint: `Jumlahkan semua angka: ${loopItems.join(' + ')}.`,
      files: [{ name: `loop_sum.${adapter.ext}`, code: adapter.renderLoopSum(loopItems) }],
      focusLine: 4,
      options: [
        String(loopSum),
        String(loopSum - loopItems[0]),
        String(loopSum + 10),
        String(loopItems.length)
      ],
      correctOptionIndex: 0,
      explanation: `${loopItems.join(' + ')} = ${loopSum}.`
    },
    {
      id: `${lessonKey}-imp-4`,
      kind: 'flow-quiz',
      prompt: 'Apa hasil evaluasi ekspresi logika AND (`lolos`) pada kode berikut?',
      hint: 'Operator AND bernilai benar hanya jika KEDUA syarat terpenuhi.',
      files: [{ name: `logika.${adapter.ext}`, code: adapter.renderLogicAnd(xVal, yVal, minX, minY) }],
      focusLine: 3,
      options: [
        logicAnswer,
        logicAnswer === 'true' ? 'false' : 'true',
        String(xVal),
        'null'
      ],
      correctOptionIndex: 0,
      explanation: `\`poin >= ${minX}\` (${xVal >= minX}) dan \`hadir >= ${minY}\` (${yVal >= minY}) menghasilkan \`${logicAnswer}\`.`
    },
    {
      id: `${lessonKey}-imp-5`,
      kind: 'flow-quiz',
      prompt: `Indeks array dimulai dari 0. Berapa nilai \`hasil\` yang dicetak kode di bawah ini?`,
      hint: `Ambil elemen indeks ke-${idx}, lalu tambahkan ${extra}.`,
      files: [{ name: `array_idx.${adapter.ext}`, code: adapter.renderArrayIndex(arr, idx, extra) }],
      focusLine: 2,
      options: [
        String(arrAnswer),
        String(arr[idx]),
        String(arr[(idx + 1) % arr.length] + extra),
        String(extra)
      ],
      correctOptionIndex: 0,
      explanation: `Elemen pada indeks ${idx} adalah ${arr[idx]}, ditambah ${extra} menjadi ${arrAnswer}.`
    },
    {
      id: `${lessonKey}-imp-6`,
      kind: 'bug-hunt',
      prompt: `Fungsi ini seharusnya mengembalikan true saat nilai TEPAT sama dengan ${boundaryLimit}, tapi gagal! Klik baris yang salah.`,
      hint: 'Perhatikan operator perbandingan pada kondisi `if`.',
      files: [{ name: `batas_bug.${adapter.ext}`, code: bugBoundary.code }],
      bugFileIndex: 0,
      bugLine: bugBoundary.bugLine,
      explanation: `Operator \`>\` tidak menyertakan nilai yang sama persis dengan ${boundaryLimit}. Seharusnya memakai \`>=\`.`
    },
    {
      id: `${lessonKey}-imp-7`,
      kind: 'bug-hunt',
      prompt: 'Fungsi `tambahBonus` malah mengurangi saldo alih-alih menambahnya! Klik baris penyebab bug.',
      hint: 'Periksa operator aritmatika saat menghitung variabel `akhir`.',
      files: [{ name: `bonus_bug.${adapter.ext}`, code: bugOp.code }],
      bugFileIndex: 0,
      bugLine: bugOp.bugLine,
      explanation: 'Baris tersebut memakai operator `-` sehingga saldo berkurang. Seharusnya memakai `+`.'
    },
    {
      id: `${lessonKey}-imp-8`,
      kind: 'flow-quiz',
      prompt: 'Teks apa yang dihasilkan dari penggabungan string `kode` di bawah ini?',
      files: [{ name: `string_kode.${adapter.ext}`, code: adapter.renderStringConcat(prefix, tagNum) }],
      focusLine: 2,
      options: [
        `${prefix}-${tagNum}`,
        `${prefix}${tagNum}`,
        `${tagNum}-${prefix}`,
        `${prefix}_0`
      ],
      correctOptionIndex: 0,
      explanation: `String "${prefix}", tanda "-", dan angka ${tagNum} digabungkan menjadi "${prefix}-${tagNum}".`
    }
  ];
}

/**
 * Memastikan setiap level pembelajaran memiliki tepat 10 pertanyaan unik
 * dengan posisi dan isi jawaban yang bervariasi.
 */
export function expandQuestionsToTen(
  langId: string,
  lessonNodeId: string,
  baseQuestions: CurriculumQuestion[],
  languagePool: CurriculumQuestion[]
): CurriculumQuestion[] {
  const TARGET_COUNT = 10;
  const lessonKey = `${langId}-${lessonNodeId}`;
  const seed = hashSeed(lessonKey);

  let supplementary: CurriculumQuestion[];
  if (langId === 'html') {
    supplementary = buildHtmlSupplementaryQuestions(lessonKey, seed);
  } else if (langId === 'css') {
    supplementary = buildCssSupplementaryQuestions(lessonKey, seed);
  } else if (langId === 'blade') {
    supplementary = buildBladeSupplementaryQuestions(lessonKey, seed);
  } else {
    supplementary = buildImperativeSupplementaryQuestions(langId, lessonKey, seed);
  }

  const combined: CurriculumQuestion[] = [];
  const usedIds = new Set<string>();
  const usedPrompts = new Set<string>();

  const tryAdd = (q: CurriculumQuestion) => {
    if (combined.length >= TARGET_COUNT) return;
    if (usedIds.has(q.id) || usedPrompts.has(q.prompt)) return;
    usedIds.add(q.id);
    usedPrompts.add(q.prompt);
    combined.push(shuffleQuestionOptions(q, combined.length + seed));
  };

  for (const q of baseQuestions) tryAdd(q);
  for (const q of supplementary) tryAdd(q);
  for (const q of languagePool) tryAdd({ ...q, id: `${lessonKey}-pool-${q.id}` });

  return combined.slice(0, TARGET_COUNT);
}
