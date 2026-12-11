import type { LanguageId } from './languages';
import {
  UNIT1_BY_LANGUAGE,
  type LessonMaterialSection,
  type Unit1LessonSpec
} from './curriculumUnit1';
import { expandQuestionsToTen } from './lessonQuestionBank';
import { getCustomQuestionsForNode } from './customCurriculum';

export type { LessonMaterialSection, Unit1LessonSpec };
export type ChallengeKind = 'flow-quiz' | 'bug-hunt' | 'multi-file-flow';

export interface CurriculumFileTab {
  name: string;
  code: string;
}

export interface CurriculumQuestion {
  id: string;
  kind: ChallengeKind;
  prompt: string;
  hint?: string;
  files: CurriculumFileTab[];
  activeFileIndex?: number;
  focusLine?: number;
  options?: string[];
  correctOptionIndex?: number;
  bugFileIndex?: number;
  bugLine?: number;
  explanation: string;
}

export interface ChallengeLessonSpec {
  nodeId: 'jump-gate' | 'u2-l1' | 'u2-l2' | 'u3-l1';
  unit?: 2 | 3;
  title: string;
  subtitle: string;
  xpReward: number;
  minCorrectToPass?: number;
  questions: CurriculumQuestion[];
}

export type ActivePathLesson = Unit1LessonSpec | ChallengeLessonSpec;

export interface LanguageCurriculum {
  languageId: LanguageId;
  languageLabel: string;
  unit1Title: string;
  unit2Title: string;
  unit3Title: string;
  unit1: [Unit1LessonSpec, Unit1LessonSpec, Unit1LessonSpec];
  jumpQuiz: ChallengeLessonSpec;
  unit2: [ChallengeLessonSpec, ChallengeLessonSpec];
  unit3: ChallengeLessonSpec;
}

export interface LearningProgressState {
  completedNodesByLang: Record<string, string[]>;
  chestClaimedByLang: Record<string, boolean>;
  jumpUnlockedByLang: Record<string, boolean>;
}

export function createEmptyLearningProgress(): LearningProgressState {
  return {
    completedNodesByLang: {},
    chestClaimedByLang: {},
    jumpUnlockedByLang: {}
  };
}

const CURRICULA: Record<string, LanguageCurriculum> = {
  javascript: {
    languageId: 'javascript',
    languageLabel: 'JavaScript',
    unit1Title: 'Dasar Alur Eksekusi JS',
    unit2Title: 'Logika Kasir & Async Antrean JS',
    unit3Title: 'Arsitektur Modul ES6 & API',
    unit1: UNIT1_BY_LANGUAGE.javascript,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat JavaScript',
      subtitle: 'Tebak hasil checkout JS & temukan bug batas minimum ongkir',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Kalkulator Checkout & Kupon JS',
        subtitle: 'Uji alur diskon bertingkat & bug operator batas',
        xpReward: 35,
        questions: [
          {
            id: 'js-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai `tagihan` yang dicetak pada akhir eksekusi `hitungCheckout(120000, "HEMAT10")`?',
            hint: 'Cek apakah kedua kondisi `if` bernilai benar.',
            files: [
              {
                name: 'checkout.js',
                code: `function hitungCheckout(subtotal, kodePromo) {
  let diskon = 0;
  if (subtotal >= 100000) {
    diskon = 15000;
  }
  if (kodePromo === "HEMAT10") {
    diskon += 10000;
  }
  return subtotal - diskon;
}
const tagihan = hitungCheckout(120000, "HEMAT10");
console.log(tagihan);`
              }
            ],
            focusLine: 11,
            options: ['95000', '105000', '110000', '120000'],
            correctOptionIndex: 0,
            explanation: 'Subtotal 120000 mendapat diskon 15000, ditambah promo HEMAT10 sebesar 10000, sehingga 120000 - 25000 = 95000.'
          },
          {
            id: 'js-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Pelanggan yang belanja tepat 50000 seharusnya dapat gratis ongkir, tapi fungsi masih return `false`. Klik baris yang salah!',
            hint: 'Periksa operator perbandingan di kondisi `if`.',
            files: [
              {
                name: 'ongkir.js',
                code: `function cekGratisOngkir(totalBelanja) {
  const minimal = 50000;
  if (totalBelanja > minimal) {
    return true;
  }
  return false;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Operator `>` mengecualikan tepat 50000. Ubah menjadi `totalBelanja >= minimal`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Antrean Pesanan & Batas Array JS',
        subtitle: 'Lacak keyword `continue` dan bug `off-by-one` loop',
        xpReward: 40,
        questions: [
          {
            id: 'js-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai `jumlah` yang dikembalikan `prosesAntrean` ketika item B memiliki `aktif: false`?',
            hint: 'Statement `continue` melompati iterasi saat ini.',
            files: [
              {
                name: 'antrean.js',
                code: `function prosesAntrean(daftar) {
  const diproses = [];
  for (let i = 0; i < daftar.length; i++) {
    if (daftar[i].aktif === false) continue;
    diproses.push(daftar[i].nama);
  }
  return diproses.length;
}
const jumlah = prosesAntrean([
  { nama: "A", aktif: true },
  { nama: "B", aktif: false },
  { nama: "C", aktif: true }
]);`
              }
            ],
            focusLine: 4,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Item B dilewati oleh `continue`, jadi hanya A dan C (2 item) yang masuk ke array `diproses`.'
          },
          {
            id: 'js-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi `hitungRataRata` ini selalu menghasilkan `NaN`. Klik baris penyebab bugnya!',
            hint: 'Lihat kondisi batas akhir loop `for`.',
            files: [
              {
                name: 'statistik.js',
                code: `function hitungRataRata(nilaiList) {
  let total = 0;
  for (let i = 0; i <= nilaiList.length; i++) {
    total += nilaiList[i];
  }
  return total / nilaiList.length;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Kondisi `i <= nilaiList.length` mengakses indeks `undefined` di iterasi terakhir sehingga hasil menjadi `NaN`. Seharusnya `i < nilaiList.length`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Alur ES Module: Route → Controller → Promo',
      subtitle: 'Bedah pemanggilan antar modul JS & cari letak perhitungan total',
      xpReward: 50,
      questions: [
        {
          id: 'js-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Saat `handleRequestOrder` dipanggil, bagaimana urutan eksekusi antar file JS?',
          hint: 'Cek `import` di bagian atas tiap file.',
          files: [
            {
              name: 'routes/orderRoute.js',
              code: `import { buatRingkasanOrder } from '../controllers/orderController.js';

export function handleRequestOrder(req) {
  const hasil = buatRingkasanOrder(req.harga, req.qty);
  return { status: 200, data: hasil };
}`
            },
            {
              name: 'controllers/orderController.js',
              code: `import { hitungDiskonMember } from '../services/promoService.js';

export function buatRingkasanOrder(harga, qty) {
  const subtotal = harga * qty;
  const diskon = hitungDiskonMember(subtotal);
  return { subtotal, diskon, total: subtotal - diskon };
}`
            },
            {
              name: 'services/promoService.js',
              code: `export function hitungDiskonMember(subtotal) {
  if (subtotal >= 100000) {
    return 15000;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'orderRoute.js → orderController.js → promoService.js',
            'promoService.js → orderRoute.js → orderController.js',
            'orderController.js → orderRoute.js → promoService.js',
            'promoService.js → orderController.js → orderRoute.js'
          ],
          correctOptionIndex: 0,
          explanation: 'Route memanggil controller `buatRingkasanOrder`, lalu controller memanggil `hitungDiskonMember` di service promo.'
        },
        {
          id: 'js-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `req.harga = 60000` dan `req.qty = 2`, berapa nilai `data.total` yang dikembalikan route?',
          hint: 'Hitung subtotal lalu cek apakah >= 100000 di `promoService.js`.',
          files: [
            {
              name: 'routes/orderRoute.js',
              code: `import { buatRingkasanOrder } from '../controllers/orderController.js';

export function handleRequestOrder(req) {
  const hasil = buatRingkasanOrder(req.harga, req.qty);
  return { status: 200, data: hasil };
}`
            },
            {
              name: 'controllers/orderController.js',
              code: `import { hitungDiskonMember } from '../services/promoService.js';

export function buatRingkasanOrder(harga, qty) {
  const subtotal = harga * qty;
  const diskon = hitungDiskonMember(subtotal);
  return { subtotal, diskon, total: subtotal - diskon };
}`
            },
            {
              name: 'services/promoService.js',
              code: `export function hitungDiskonMember(subtotal) {
  if (subtotal >= 100000) {
    return 15000;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 1,
          options: ['105000', '120000', '15000', '135000'],
          correctOptionIndex: 0,
          explanation: 'Subtotal = 120000, diskon = 15000, jadi `total` = 105000.'
        },
        {
          id: 'js-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Total tagihan ternyata bertambah bukannya berkurang! Buka tab file yang tepat dan klik baris yang menghitung `total` dengan keliru.',
          hint: 'Cek `controllers/orderController.js`.',
          files: [
            {
              name: 'routes/orderRoute.js',
              code: `import { buatRingkasanOrder } from '../controllers/orderController.js';

export function handleRequestOrder(req) {
  const hasil = buatRingkasanOrder(req.harga, req.qty);
  return { status: 200, data: hasil };
}`
            },
            {
              name: 'controllers/orderController.js',
              code: `import { hitungDiskonMember } from '../services/promoService.js';

export function buatRingkasanOrder(harga, qty) {
  const subtotal = harga * qty;
  const diskon = hitungDiskonMember(subtotal);
  return { subtotal, diskon, total: subtotal + diskon };
}`
            },
            {
              name: 'services/promoService.js',
              code: `export function hitungDiskonMember(subtotal) {
  if (subtotal >= 100000) {
    return 15000;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 6,
          explanation: 'Di `orderController.js` baris 6 tertulis `total: subtotal + diskon` yang seharusnya `subtotal - diskon`.'
        }
      ]
    }
  },

  python: {
    languageId: 'python',
    languageLabel: 'Python',
    unit1Title: 'Fondasi Pythonic & Indentasi',
    unit2Title: 'Penilaian Otomatis & Filter Log Python',
    unit3Title: 'Pipeline Paket Python Modular',
    unit1: UNIT1_BY_LANGUAGE.python,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Python',
      subtitle: 'Uji tebak alur bobot nilai & cari bug pada logika Python',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Penghitung Grade & Remidi Python',
        subtitle: 'Tebak nilai akhir `status` & temukan bug batas lulus',
        xpReward: 35,
        questions: [
          {
            id: 'py-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Apa isi variabel `hasil` setelah memanggil `cek_kelulusan(75, True)`?',
            hint: 'Perhatikan penambahan `bonus` jika `tugas_lengkap` bernilai `True`.',
            files: [
              {
                name: 'kelulusan.py',
                code: `def cek_kelulusan(nilai, tugas_lengkap):
    akhir = nilai
    if tugas_lengkap:
        akhir += 10
    if akhir >= 85:
        return "Lulus Predikat A"
    return "Lulus Reguler"

hasil = cek_kelulusan(75, True)
print(hasil)`
              }
            ],
            focusLine: 9,
            options: ['Lulus Predikat A', 'Lulus Reguler', '75', '85'],
            correctOptionIndex: 0,
            explanation: 'Nilai 75 + bonus tugas lengkap 10 = 85. Karena `akhir >= 85`, fungsi mengembalikan "Lulus Predikat A".'
          },
          {
            id: 'py-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Siswa dengan nilai tepat `75` seharusnya lulus, tetapi fungsi mengembalikan `"Mengulang"`. Klik baris bugnya!',
            hint: 'Cek operator perbandingan di baris pengecekan minimal.',
            files: [
              {
                name: 'kkm.py',
                code: `def cek_kkm(nilai):
    kkm = 75
    if nilai > kkm:
        return "Lulus"
    return "Mengulang"`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Kondisi `nilai > kkm` membuat nilai tepat 75 tidak lulus. Seharusnya `if nilai >= kkm:`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Saring Log Sensor & Akumulasi List',
        subtitle: 'Lacak dict Python dan temukan bug penimpaan nilai',
        xpReward: 40,
        questions: [
          {
            id: 'py-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa panjang list yang dikembalikan `ambil_sensor_valid` untuk data di bawah?',
            hint: 'Data dengan `valid: False` dilewati oleh `continue`.',
            files: [
              {
                name: 'sensor.py',
                code: `def ambil_sensor_valid(logs):
    hasil = []
    for item in logs:
        if not item["valid"]:
            continue
        hasil.append(item["suhu"])
    return len(hasil)

jumlah = ambil_sensor_valid([
    {"suhu": 28, "valid": True},
    {"suhu": 999, "valid": False},
    {"suhu": 30, "valid": True},
])`
              }
            ],
            focusLine: 4,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Log kedua (`999`) dilewati karena `not item["valid"]` bernilai True, jadi hanya 2 data valid yang masuk.'
          },
          {
            id: 'py-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi `hitung_rata_rata` hanya menghitung nilai elemen terakhir saja. Klik baris yang menyebabkan bug!',
            hint: 'Perhatikan operator penugasan di dalam loop `for`.',
            files: [
              {
                name: 'rata_rata.py',
                code: `def hitung_rata_rata(nilai_list):
    total = 0
    for nilai in nilai_list:
        total = nilai
    return total / len(nilai_list)`
              }
            ],
            bugFileIndex: 0,
            bugLine: 4,
            explanation: 'Baris `total = nilai` menimpa variabel `total` di tiap iterasi. Seharusnya `total += nilai`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Pipeline Paket: app.py → grader.py → rules.py',
      subtitle: 'Telusuri modul Python penilaian & deteksi bug rumus lintas file',
      xpReward: 50,
      questions: [
        {
          id: 'py-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan pemanggilan modul saat `proses_nilai_siswa` dijalankan dari `app.py`?',
          hint: 'Periksa baris `import` di setiap file.',
          files: [
            {
              name: 'app.py',
              code: `from grader import evaluasi_nilai

def proses_nilai_siswa(uts, uas):
    laporan = evaluasi_nilai(uts, uas)
    return {"status": "ok", "laporan": laporan}`
            },
            {
              name: 'grader.py',
              code: `from rules import tentukan_predikat

def evaluasi_nilai(uts, uas):
    rata = (uts + uas) / 2
    predikat = tentukan_predikat(rata)
    return {"rata": rata, "predikat": predikat}`
            },
            {
              name: 'rules.py',
              code: `def tentukan_predikat(rata):
    if rata >= 85:
        return "A"
    return "B"`
            }
          ],
          activeFileIndex: 0,
          options: [
            'app.py → grader.py → rules.py',
            'rules.py → app.py → grader.py',
            'grader.py → app.py → rules.py',
            'rules.py → grader.py → app.py'
          ],
          correctOptionIndex: 0,
          explanation: '`app.py` memanggil `evaluasi_nilai` di `grader.py`, yang kemudian memanggil `tentukan_predikat` di `rules.py`.'
        },
        {
          id: 'py-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `uts = 80` dan `uas = 90`, apa nilai `predikat` yang dihasilkan?',
          hint: 'Hitung `(80 + 90) / 2` di `grader.py`, lalu cek `rules.py`.',
          files: [
            {
              name: 'app.py',
              code: `from grader import evaluasi_nilai

def proses_nilai_siswa(uts, uas):
    laporan = evaluasi_nilai(uts, uas)
    return {"status": "ok", "laporan": laporan}`
            },
            {
              name: 'grader.py',
              code: `from rules import tentukan_predikat

def evaluasi_nilai(uts, uas):
    rata = (uts + uas) / 2
    predikat = tentukan_predikat(rata)
    return {"rata": rata, "predikat": predikat}`
            },
            {
              name: 'rules.py',
              code: `def tentukan_predikat(rata):
    if rata >= 85:
        return "A"
    return "B"`
            }
          ],
          activeFileIndex: 1,
          options: ['"A"', '"B"', '85', '"ok"'],
          correctOptionIndex: 0,
          explanation: 'Rata-rata = 85. Karena `rata >= 85` bernilai benar, `rules.py` mengembalikan `"A"`.'
        },
        {
          id: 'py-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Rata-rata nilai keluar lebih besar dari 100 karena lupa membagi 2! Buka tab yang sesuai dan klik baris rumusnya.',
          hint: 'Cek `grader.py`.',
          files: [
            {
              name: 'app.py',
              code: `from grader import evaluasi_nilai

def proses_nilai_siswa(uts, uas):
    laporan = evaluasi_nilai(uts, uas)
    return {"status": "ok", "laporan": laporan}`
            },
            {
              name: 'grader.py',
              code: `from rules import tentukan_predikat

def evaluasi_nilai(uts, uas):
    rata = uts + uas
    predikat = tentukan_predikat(rata)
    return {"rata": rata, "predikat": predikat}`
            },
            {
              name: 'rules.py',
              code: `def tentukan_predikat(rata):
    if rata >= 85:
        return "A"
    return "B"`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 4,
          explanation: 'Di `grader.py` baris 4 tertulis `rata = uts + uas` tanpa `/ 2`, sehingga nilai rata-rata melonjak dua kali lipat.'
        }
      ]
    }
  },

  php: {
    languageId: 'php',
    languageLabel: 'PHP',
    unit1Title: 'Dasar Variabel $ & Alur Server PHP',
    unit2Title: 'Logika Absensi & Rekap PHP',
    unit3Title: 'Arsitektur Controller & Service PHP',
    unit1: UNIT1_BY_LANGUAGE.php,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat PHP',
      subtitle: 'Uji tebak poin absensi & temukan bug operator PHP',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Kalkulasi Poin Disiplin & Bonus PHP',
        subtitle: 'Tebak output `$poin` & cari bug kondisi telat',
        xpReward: 35,
        questions: [
          {
            id: 'php-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai akhir `$poin` yang dicetak saat `$jamDatang = 7` dan `$seragamRapi = true`?',
            hint: 'Cek kedua blok `if` secara berurutan.',
            files: [
              {
                name: 'AbsensiController.php',
                code: `<?php
function hitungPoin($jamDatang, $seragamRapi) {
  $poin = 80;
  if ($jamDatang <= 7) {
    $poin += 15;
  }
  if ($seragamRapi === true) {
    $poin += 5;
  }
  return $poin;
}
echo hitungPoin(7, true);`
              }
            ],
            focusLine: 12,
            options: ['100', '95', '85', '80'],
            correctOptionIndex: 0,
            explanation: 'Poin awal 80 + 15 (datang <= 7) + 5 (seragam rapi) = 100.'
          },
          {
            id: 'php-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Siswa yang hadir tepat pukul `7` dianggap terlambat oleh fungsi ini. Klik baris bugnya!',
            hint: 'Periksa operator `<` vs `<=`.',
            files: [
              {
                name: 'cek_hadir.php',
                code: `<?php
function isTepatWaktu($jamDatang) {
  $batas = 7;
  if ($jamDatang < $batas) {
    return true;
  }
  return false;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 4,
            explanation: 'Kondisi `$jamDatang < $batas` membuat angka tepat 7 menghasilkan `false`. Seharusnya `<=`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter Daftar Hadir & Akumulasi Array PHP',
        subtitle: 'Lacak `continue` di `foreach` & cari bug akumulator',
        xpReward: 40,
        questions: [
          {
            id: 'php-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa jumlah peserta berstatus `"hadir"` yang dikembalikan `hitungPesertaHadir`?',
            hint: 'Peserta berstatus `"izin"` dilewati.',
            files: [
              {
                name: 'rekap.php',
                code: `<?php
function hitungPesertaHadir($daftar) {
  $hadir = [];
  foreach ($daftar as $row) {
    if ($row['status'] !== 'hadir') continue;
    $hadir[] = $row['nama'];
  }
  return count($hadir);
}
$total = hitungPesertaHadir([
  ['nama' => 'Dina', 'status' => 'hadir'],
  ['nama' => 'Budi', 'status' => 'izin'],
  ['nama' => 'Rafi', 'status' => 'hadir'],
]);`
              }
            ],
            focusLine: 5,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Budi berstatus `izin` sehingga dilewati `continue`; hanya Dina dan Rafi (2 orang) yang dihitung.'
          },
          {
            id: 'php-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi `totalOmzet` tidak menjumlahkan semua transaksi melainkan hanya mengambil angka terakhir. Klik baris bugnya!',
            hint: 'Lihat cara update `$total` di dalam `foreach`.',
            files: [
              {
                name: 'omzet.php',
                code: `<?php
function totalOmzet($transaksi) {
  $total = 0;
  foreach ($transaksi as $nominal) {
    $total = $nominal;
  }
  return $total;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 5,
            explanation: '`$total = $nominal;` menimpa total sebelumnya. Seharusnya `$total += $nominal;`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Alur MVC PHP: index.php → AbsensiController → PoinService',
      subtitle: 'Bedah alur antar file PHP dan temukan bug pengurangan poin',
      xpReward: 50,
      questions: [
        {
          id: 'php-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan alur file ketika `prosesAbsen` dijalankan?',
          hint: 'Lihat `require_once` di bagian atas file.',
          files: [
            {
              name: 'index.php',
              code: `<?php
require_once 'AbsensiController.php';

function prosesAbsen($menitTelat) {
  return simpanKehadiran($menitTelat);
}`
            },
            {
              name: 'AbsensiController.php',
              code: `<?php
require_once 'PoinService.php';

function simpanKehadiran($menitTelat) {
  $potongan = hitungPotongan($menitTelat);
  return ['poin_akhir' => 100 - $potongan];
}`
            },
            {
              name: 'PoinService.php',
              code: `<?php
function hitungPotongan($menitTelat) {
  if ($menitTelat > 10) {
    return 15;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'index.php → AbsensiController.php → PoinService.php',
            'PoinService.php → index.php → AbsensiController.php',
            'AbsensiController.php → index.php → PoinService.php',
            'PoinService.php → AbsensiController.php → index.php'
          ],
          correctOptionIndex: 0,
          explanation: '`index.php` memanggil `AbsensiController.php`, lalu controller memanggil `PoinService.php`.'
        },
        {
          id: 'php-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `$menitTelat = 20`, berapa nilai `poin_akhir` yang dikembalikan?',
          hint: 'Cek potongan untuk `> 10` menit di `PoinService.php`.',
          files: [
            {
              name: 'index.php',
              code: `<?php
require_once 'AbsensiController.php';

function prosesAbsen($menitTelat) {
  return simpanKehadiran($menitTelat);
}`
            },
            {
              name: 'AbsensiController.php',
              code: `<?php
require_once 'PoinService.php';

function simpanKehadiran($menitTelat) {
  $potongan = hitungPotongan($menitTelat);
  return ['poin_akhir' => 100 - $potongan];
}`
            },
            {
              name: 'PoinService.php',
              code: `<?php
function hitungPotongan($menitTelat) {
  if ($menitTelat > 10) {
    return 15;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 1,
          options: ['85', '100', '115', '15'],
          correctOptionIndex: 0,
          explanation: 'Telat 20 menit (> 10) mendapat potongan 15, sehingga `poin_akhir` = 100 - 15 = 85.'
        },
        {
          id: 'php-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Siswa yang telat malah poinnya BERTAMBAH jadi 115! Buka tab yang tepat dan klik baris yang salah hitung.',
          hint: 'Cek baris return di `AbsensiController.php`.',
          files: [
            {
              name: 'index.php',
              code: `<?php
require_once 'AbsensiController.php';

function prosesAbsen($menitTelat) {
  return simpanKehadiran($menitTelat);
}`
            },
            {
              name: 'AbsensiController.php',
              code: `<?php
require_once 'PoinService.php';

function simpanKehadiran($menitTelat) {
  $potongan = hitungPotongan($menitTelat);
  return ['poin_akhir' => 100 + $potongan];
}`
            },
            {
              name: 'PoinService.php',
              code: `<?php
function hitungPotongan($menitTelat) {
  if ($menitTelat > 10) {
    return 15;
  }
  return 0;
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 6,
          explanation: 'Di `AbsensiController.php` baris 6 tertulis `100 + $potongan`, padahal seharusnya `100 - $potongan`.'
        }
      ]
    }
  },

  typescript: {
    languageId: 'typescript',
    languageLabel: 'TypeScript',
    unit1Title: 'Sistem Tipe & Kontrak Data TS',
    unit2Title: 'Validasi Payload Ketat & Type Guard',
    unit3Title: 'Arsitektur Modular TypeScript',
    unit1: UNIT1_BY_LANGUAGE.typescript,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat TypeScript',
      subtitle: 'Uji tebak nilai fungsi bertipe & temukan bug pada logic TS',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Validasi Tagihan & Pajak Bertipe TS',
        subtitle: 'Prediksi output `PaymentSummary` & cari bug role guard',
        xpReward: 35,
        questions: [
          {
            id: 'ts-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai `total` pada hasil `hitungInvoice({ nominal: 200000, member: true })`?',
            hint: 'Cek apakah diskon member mengurangi nominal sebelum ditambah admin.',
            files: [
              {
                name: 'invoice.ts',
                code: `interface InvoiceInput { nominal: number; member: boolean; }
function hitungInvoice(input: InvoiceInput): number {
  const admin = 2500;
  const diskon = input.member ? 20000 : 0;
  return input.nominal - diskon + admin;
}
const total = hitungInvoice({ nominal: 200000, member: true });`
              }
            ],
            focusLine: 7,
            options: ['182500', '202500', '180000', '177500'],
            correctOptionIndex: 0,
            explanation: '200000 - 20000 (member) + 2500 (admin) = 182500.'
          },
          {
            id: 'ts-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Pengguna dengan `role: "admin"` seharusnya diizinkan masuk, tapi fungsi selalu mengembalikan `false`! Klik baris bugnya.',
            hint: 'Periksa operator logika `&&` vs `||`.',
            files: [
              {
                name: 'guard.ts',
                code: `type Role = "admin" | "superadmin" | "user";
function bolehMasukPanel(role: Role): boolean {
  if (role === "admin" && role === "superadmin") {
    return true;
  }
  return false;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Satu variabel `role` tidak mungkin bernilai `"admin"` dan `"superadmin"` sekaligus (`&&`). Seharusnya memakai `||`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter Koleksi Typed & Loop Safety',
        subtitle: 'Lacak filter union type dan bug indeks array',
        xpReward: 40,
        questions: [
          {
            id: 'ts-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa banyak tugas dengan status `"done"` yang dihitung fungsi berikut?',
            hint: 'Hanya item berstatus `"done"` yang lolos `if`.',
            files: [
              {
                name: 'tasks.ts',
                code: `type TaskStatus = "todo" | "done";
interface Task { title: string; status: TaskStatus; }
function countDone(tasks: Task[]): number {
  let total = 0;
  for (const t of tasks) {
    if (t.status !== "done") continue;
    total++;
  }
  return total;
}
const hasil = countDone([
  { title: "Setup", status: "done" },
  { title: "Test", status: "todo" },
  { title: "Deploy", status: "done" }
]);`
              }
            ],
            focusLine: 6,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Tugas "Test" dilewati, sehingga "Setup" dan "Deploy" (2 tugas) terhitung.'
          },
          {
            id: 'ts-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi pencarian skor tertinggi mengakses indeks di luar batas array. Klik baris penyebab bug!',
            hint: 'Lihat kondisi akhir pada loop `for`.',
            files: [
              {
                name: 'maxScore.ts',
                code: `function cariSkorTertinggi(scores: number[]): number {
  let max = 0;
  for (let i = 0; i <= scores.length; i++) {
    if (scores[i] > max) max = scores[i];
  }
  return max;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Batas `i <= scores.length` melebihi panjang array (`scores[scores.length]` bernilai `undefined`). Seharusnya `i < scores.length`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Modul TS: router.ts → paymentService.ts → taxHelper.ts',
      subtitle: 'Bedah alur service pembayaran TypeScript lintas 3 file',
      xpReward: 50,
      questions: [
        {
          id: 'ts-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana alur pemanggilan modul dari masuknya request hingga menghitung pajak?',
          hint: 'Telusuri `import` dari `router.ts`.',
          files: [
            {
              name: 'router.ts',
              code: `import { prosesBayar } from './paymentService';

export function postCheckout(amount: number) {
  return prosesBayar(amount);
}`
            },
            {
              name: 'paymentService.ts',
              code: `import { hitungPajak } from './taxHelper';

export function prosesBayar(amount: number) {
  const pajak = hitungPajak(amount);
  return { amount, pajak, grandTotal: amount + pajak };
}`
            },
            {
              name: 'taxHelper.ts',
              code: `export function hitungPajak(amount: number): number {
  return Math.round(amount * 0.1);
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'router.ts → paymentService.ts → taxHelper.ts',
            'taxHelper.ts → router.ts → paymentService.ts',
            'paymentService.ts → router.ts → taxHelper.ts',
            'taxHelper.ts → paymentService.ts → router.ts'
          ],
          correctOptionIndex: 0,
          explanation: '`router.ts` memanggil `prosesBayar` di `paymentService.ts`, lalu memanggil `hitungPajak` di `taxHelper.ts`.'
        },
        {
          id: 'ts-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `amount = 100000`, berapa nilai `grandTotal` yang dihasilkan?',
          hint: 'Pajak 10% dari 100000 = 10000.',
          files: [
            {
              name: 'router.ts',
              code: `import { prosesBayar } from './paymentService';

export function postCheckout(amount: number) {
  return prosesBayar(amount);
}`
            },
            {
              name: 'paymentService.ts',
              code: `import { hitungPajak } from './taxHelper';

export function prosesBayar(amount: number) {
  const pajak = hitungPajak(amount);
  return { amount, pajak, grandTotal: amount + pajak };
}`
            },
            {
              name: 'taxHelper.ts',
              code: `export function hitungPajak(amount: number): number {
  return Math.round(amount * 0.1);
}`
            }
          ],
          activeFileIndex: 1,
          options: ['110000', '100000', '90000', '10000'],
          correctOptionIndex: 0,
          explanation: 'Amount 100000 + pajak 10000 = `grandTotal` 110000.'
        },
        {
          id: 'ts-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Nilai `grandTotal` malah menjadi lebih kecil dari `amount`! Buka tab yang tepat dan klik baris yang bermasalah.',
          hint: 'Periksa `paymentService.ts` saat menghitung `grandTotal`.',
          files: [
            {
              name: 'router.ts',
              code: `import { prosesBayar } from './paymentService';

export function postCheckout(amount: number) {
  return prosesBayar(amount);
}`
            },
            {
              name: 'paymentService.ts',
              code: `import { hitungPajak } from './taxHelper';

export function prosesBayar(amount: number) {
  const pajak = hitungPajak(amount);
  return { amount, pajak, grandTotal: amount - pajak };
}`
            },
            {
              name: 'taxHelper.ts',
              code: `export function hitungPajak(amount: number): number {
  return Math.round(amount * 0.1);
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 5,
          explanation: 'Di `paymentService.ts` baris 5 tertulis `amount - pajak`, padahal pajak harus ditambahkan (`amount + pajak`).'
        }
      ]
    }
  },

  html: {
    languageId: 'html',
    languageLabel: 'HTML',
    unit1Title: 'Struktur Semantik & Tag HTML',
    unit2Title: 'Audit Form, Aksesibilitas & Markup HTML',
    unit3Title: 'Komposisi Template Halaman Web',
    unit1: UNIT1_BY_LANGUAGE.html,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat HTML',
      subtitle: 'Uji pemahaman perilaku form & temukan bug tag HTML',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Audit Form Checkout & Submit HTML',
        subtitle: 'Tebak perilaku browser & temukan atribut form yang keliru',
        xpReward: 35,
        questions: [
          {
            id: 'html-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Apa yang terjadi jika user mengklik tombol `"Kirim"` saat kolom email masih kosong?',
            hint: 'Perhatikan atribut pada `<input>` di baris 3.',
            files: [
              {
                name: 'checkout_form.html',
                code: `<form action="/checkout" method="POST">
  <label for="email">Email Pembeli</label>
  <input id="email" name="email" type="email" required />
  <button type="submit">Kirim</button>
</form>`
              }
            ],
            focusLine: 3,
            options: [
              'Browser menahan submit & menampilkan pesan wajib isi',
              'Form langsung terkirim ke /checkout dengan email kosong',
              'Halaman me-reload tanpa validasi',
              'Tombol berubah menjadi disabled permanen'
            ],
            correctOptionIndex: 0,
            explanation: 'Atribut `required` + `type="email"` membuat browser melakukan validasi bawaan sebelum form dikirim.'
          },
          {
            id: 'html-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Saat teks label `"Nama Lengkap"` diklik, kursor tidak fokus ke kolom inputnya! Klik baris penyebab bugnya.',
            hint: 'Atribut `for` pada `<label>` harus sama persis dengan `id` pada `<input>`.',
            files: [
              {
                name: 'profil_form.html',
                code: `<form>
  <label for="nama_user">Nama Lengkap</label>
  <input id="fullName" name="nama" type="text" />
  <button type="submit">Simpan</button>
</form>`
              }
            ],
            bugFileIndex: 0,
            bugLine: 2,
            explanation: '`for="nama_user"` tidak cocok dengan `id="fullName"`. Keduanya harus sama agar label terhubung dengan input.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Aksesibilitas Tombol & Link HTML',
        subtitle: 'Pahami atribut `type` tombol dan cari atribut link yang salah',
        xpReward: 40,
        questions: [
          {
            id: 'html-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Mengapa tombol `"Reset Filter"` di dalam `<form>` ini malah ikut men-submit form saat diklik?',
            hint: 'Perilaku default `<button>` tanpa atribut `type` di dalam `<form>`.',
            files: [
              {
                name: 'filter.html',
                code: `<form action="/cari">
  <input type="text" name="q" />
  <button>Reset Filter</button>
  <button type="submit">Cari</button>
</form>`
              }
            ],
            focusLine: 3,
            options: [
              'Default type `<button>` di dalam `<form>` adalah `submit`',
              'Karena input memakai `name="q"`',
              'Karena `<form>` tidak punya `method`',
              'Karena tombol ada dua di dalam satu form'
            ],
            correctOptionIndex: 0,
            explanation: 'Di HTML, `<button>` tanpa `type="button"` di dalam `<form>` otomatis bertindak sebagai `type="submit"`.'
          },
          {
            id: 'html-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Link dokumentasi ini tidak mengarah ke mana-mana dan memicu bug navigasi. Klik baris yang salah atribut!',
            hint: 'Tag `<a>` menggunakan `href`, bukan `src`.',
            files: [
              {
                name: 'navbar.html',
                code: `<nav>
  <a href="/beranda">Beranda</a>
  <a src="/panduan">Panduan</a>
  <a href="/kontak">Kontak</a>
</nav>`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Anchor tag `<a>` wajib memakai `href="/panduan"`, bukan `src="/panduan"`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Struktur Halaman Web: layout.html → navbar.html → hero.html',
      subtitle: 'Lacak susunan komponen HTML & temukan bug tag penutup lintas file',
      xpReward: 50,
      questions: [
        {
          id: 'html-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Dari struktur halaman 3 file ini, urutan render dari wadah terluar ke bagian isi utama adalah?',
          hint: 'Cek `layout.html` sebagai kerangka luar.',
          files: [
            {
              name: 'layout.html',
              code: `<!DOCTYPE html>
<html lang="id">
  <body>
    <!-- Slot 1: navbar.html -->
    <!-- Slot 2: hero.html -->
  </body>
</html>`
            },
            {
              name: 'navbar.html',
              code: `<header>
  <nav><a href="/">ExCode</a></nav>
</header>`
            },
            {
              name: 'hero.html',
              code: `<main>
  <h1>Belajar Kode Seru</h1>
</main>`
            }
          ],
          activeFileIndex: 0,
          options: [
            'layout.html → navbar.html → hero.html',
            'hero.html → layout.html → navbar.html',
            'navbar.html → hero.html → layout.html',
            'hero.html → navbar.html → layout.html'
          ],
          correctOptionIndex: 0,
          explanation: '`layout.html` membungkus seluruh halaman, lalu merender `navbar.html` di atas dan `hero.html` di bawahnya.'
        },
        {
          id: 'html-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Elemen semantik utama yang menampung judul `<h1>Belajar Kode Seru</h1>` berada di file dan tag apa?',
          hint: 'Buka tab `hero.html`.',
          files: [
            {
              name: 'layout.html',
              code: `<!DOCTYPE html>
<html lang="id">
  <body>
    <!-- Slot 1: navbar.html -->
    <!-- Slot 2: hero.html -->
  </body>
</html>`
            },
            {
              name: 'navbar.html',
              code: `<header>
  <nav><a href="/">ExCode</a></nav>
</header>`
            },
            {
              name: 'hero.html',
              code: `<main>
  <h1>Belajar Kode Seru</h1>
</main>`
            }
          ],
          activeFileIndex: 2,
          options: ['<main> di hero.html', '<header> di navbar.html', '<nav> di navbar.html', '<html> di layout.html'],
          correctOptionIndex: 0,
          explanation: 'Konten utama halaman berada di dalam tag `<main>` pada `hero.html`.'
        },
        {
          id: 'html-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Tampilan header rusak karena ada tag penutup yang tidak cocok! Buka file yang bermasalah dan klik barisnya.',
          hint: 'Periksa `navbar.html`.',
          files: [
            {
              name: 'layout.html',
              code: `<!DOCTYPE html>
<html lang="id">
  <body>
    <!-- Slot 1: navbar.html -->
    <!-- Slot 2: hero.html -->
  </body>
</html>`
            },
            {
              name: 'navbar.html',
              code: `<header>
  <nav><a href="/">ExCode</a></div>
</header>`
            },
            {
              name: 'hero.html',
              code: `<main>
  <h1>Belajar Kode Seru</h1>
</main>`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 2,
          explanation: 'Di `navbar.html` baris 2 tag `<nav>` ditutup dengan `</div>`, seharusnya `</nav>`.'
        }
      ]
    }
  },

  css: {
    languageId: 'css',
    languageLabel: 'CSS',
    unit1Title: 'Dasar Styling, Box Model & Flexbox CSS',
    unit2Title: 'Specificity, Cascade & Responsive CSS',
    unit3Title: 'Arsitektur Stylesheet Modular',
    unit1: UNIT1_BY_LANGUAGE.css,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat CSS',
      subtitle: 'Uji pemahaman specificity CSS & temukan bug properti layout',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Prioritas Specificity & Cascade CSS',
        subtitle: 'Tebak warna akhir elemen & temukan bug unit properti',
        xpReward: 35,
        questions: [
          {
            id: 'css-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Untuk `<button id="btn-utama" class="btn-aksi">`, warna teks mana yang akhirnya dipakai browser?',
            hint: 'Selector `#id` memiliki specificity lebih tinggi dari `.class`.',
            files: [
              {
                name: 'specificity.css',
                code: `.btn-aksi {
  color: #3b82f6;
}
#btn-utama {
  color: #58cc02;
}
.btn-aksi {
  color: #ef4444;
}`
              }
            ],
            focusLine: 5,
            options: ['#58cc02 (hijau dari #btn-utama)', '#ef4444 (merah dari .btn-aksi terakhir)', '#3b82f6 (biru dari .btn-aksi pertama)', 'Hitam default browser'],
            correctOptionIndex: 0,
            explanation: 'Meskipun `.btn-aksi` merah ditulis paling bawah, `#btn-utama` (ID selector) memiliki bobot specificity jauh lebih tinggi.'
          },
          {
            id: 'css-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Padding pada kartu tidak berefek sama sekali di browser! Klik baris yang mengandung kesalahan sintaks CSS.',
            hint: 'Nilai selain 0 di CSS wajib menyertakan satuan seperti `px` atau `rem`.',
            files: [
              {
                name: 'card.css',
                code: `.card {
  background: #ffffff;
  padding: 24;
  border-radius: 16px;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: '`padding: 24;` tanpa satuan `px` atau `rem` diabaikan oleh browser. Seharusnya `padding: 24px;`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Responsive Breakpoint & Flex Layout',
        subtitle: 'Lacak perilaku `@media` query & cari bug property `display`',
        xpReward: 40,
        questions: [
          {
            id: 'css-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Jika lebar layar HP adalah `390px`, berapa jumlah kolom `.grid-menu`?',
            hint: 'Cek kondisi `@media (min-width: 768px)`.',
            files: [
              {
                name: 'responsive.css',
                code: `.grid-menu {
  display: grid;
  grid-template-columns: 1fr;
}
@media (min-width: 768px) {
  .grid-menu {
    grid-template-columns: repeat(3, 1fr);
  }
}`
              }
            ],
            focusLine: 5,
            options: ['1 kolom', '3 kolom', '2 kolom', 'Tidak tampil'],
            correctOptionIndex: 0,
            explanation: 'Lebar 390px tidak memenuhi `min-width: 768px`, sehingga aturan dasar `1fr` (1 kolom) yang berlaku.'
          },
          {
            id: 'css-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Properti `justify-content: space-between` dan `gap` di `.row` tidak bekerja karena ada properti yang salah. Klik baris bugnya!',
            hint: '`justify-content` hanya aktif jika `display` bernilai `flex` atau `grid`.',
            files: [
              {
                name: 'row.css',
                code: `.row {
  display: block;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 2,
            explanation: 'Dengan `display: block;`, properti Flexbox tidak aktif. Ubah baris 2 menjadi `display: flex;`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Arsitektur Stylesheet: tokens.css → layout.css → buttons.css',
      subtitle: 'Lacak pewarisan CSS Custom Properties & temukan bug nama variabel',
      xpReward: 50,
      questions: [
        {
          id: 'css-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Agar `buttons.css` bisa memakai `var(--brand-green)`, urutan pemuatan stylesheet yang benar adalah?',
          hint: 'Variabel `:root` didefinisikan di `tokens.css`.',
          files: [
            {
              name: 'tokens.css',
              code: `:root {
  --brand-green: #58cc02;
  --radius-lg: 16px;
}`
            },
            {
              name: 'layout.css',
              code: `.container {
  max-width: 960px;
  margin: 0 auto;
}`
            },
            {
              name: 'buttons.css',
              code: `.btn-primary {
  background: var(--brand-green);
  border-radius: var(--radius-lg);
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'tokens.css → layout.css → buttons.css',
            'buttons.css → layout.css → tokens.css',
            'layout.css → buttons.css → tokens.css',
            'Tidak perlu urutan karena tokens otomatis global sebelum dimuat'
          ],
          correctOptionIndex: 0,
          explanation: '`tokens.css` memuat `:root` token terlebih dahulu sebelum `layout.css` dan `buttons.css` memakainya.'
        },
        {
          id: 'css-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Berapa nilai `border-radius` akhir yang diterapkan ke `.btn-primary`?',
          hint: 'Cocokkan `--radius-lg` di `tokens.css`.',
          files: [
            {
              name: 'tokens.css',
              code: `:root {
  --brand-green: #58cc02;
  --radius-lg: 16px;
}`
            },
            {
              name: 'layout.css',
              code: `.container {
  max-width: 960px;
  margin: 0 auto;
}`
            },
            {
              name: 'buttons.css',
              code: `.btn-primary {
  background: var(--brand-green);
  border-radius: var(--radius-lg);
}`
            }
          ],
          activeFileIndex: 2,
          options: ['16px', '960px', '0px', '#58cc02'],
          correctOptionIndex: 0,
          explanation: '`var(--radius-lg)` merujuk ke `--radius-lg: 16px` di `tokens.css`.'
        },
        {
          id: 'css-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Tombol `.btn-primary` tampil transparan tanpa warna latar karena typo nama variabel CSS! Buka tab yang tepat dan klik barisnya.',
          hint: 'Bandingkan nama variabel di `buttons.css` dengan `:root` di `tokens.css`.',
          files: [
            {
              name: 'tokens.css',
              code: `:root {
  --brand-green: #58cc02;
  --radius-lg: 16px;
}`
            },
            {
              name: 'layout.css',
              code: `.container {
  max-width: 960px;
  margin: 0 auto;
}`
            },
            {
              name: 'buttons.css',
              code: `.btn-primary {
  background: var(--green-brand);
  border-radius: var(--radius-lg);
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 2,
          bugLine: 2,
          explanation: 'Di `buttons.css` baris 2 tertulis `--green-brand`, padahal token di `tokens.css` bernama `--brand-green`.'
        }
      ]
    }
  },

  go: {
    languageId: 'go',
    languageLabel: 'Go',
    unit1Title: 'Dasar Sintaks Go & Short Declaration :=',
    unit2Title: 'Handler Tarif & Slice Safety Go',
    unit3Title: 'Arsitektur Paket Backend Go',
    unit1: UNIT1_BY_LANGUAGE.go,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Go',
      subtitle: 'Uji tebak alur tarif Go & cari bug batas slice',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Kalkulasi Tarif Pengiriman Berat Go',
        subtitle: 'Prediksi return `hitungOngkir` & temukan bug batas berat',
        xpReward: 35,
        questions: [
          {
            id: 'go-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai `int` yang dikembalikan saat memanggil `hitungOngkir(6, true)`?',
            hint: 'Cek tambahan biaya berat `> 5` kg dan opsi `express`.',
            files: [
              {
                name: 'tarif.go',
                code: `func hitungOngkir(beratKg int, express bool) int {
  biaya := 12000
  if beratKg > 5 {
    biaya += 8000
  }
  if express {
    biaya += 10000
  }
  return biaya
}`
              }
            ],
            focusLine: 9,
            options: ['30000', '20000', '22000', '12000'],
            correctOptionIndex: 0,
            explanation: 'Biaya dasar 12000 + 8000 (berat 6 > 5) + 10000 (express) = 30000.'
          },
          {
            id: 'go-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Paket tepat `10` kg seharusnya mendapat tarif grosir (`true`), tapi fungsi mengembalikan `false`. Klik baris bugnya!',
            hint: 'Periksa operator perbandingan pada baris `if`.',
            files: [
              {
                name: 'grosir.go',
                code: `func isTarifGrosir(beratKg int) bool {
  batas := 10
  if beratKg > batas {
    return true
  }
  return false
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Operator `>` mengecualikan angka tepat 10. Ubah menjadi `beratKg >= batas`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter Worker Aktif & Panic Slice Go',
        subtitle: 'Lacak `continue` di `range` & cari bug `index out of range`',
        xpReward: 40,
        questions: [
          {
            id: 'go-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Jika ada 3 worker dan 1 di antaranya `Aktif: false`, berapa nilai return `hitungWorkerAktif`?',
            hint: 'Worker tidak aktif dilewati oleh `continue`.',
            files: [
              {
                name: 'worker.go',
                code: `type Worker struct { Nama string; Aktif bool }
func hitungWorkerAktif(list []Worker) int {
  jumlah := 0
  for _, w := range list {
    if !w.Aktif {
      continue
    }
    jumlah++
  }
  return jumlah
}`
              }
            ],
            focusLine: 5,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Hanya 2 worker dengan `Aktif == true` yang mengeksekusi `jumlah++`.'
          },
          {
            id: 'go-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi ini selalu `panic: runtime error: index out of range`! Klik baris penyebab panic.',
            hint: 'Periksa kondisi akhir loop `for i := 0; ...`.',
            files: [
              {
                name: 'akumulasi.go',
                code: `func jumlahkanSlice(nums []int) int {
  total := 0
  for i := 0; i <= len(nums); i++ {
    total += nums[i]
  }
  return total
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Kondisi `i <= len(nums)` menyebabkan Go mengakses `nums[len(nums)]` yang memicu panic. Seharusnya `i < len(nums)`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Struktur Service Go: main.go → shippingHandler.go → rateCalc.go',
      subtitle: 'Telusuri alur backend Go lintas 3 file & temukan bug total biaya',
      xpReward: 50,
      questions: [
        {
          id: 'go-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan alur eksekusi dari `main.go` hingga perhitungan tarif dasar?',
          hint: 'Ikuti pemanggilan fungsi dari `main()`.',
          files: [
            {
              name: 'main.go',
              code: `package main

func main() {
  res := handleShipping(4, 2000)
  println(res.Total)
}`
            },
            {
              name: 'shippingHandler.go',
              code: `package main

func handleShipping(berat, diskon int) ShippingRes {
  dasar := hitungTarifDasar(berat)
  return ShippingRes{Dasar: dasar, Diskon: diskon, Total: dasar - diskon}
}`
            },
            {
              name: 'rateCalc.go',
              code: `package main

func hitungTarifDasar(berat int) int {
  return berat * 5000
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'main.go → shippingHandler.go → rateCalc.go',
            'rateCalc.go → main.go → shippingHandler.go',
            'shippingHandler.go → main.go → rateCalc.go',
            'rateCalc.go → shippingHandler.go → main.go'
          ],
          correctOptionIndex: 0,
          explanation: '`main.go` memanggil `handleShipping` di `shippingHandler.go`, lalu memanggil `hitungTarifDasar` di `rateCalc.go`.'
        },
        {
          id: 'go-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Dari `handleShipping(4, 2000)`, berapa nilai `res.Total` yang dicetak?',
          hint: 'Hitung `4 * 5000` di `rateCalc.go`, lalu kurangi `diskon`.',
          files: [
            {
              name: 'main.go',
              code: `package main

func main() {
  res := handleShipping(4, 2000)
  println(res.Total)
}`
            },
            {
              name: 'shippingHandler.go',
              code: `package main

func handleShipping(berat, diskon int) ShippingRes {
  dasar := hitungTarifDasar(berat)
  return ShippingRes{Dasar: dasar, Diskon: diskon, Total: dasar - diskon}
}`
            },
            {
              name: 'rateCalc.go',
              code: `package main

func hitungTarifDasar(berat int) int {
  return berat * 5000
}`
            }
          ],
          activeFileIndex: 1,
          options: ['18000', '20000', '22000', '2000'],
          correctOptionIndex: 0,
          explanation: 'Tarif dasar = 4 * 5000 = 20000. Setelah dikurangi diskon 2000, `Total` = 18000.'
        },
        {
          id: 'go-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Tarif dasar di `rateCalc.go` malah menjumlahkan berat dengan 5000, bukan mengalikan! Buka tab tersebut dan klik baris bugnya.',
          hint: 'Periksa `rateCalc.go`.',
          files: [
            {
              name: 'main.go',
              code: `package main

func main() {
  res := handleShipping(4, 2000)
  println(res.Total)
}`
            },
            {
              name: 'shippingHandler.go',
              code: `package main

func handleShipping(berat, diskon int) ShippingRes {
  dasar := hitungTarifDasar(berat)
  return ShippingRes{Dasar: dasar, Diskon: diskon, Total: dasar - diskon}
}`
            },
            {
              name: 'rateCalc.go',
              code: `package main

func hitungTarifDasar(berat int) int {
  return berat + 5000
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 2,
          bugLine: 4,
          explanation: 'Di `rateCalc.go` baris 4 tertulis `berat + 5000`, seharusnya `berat * 5000`.'
        }
      ]
    }
  },

  java: {
    languageId: 'java',
    languageLabel: 'Java',
    unit1Title: 'Dasar Tipe Kuat & OOP Java',
    unit2Title: 'Logika Tiket, String .equals() & List Java',
    unit3Title: 'Arsitektur Class Controller & Service Java',
    unit1: UNIT1_BY_LANGUAGE.java,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Java',
      subtitle: 'Uji tebak tarif parkir & bug perbandingan String Java',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Tarif Parkir & Perbandingan String Java',
        subtitle: 'Prediksi biaya parkir & deteksi bug `==` pada `String`',
        xpReward: 35,
        questions: [
          {
            id: 'java-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa biaya parkir yang dikembalikan `hitungParkir(3, "VIP")`?',
            hint: '3 jam dikali 4000, lalu cek diskon `"VIP"`.',
            files: [
              {
                name: 'ParkirService.java',
                code: `static int hitungParkir(int jam, String tipe) {
  int biaya = jam * 4000;
  if (tipe.equals("VIP")) {
    biaya -= 3000;
  }
  return biaya;
}`
              }
            ],
            focusLine: 3,
            options: ['9000', '12000', '15000', '4000'],
            correctOptionIndex: 0,
            explanation: '3 * 4000 = 12000, lalu dikurangi diskon VIP 3000 menjadi 9000.'
          },
          {
            id: 'java-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Membandingkan isi dua `String` objek di Java memakai `==` sering gagal meski teksnya sama! Klik baris yang tidak aman.',
            hint: 'Gunakan `.equals(...)` untuk membandingkan isi `String` di Java.',
            files: [
              {
                name: 'AuthCheck.java',
                code: `static boolean isAdminRole(String role) {
  String expected = new String("ADMIN");
  if (role == expected) {
    return true;
  }
  return false;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Operator `==` membandingkan referensi memori objek, bukan isi teks. Seharusnya `if (expected.equals(role))`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter List Nilai & IndexOutOfBounds Java',
        subtitle: 'Lacak loop `List` dan cari bug batas `.size()`',
        xpReward: 40,
        questions: [
          {
            id: 'java-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Untuk list nilai `[60, 80, 90]`, berapa jumlah siswa yang masuk `lulus` (`>= 75`)?',
            hint: 'Hitung elemen yang tidak dilewati `continue`.',
            files: [
              {
                name: 'Seleksi.java',
                code: `static int hitungLulus(int[] nilai) {
  int jumlah = 0;
  for (int n : nilai) {
    if (n < 75) continue;
    jumlah++;
  }
  return jumlah;
}`
              }
            ],
            focusLine: 4,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Nilai 60 dilewati, sedangkan 80 dan 90 lolos sehingga `jumlah` bernilai 2.'
          },
          {
            id: 'java-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Method ini selalu melempar `IndexOutOfBoundsException` saat iterasi selesai. Klik baris penyebabnya!',
            hint: 'Periksa batas `<` vs `<=` pada `list.size()`.',
            files: [
              {
                name: 'NilaiHelper.java',
                code: `static int totalNilai(java.util.List<Integer> list) {
  int total = 0;
  for (int i = 0; i <= list.size(); i++) {
    total += list.get(i);
  }
  return total;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Kondisi `i <= list.size()` melampaui indeks terakhir `list.size() - 1`. Seharusnya `i < list.size()`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Arsitektur OOP Java: MainApp → TicketController → FareService',
      subtitle: 'Lacak pemanggilan antar class Java & temukan bug perhitungan tarif',
      xpReward: 50,
      questions: [
        {
          id: 'java-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan eksekusi antar class Java ketika `MainApp` memesan tiket?',
          hint: 'Ikuti alur dari `MainApp.java`.',
          files: [
            {
              name: 'MainApp.java',
              code: `public class MainApp {
  public static void main(String[] args) {
    int total = TicketController.order(2, true);
    System.out.println(total);
  }
}`
            },
            {
              name: 'TicketController.java',
              code: `public class TicketController {
  public static int order(int qty, boolean promo) {
    int harga = FareService.baseFare(promo);
    return qty * harga;
  }
}`
            },
            {
              name: 'FareService.java',
              code: `public class FareService {
  public static int baseFare(boolean promo) {
    return promo ? 35000 : 45000;
  }
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'MainApp.java → TicketController.java → FareService.java',
            'FareService.java → MainApp.java → TicketController.java',
            'TicketController.java → MainApp.java → FareService.java',
            'FareService.java → TicketController.java → MainApp.java'
          ],
          correctOptionIndex: 0,
          explanation: '`MainApp` memanggil `TicketController.order`, yang kemudian mengambil tarif dari `FareService.baseFare`.'
        },
        {
          id: 'java-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Dengan `TicketController.order(2, true)`, angka berapa yang dicetak oleh `MainApp`?',
          hint: 'Jika `promo == true`, `baseFare` mengembalikan `35000`.',
          files: [
            {
              name: 'MainApp.java',
              code: `public class MainApp {
  public static void main(String[] args) {
    int total = TicketController.order(2, true);
    System.out.println(total);
  }
}`
            },
            {
              name: 'TicketController.java',
              code: `public class TicketController {
  public static int order(int qty, boolean promo) {
    int harga = FareService.baseFare(promo);
    return qty * harga;
  }
}`
            },
            {
              name: 'FareService.java',
              code: `public class FareService {
  public static int baseFare(boolean promo) {
    return promo ? 35000 : 45000;
  }
}`
            }
          ],
          activeFileIndex: 1,
          options: ['70000', '90000', '35000', '45000'],
          correctOptionIndex: 0,
          explanation: 'Promo aktif memberi tarif 35000 * 2 tiket = 70000.'
        },
        {
          id: 'java-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Pembelian 2 tiket harganya cuma dihitung 1 tiket saja! Buka file yang tepat dan klik baris bugnya.',
          hint: 'Cek `TicketController.java` baris return.',
          files: [
            {
              name: 'MainApp.java',
              code: `public class MainApp {
  public static void main(String[] args) {
    int total = TicketController.order(2, true);
    System.out.println(total);
  }
}`
            },
            {
              name: 'TicketController.java',
              code: `public class TicketController {
  public static int order(int qty, boolean promo) {
    int harga = FareService.baseFare(promo);
    return harga;
  }
}`
            },
            {
              name: 'FareService.java',
              code: `public class FareService {
  public static int baseFare(boolean promo) {
    return promo ? 35000 : 45000;
  }
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 4,
          explanation: 'Di `TicketController.java` baris 4 tertulis `return harga;`, lupa mengalikan dengan `qty` (`qty * harga`).'
        }
      ]
    }
  },

  cpp: {
    languageId: 'cpp',
    languageLabel: 'C / C++',
    unit1Title: 'Dasar Tipe Numerik, Logika & Vector C++',
    unit2Title: 'Pembagian Integer, Combo Skor & Batas Vector',
    unit3Title: 'Arsitektur Modular Header & Source C++',
    unit1: UNIT1_BY_LANGUAGE.cpp,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat C / C++',
      subtitle: 'Uji tebak alur skor combo & cari bug integer division C++',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Skor Combo Game & Integer Division C++',
        subtitle: 'Tebak nilai skor & temukan jebakan pembagian `int / int`',
        xpReward: 35,
        questions: [
          {
            id: 'cpp-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai akhir yang dikembalikan `hitungSkorCombo(100, 3)`?',
            hint: 'Jika `combo >= 3`, skor dikali 2 lalu ditambah 50.',
            files: [
              {
                name: 'combo.cpp',
                code: `int hitungSkorCombo(int base, int combo) {
  int skor = base;
  if (combo >= 3) {
    skor = skor * 2;
  }
  return skor + 50;
}`
              }
            ],
            focusLine: 4,
            options: ['250', '200', '150', '100'],
            correctOptionIndex: 0,
            explanation: 'Skor 100 dikali 2 karena combo >= 3 menjadi 200, lalu ditambah 50 = 250.'
          },
          {
            id: 'cpp-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Fungsi `rasioMenang(3, 4)` seharusnya menghasilkan `0.75`, tetapi malah selalu menghasilkan `0`! Klik baris bugnya.',
            hint: 'Pembagian dua variabel `int` di C/C++ membuang angka di belakang koma.',
            files: [
              {
                name: 'rasio.cpp',
                code: `double rasioMenang(int menang, int main) {
  double hasil = menang / main;
  return hasil;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 2,
            explanation: '`menang / main` bertipe `int / int` sehingga `3 / 4` bernilai `0` sebelum masuk ke `double`. Harus di-cast: `(double)menang / main`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter Vector & Out-Of-Bounds C++',
        subtitle: 'Lacak loop vector dan temukan bug batas indeks',
        xpReward: 40,
        questions: [
          {
            id: 'cpp-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Jika `data = {10, -5, 20, 0}`, berapa nilai yang dikembalikan `hitungPositif`?',
            hint: 'Angka `<= 0` dilewati oleh `continue`.',
            files: [
              {
                name: 'filter_vec.cpp',
                code: `int hitungPositif(const std::vector<int>& data) {
  int sum = 0;
  for (int v : data) {
    if (v <= 0) continue;
    sum += v;
  }
  return sum;
}`
              }
            ],
            focusLine: 4,
            options: ['30', '25', '20', '10'],
            correctOptionIndex: 0,
            explanation: 'Hanya 10 dan 20 yang > 0, sehingga `sum` = 30.'
          },
          {
            id: 'cpp-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Loop ini membaca memori di luar ukuran `data` (undefined behavior)! Klik baris bugnya.',
            hint: 'Lihat kondisi berhenti pada loop `for`.',
            files: [
              {
                name: 'max_vec.cpp',
                code: `int cariMaks(const std::vector<int>& data) {
  int maks = data[0];
  for (size_t i = 0; i <= data.size(); i++) {
    if (data[i] > maks) maks = data[i];
  }
  return maks;
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: '`i <= data.size()` mengakses indeks `data.size()` yang di luar batas vector. Seharusnya `i < data.size()`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Modular C++: main.cpp → game_logic.hpp → score_calc.cpp',
      subtitle: 'Telusuri pemanggilan lintas header & source C++ serta cari bug multiplier',
      xpReward: 50,
      questions: [
        {
          id: 'cpp-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana alur pemanggilan fungsi saat `main.cpp` menjalankan ronde game?',
          hint: 'Periksa `#include` di `main.cpp`.',
          files: [
            {
              name: 'main.cpp',
              code: `#include "game_logic.hpp"

int main() {
  int finalScore = evaluateRound(400, true);
  return 0;
}`
            },
            {
              name: 'game_logic.hpp',
              code: `#pragma once
int applyBonus(int raw, bool streak);

inline int evaluateRound(int raw, bool streak) {
  return applyBonus(raw, streak);
}`
            },
            {
              name: 'score_calc.cpp',
              code: `int applyBonus(int raw, bool streak) {
  return streak ? raw + 100 : raw;
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'main.cpp → game_logic.hpp → score_calc.cpp',
            'score_calc.cpp → main.cpp → game_logic.hpp',
            'game_logic.hpp → main.cpp → score_calc.cpp',
            'score_calc.cpp → game_logic.hpp → main.cpp'
          ],
          correctOptionIndex: 0,
          explanation: '`main.cpp` memanggil `evaluateRound` dari `game_logic.hpp`, yang memanggil `applyBonus` di `score_calc.cpp`.'
        },
        {
          id: 'cpp-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Untuk `evaluateRound(400, true)`, berapa nilai `finalScore`?',
          hint: 'Cek `applyBonus(400, true)` di `score_calc.cpp`.',
          files: [
            {
              name: 'main.cpp',
              code: `#include "game_logic.hpp"

int main() {
  int finalScore = evaluateRound(400, true);
  return 0;
}`
            },
            {
              name: 'game_logic.hpp',
              code: `#pragma once
int applyBonus(int raw, bool streak);

inline int evaluateRound(int raw, bool streak) {
  return applyBonus(raw, streak);
}`
            },
            {
              name: 'score_calc.cpp',
              code: `int applyBonus(int raw, bool streak) {
  return streak ? raw + 100 : raw;
}`
            }
          ],
          activeFileIndex: 2,
          options: ['500', '400', '100', '300'],
          correctOptionIndex: 0,
          explanation: 'Karena `streak` adalah `true`, `applyBonus` mengembalikan `400 + 100 = 500`.'
        },
        {
          id: 'cpp-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Saat `streak == true`, skor malah BERKURANG 100 bukannya bertambah! Buka file yang bermasalah dan klik barisnya.',
          hint: 'Cek `score_calc.cpp`.',
          files: [
            {
              name: 'main.cpp',
              code: `#include "game_logic.hpp"

int main() {
  int finalScore = evaluateRound(400, true);
  return 0;
}`
            },
            {
              name: 'game_logic.hpp',
              code: `#pragma once
int applyBonus(int raw, bool streak);

inline int evaluateRound(int raw, bool streak) {
  return applyBonus(raw, streak);
}`
            },
            {
              name: 'score_calc.cpp',
              code: `int applyBonus(int raw, bool streak) {
  return streak ? raw - 100 : raw;
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 2,
          bugLine: 2,
          explanation: 'Di `score_calc.cpp` baris 2 tertulis `raw - 100`, seharusnya `raw + 100`.'
        }
      ]
    }
  },

  blade: {
    languageId: 'blade',
    languageLabel: 'Laravel Blade',
    unit1Title: 'Direktif & Echo Template Laravel Blade',
    unit2Title: 'Render Kondisi, Forelse & Keamanan XSS Blade',
    unit3Title: 'Hierarki Layout & Komponen Blade',
    unit1: UNIT1_BY_LANGUAGE.blade,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Laravel Blade',
      subtitle: 'Uji pemahaman direktif Blade & cari bug syntax template',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Render Badge Status Order Blade',
        subtitle: 'Tebak output HTML dari `@if/@elseif` & temukan bug penutup direktif',
        xpReward: 35,
        questions: [
          {
            id: 'blade-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Jika `$status === "paid"`, teks apa yang dirender ke HTML?',
            hint: 'Cek cabang `@if` pertama sampai `@endif`.',
            files: [
              {
                name: 'order_badge.blade.php',
                code: `@if($status === 'paid')
  <span class="badge">Lunas</span>
@elseif($status === 'pending')
  <span class="badge">Menunggu Bayar</span>
@else
  <span class="badge">Dibatalkan</span>
@endif`
              }
            ],
            focusLine: 1,
            options: ['Lunas', 'Menunggu Bayar', 'Dibatalkan', 'Lunas & Menunggu Bayar'],
            correctOptionIndex: 0,
            explanation: 'Cabang `@if($status === \'paid\')` terpenuhi sehingga hanya `<span>Lunas</span>` yang dirender.'
          },
          {
            id: 'blade-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Template ini memicu error `syntax error, unexpected end of file` di Laravel Blade! Klik baris yang salah direktif penutupnya.',
            hint: 'Setiap `@if` wajib ditutup dengan `@endif`, bukan `@endforeach`.',
            files: [
              {
                name: 'alert.blade.php',
                code: `@if($showAlert)
  <div class="alert">
    {{ $pesan }}
  </div>
@endforeach`
              }
            ],
            bugFileIndex: 0,
            bugLine: 5,
            explanation: 'Direktif `@if` ditutup dengan `@endforeach` yang salah; seharusnya `@endif`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Loop @forelse & Proteksi XSS Blade',
        subtitle: 'Pahami `@empty` vs `@foreach` dan cari risiko `{!! !!}`',
        xpReward: 40,
        questions: [
          {
            id: 'blade-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Jika `$orders` adalah array kosong `[]`, elemen mana yang tampil di browser?',
            hint: '`@forelse` otomatis menjalankan bagian `@empty` saat data kosong.',
            files: [
              {
                name: 'orders.blade.php',
                code: `<ul>
@forelse($orders as $order)
  <li>#{{ $order->id }}</li>
@empty
  <li>Belum ada pesanan.</li>
@endforelse
</ul>`
              }
            ],
            focusLine: 4,
            options: [
              '<li>Belum ada pesanan.</li>',
              'Daftar <ul> kosong tanpa <li>',
              'Error Undefined variable $order',
              '<li>#</li>'
            ],
            correctOptionIndex: 0,
            explanation: 'Saat `$orders` kosong, blok `@empty` otomatis dirender di dalam `<ul>`.'
          },
          {
            id: 'blade-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Komentar dari input user di baris ini tidak di-escape sehingga rentan serangan XSS! Klik baris yang berbahaya.',
            hint: 'Tanda `{!! ... !!}` menonaktifkan HTML escaping Blade.',
            files: [
              {
                name: 'komentar.blade.php',
                code: `<div class="comment">
  <strong>{{ $user->name }}</strong>
  <p>{!! $komentarUser !!}</p>
</div>`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: '`{!! $komentarUser !!}` merender HTML mentah dari user (raw). Gunakan `{{ $komentarUser }}` agar aman dari XSS.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Hierarki View: app.blade.php → index.blade.php → badge.blade.php',
      subtitle: 'Bedah pewarisan `@extends` / `@section` & cari bug nama `@section`',
      xpReward: 50,
      questions: [
        {
          id: 'blade-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana alur rendering Laravel Blade dari view halaman ke layout induk dan komponen?',
          hint: '`index.blade.php` mewarisi `layouts.app` dan memanggil komponen `badge`.',
          files: [
            {
              name: 'layouts/app.blade.php',
              code: `<html>
  <body>
    <main>@yield('content')</main>
  </body>
</html>`
            },
            {
              name: 'orders/index.blade.php',
              code: `@extends('layouts.app')
@section('content')
  <h1>Daftar Order</h1>
  <x-badge :status="$order->status" />
@endsection`
            },
            {
              name: 'components/badge.blade.php',
              code: `@props(['status'])
<span class="pill">{{ $status }}</span>`
            }
          ],
          activeFileIndex: 1,
          options: [
            'orders/index.blade.php → mengisi @yield di layouts/app.blade.php + merender components/badge.blade.php',
            'components/badge.blade.php → memanggil layouts/app.blade.php',
            'layouts/app.blade.php langsung mengeksekusi database tanpa index',
            'Tidak ada hubungan antara @extends dan @yield'
          ],
          correctOptionIndex: 0,
          explanation: 'View `orders/index.blade.php` mengisi slot `@yield(\'content\')` milik `layouts/app.blade.php` dan menyertakan komponen `<x-badge>`.'
        },
        {
          id: 'blade-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `$order->status = "Selesai"`, apa isi tag `<span>` hasil render `<x-badge>`?',
          hint: 'Lihat `components/badge.blade.php`.',
          files: [
            {
              name: 'layouts/app.blade.php',
              code: `<html>
  <body>
    <main>@yield('content')</main>
  </body>
</html>`
            },
            {
              name: 'orders/index.blade.php',
              code: `@extends('layouts.app')
@section('content')
  <h1>Daftar Order</h1>
  <x-badge :status="$order->status" />
@endsection`
            },
            {
              name: 'components/badge.blade.php',
              code: `@props(['status'])
<span class="pill">{{ $status }}</span>`
            }
          ],
          activeFileIndex: 2,
          options: ['Selesai', 'Daftar Order', '$order->status', 'content'],
          correctOptionIndex: 0,
          explanation: 'Prop `:status` diteruskan ke `{{ $status }}` di `badge.blade.php` sehingga menampilkan `Selesai`.'
        },
        {
          id: 'blade-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Halaman tampil kosong total karena `@section` tidak cocok dengan `@yield(\'content\')` di layout! Buka tab yang tepat dan klik barisnya.',
          hint: 'Cek nama section di `orders/index.blade.php`.',
          files: [
            {
              name: 'layouts/app.blade.php',
              code: `<html>
  <body>
    <main>@yield('content')</main>
  </body>
</html>`
            },
            {
              name: 'orders/index.blade.php',
              code: `@extends('layouts.app')
@section('body')
  <h1>Daftar Order</h1>
  <x-badge :status="$order->status" />
@endsection`
            },
            {
              name: 'components/badge.blade.php',
              code: `@props(['status'])
<span class="pill">{{ $status }}</span>`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 2,
          explanation: '`@section(\'body\')` tidak cocok dengan `@yield(\'content\')` di `layouts/app.blade.php`, sehingga isi halaman tidak muncul.'
        }
      ]
    }
  },

  ruby: {
    languageId: 'ruby',
    languageLabel: 'Ruby',
    unit1Title: 'Sintaks Ekspresif & Block Ruby',
    unit2Title: 'Unless, Implicit Return & Enumerable Ruby',
    unit3Title: 'Arsitektur Modular Ruby',
    unit1: UNIT1_BY_LANGUAGE.ruby,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Ruby',
      subtitle: 'Uji tebak alur `unless` / implicit return & cari bug Ruby',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Loyalty Poin & Kondisi `unless` Ruby',
        subtitle: 'Tebak hasil `implicit return` & cari bug logika `unless`',
        xpReward: 35,
        questions: [
          {
            id: 'rb-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Apa nilai yang dikembalikan `hitung_poin(80, true)` di Ruby?',
            hint: 'Di Ruby, ekspresi terakhir dalam `def` otomatis menjadi nilai return.',
            files: [
              {
                name: 'loyalty.rb',
                code: `def hitung_poin(belanja_ribu, member)
  poin = belanja_ribu
  poin += 20 if member
  poin
end
hasil = hitung_poin(80, true)`
              }
            ],
            focusLine: 3,
            options: ['100', '80', '20', 'nil'],
            correctOptionIndex: 0,
            explanation: '`poin += 20 if member` menambah 20 menjadi 100, lalu baris terakhir `poin` otomatis di-return.'
          },
          {
            id: 'rb-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'User yang SUDAH memverifikasi email (`verified == true`) malah ditolak oleh `unless`! Klik baris bugnya.',
            hint: '`unless kondisi` berarti "jika TIDAK kondisi".',
            files: [
              {
                name: 'akses.rb',
                code: `def boleh_komentar(verified)
  unless verified
    return true
  end
  false
end`
              }
            ],
            bugFileIndex: 0,
            bugLine: 2,
            explanation: '`unless verified` hanya mengizinkan jika `verified` bernilai `false`. Seharusnya `if verified`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Filter Enumerable & Implicit Return Ruby',
        subtitle: 'Lacak `.select` Ruby & cari bug method yang mengembalikan `nil`',
        xpReward: 40,
        questions: [
          {
            id: 'rb-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa jumlah item setelah `.select` pada array order berikut?',
            hint: '`.select` menyaring elemen yang bloknya bernilai true.',
            files: [
              {
                name: 'filter_order.rb',
                code: `orders = [
  { id: 1, aktif: true },
  { id: 2, aktif: false },
  { id: 3, aktif: true }
]
aktif = orders.select { |o| o[:aktif] }
puts aktif.length`
              }
            ],
            focusLine: 6,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: 'Order #1 dan #3 memiliki `:aktif => true`, jadi `aktif.length` adalah 2.'
          },
          {
            id: 'rb-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Method `jumlahkan` ini selalu mengembalikan `nil` bukan angka karena baris terakhirnya adalah `puts`! Klik baris penyebabnya.',
            hint: '`puts` di Ruby mengembalikan `nil`.',
            files: [
              {
                name: 'kalkulasi.rb',
                code: `def jumlahkan(a, b)
  hasil = a + b
  puts hasil
end`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: 'Karena `puts hasil` menjadi baris terakhir, method mengembalikan `nil` (return value dari `puts`), bukan nilai `hasil`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Modular Ruby: app.rb → order_processor.rb → loyalty_rule.rb',
      subtitle: 'Lacak alur `require_relative` Ruby & temukan bug perhitungan poin',
      xpReward: 50,
      questions: [
        {
          id: 'rb-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan alur file Ruby dari `app.rb` ke aturan diskon?',
          hint: 'Cek `require_relative` di atas tiap file.',
          files: [
            {
              name: 'app.rb',
              code: `require_relative 'order_processor'

hasil = proses_pesanan(150000)
puts hasil`
            },
            {
              name: 'order_processor.rb',
              code: `require_relative 'loyalty_rule'

def proses_pesanan(subtotal)
  potongan = hitung_potongan(subtotal)
  subtotal - potongan
end`
            },
            {
              name: 'loyalty_rule.rb',
              code: `def hitung_potongan(subtotal)
  subtotal >= 100000 ? 15000 : 0
end`
            }
          ],
          activeFileIndex: 0,
          options: [
            'app.rb → order_processor.rb → loyalty_rule.rb',
            'loyalty_rule.rb → app.rb → order_processor.rb',
            'order_processor.rb → app.rb → loyalty_rule.rb',
            'loyalty_rule.rb → order_processor.rb → app.rb'
          ],
          correctOptionIndex: 0,
          explanation: '`app.rb` memanggil `proses_pesanan` di `order_processor.rb`, lalu memanggil `hitung_potongan` di `loyalty_rule.rb`.'
        },
        {
          id: 'rb-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Dengan `proses_pesanan(150000)`, angka berapa yang dicetak oleh `app.rb`?',
          hint: '150000 >= 100000 mendapat potongan 15000.',
          files: [
            {
              name: 'app.rb',
              code: `require_relative 'order_processor'

hasil = proses_pesanan(150000)
puts hasil`
            },
            {
              name: 'order_processor.rb',
              code: `require_relative 'loyalty_rule'

def proses_pesanan(subtotal)
  potongan = hitung_potongan(subtotal)
  subtotal - potongan
end`
            },
            {
              name: 'loyalty_rule.rb',
              code: `def hitung_potongan(subtotal)
  subtotal >= 100000 ? 15000 : 0
end`
            }
          ],
          activeFileIndex: 1,
          options: ['135000', '150000', '165000', '15000'],
          correctOptionIndex: 0,
          explanation: '150000 - 15000 = 135000.'
        },
        {
          id: 'rb-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Method `proses_pesanan` ternyata mengembalikan nilai `potongan` (15000) saja, bukan total setelah dikurangi potongan! Buka file yang tepat dan klik barisnya.',
          hint: 'Periksa baris terakhir di `order_processor.rb`.',
          files: [
            {
              name: 'app.rb',
              code: `require_relative 'order_processor'

hasil = proses_pesanan(150000)
puts hasil`
            },
            {
              name: 'order_processor.rb',
              code: `require_relative 'loyalty_rule'

def proses_pesanan(subtotal)
  potongan = hitung_potongan(subtotal)
  potongan
end`
            },
            {
              name: 'loyalty_rule.rb',
              code: `def hitung_potongan(subtotal)
  subtotal >= 100000 ? 15000 : 0
end`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 5,
          explanation: 'Di `order_processor.rb` baris 5 hanya tertulis `potongan` sehingga fungsi me-return `15000`, seharusnya `subtotal - potongan`.'
        }
      ]
    }
  },

  rust: {
    languageId: 'rust',
    languageLabel: 'Rust',
    unit1Title: 'Dasar Mutability, Match & Vec Rust',
    unit2Title: 'Ownership, Pattern Matching & Range Safety Rust',
    unit3Title: 'Arsitektur Modul Rust (`mod` & `use`)',
    unit1: UNIT1_BY_LANGUAGE.rust,
    jumpQuiz: {
      nodeId: 'jump-gate',
      unit: 2,
      title: 'Tes Lompat Rust',
      subtitle: 'Uji tebak `match` damage & cari bug mutability/range Rust',
      xpReward: 30,
      minCorrectToPass: 2,
      questions: []
    },
    unit2: [
      {
        nodeId: 'u2-l1',
        title: 'Shield, Critical Hit & Mutability Rust',
        subtitle: 'Tebak output `if` expression & temukan error variabel immutable',
        xpReward: 35,
        questions: [
          {
            id: 'rs-u2l1-flow',
            kind: 'flow-quiz',
            prompt: 'Berapa nilai akhir yang dikembalikan `hitung_damage(40, true)`?',
            hint: 'Ekspresi `if crit` menghasilkan pengali `2` atau `1`.',
            files: [
              {
                name: 'combat.rs',
                code: `fn hitung_damage(base: i32, crit: bool) -> i32 {
  let mult = if crit { 2 } else { 1 };
  base * mult
}
fn main() {
  let dmg = hitung_damage(40, true);
}`
              }
            ],
            focusLine: 2,
            options: ['80', '40', '2', '0'],
            correctOptionIndex: 0,
            explanation: 'Karena `crit == true`, `mult` bernilai 2, sehingga `40 * 2 = 80`.'
          },
          {
            id: 'rs-u2l1-bug',
            kind: 'bug-hunt',
            prompt: 'Compiler Rust menolak kode ini (`cannot assign twice to immutable variable`)! Klik baris deklarasi variabel yang kurang kata kunci `mut`.',
            hint: 'Di Rust, variabel yang nilainya diubah wajib memakai `let mut`.',
            files: [
              {
                name: 'shield.rs',
                code: `fn tambah_shield(awal: i32) -> i32 {
  let shield = awal;
  shield += 25;
  shield
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 2,
            explanation: '`let shield = awal;` bersifat immutable secara default. Ubah baris 2 menjadi `let mut shield = awal;`.'
          }
        ]
      },
      {
        nodeId: 'u2-l2',
        title: 'Iterasi Vec & Inclusive Range Panic Rust',
        subtitle: 'Lacak filter slice & cari bug `0..=items.len()`',
        xpReward: 40,
        questions: [
          {
            id: 'rs-u2l2-flow',
            kind: 'flow-quiz',
            prompt: 'Untuk `status = &[true, false, true]`, berapa nilai yang dikembalikan `hitung_quest_selesai`?',
            hint: 'Elemen `false` dilewati oleh `continue`.',
            files: [
              {
                name: 'quest.rs',
                code: `fn hitung_quest_selesai(status: &[bool]) -> usize {
  let mut selesai = 0;
  for &ok in status {
    if !ok { continue; }
    selesai += 1;
  }
  selesai
}`
              }
            ],
            focusLine: 4,
            options: ['2', '3', '1', '0'],
            correctOptionIndex: 0,
            explanation: '`if !ok { continue; }` melewati nilai `false`, sehingga 2 elemen `true` terhitung.'
          },
          {
            id: 'rs-u2l2-bug',
            kind: 'bug-hunt',
            prompt: 'Program Rust ini mengalami `panic: index out of bounds` karena range inklusif `..=`! Klik baris penyebabnya.',
            hint: 'Rentang indeks valid adalah `0..items.len()`, bukan `0..=items.len()`.',
            files: [
              {
                name: 'sum_vec.rs',
                code: `fn jumlahkan_vec(items: &[i32]) -> i32 {
  let mut total = 0;
  for i in 0..=items.len() {
    total += items[i];
  }
  total
}`
              }
            ],
            bugFileIndex: 0,
            bugLine: 3,
            explanation: '`0..=items.len()` menyertakan indeks `items.len()` yang memicu panic. Seharusnya `0..items.len()`.'
          }
        ]
      }
    ],
    unit3: {
      nodeId: 'u3-l1',
      unit: 3,
      title: 'Modul Rust: main.rs → combat.rs → stats.rs',
      subtitle: 'Telusuri `mod` & `pub fn` Rust lintas 3 file serta cari bug return semicolon',
      xpReward: 50,
      questions: [
        {
          id: 'rs-u3-flow',
          kind: 'multi-file-flow',
          prompt: 'Bagaimana urutan alur eksekusi dari `main.rs` saat menghitung serangan?',
          hint: 'Lihat fungsi yang dipanggil di `main.rs` lalu di `combat.rs`.',
          files: [
            {
              name: 'main.rs',
              code: `mod combat;
mod stats;

fn main() {
  let dmg = combat::serang(10);
  println!("{}", dmg);
}`
            },
            {
              name: 'combat.rs',
              code: `use crate::stats;

pub fn serang(level: i32) -> i32 {
  let atk = stats::base_attack(level);
  atk + 15
}`
            },
            {
              name: 'stats.rs',
              code: `pub fn base_attack(level: i32) -> i32 {
  level * 5
}`
            }
          ],
          activeFileIndex: 0,
          options: [
            'main.rs → combat.rs → stats.rs',
            'stats.rs → main.rs → combat.rs',
            'combat.rs → main.rs → stats.rs',
            'stats.rs → combat.rs → main.rs'
          ],
          correctOptionIndex: 0,
          explanation: '`main.rs` memanggil `combat::serang`, lalu `combat.rs` memanggil `stats::base_attack`.'
        },
        {
          id: 'rs-u3-val',
          kind: 'multi-file-flow',
          prompt: 'Jika `level = 10`, angka berapa yang dicetak oleh `main.rs`?',
          hint: 'Hitung `base_attack(10)` di `stats.rs`, lalu tambah `15` di `combat.rs`.',
          files: [
            {
              name: 'main.rs',
              code: `mod combat;
mod stats;

fn main() {
  let dmg = combat::serang(10);
  println!("{}", dmg);
}`
            },
            {
              name: 'combat.rs',
              code: `use crate::stats;

pub fn serang(level: i32) -> i32 {
  let atk = stats::base_attack(level);
  atk + 15
}`
            },
            {
              name: 'stats.rs',
              code: `pub fn base_attack(level: i32) -> i32 {
  level * 5
}`
            }
          ],
          activeFileIndex: 1,
          options: ['65', '50', '15', '25'],
          correctOptionIndex: 0,
          explanation: '`base_attack(10)` = 50, lalu `50 + 15 = 65`.'
        },
        {
          id: 'rs-u3-bug',
          kind: 'bug-hunt',
          prompt: 'Compiler Rust gagal compile (`expected i32, found ()`) karena ada tanda `;` di baris expression return! Buka file yang tepat dan klik barisnya.',
          hint: 'Cek `combat.rs` baris terakhir fungsi `serang`.',
          files: [
            {
              name: 'main.rs',
              code: `mod combat;
mod stats;

fn main() {
  let dmg = combat::serang(10);
  println!("{}", dmg);
}`
            },
            {
              name: 'combat.rs',
              code: `use crate::stats;

pub fn serang(level: i32) -> i32 {
  let atk = stats::base_attack(level);
  atk + 15;
}`
            },
            {
              name: 'stats.rs',
              code: `pub fn base_attack(level: i32) -> i32 {
  level * 5
}`
            }
          ],
          activeFileIndex: 0,
          bugFileIndex: 1,
          bugLine: 5,
          explanation: 'Di `combat.rs` baris 5, memberi `;` pada baris terakhir (`atk + 15;`) mengubahnya menjadi statement yang mengembalikan `()` (unit), bukan `i32`.'
        }
      ]
    }
  }
};

export function getCurriculumForLanguage(langId: LanguageId): LanguageCurriculum {
  const base = CURRICULA[langId] ?? CURRICULA.javascript;
  const languagePool: CurriculumQuestion[] = [
    ...base.unit1.flatMap((u) => u.questions),
    ...base.unit2.flatMap((u) => u.questions),
    ...base.unit3.questions
  ];

  const u1l1Custom = getCustomQuestionsForNode(base.languageId, 'u1-l1');
  const u1l2Custom = getCustomQuestionsForNode(base.languageId, 'u1-l2');
  const u1l3Custom = getCustomQuestionsForNode(base.languageId, 'u1-l3');
  const jumpCustom = getCustomQuestionsForNode(base.languageId, 'jump-gate');
  const u2l1Custom = getCustomQuestionsForNode(base.languageId, 'u2-l1');
  const u2l2Custom = getCustomQuestionsForNode(base.languageId, 'u2-l2');
  const u3l1Custom = getCustomQuestionsForNode(base.languageId, 'u3-l1');

  const unit1: [Unit1LessonSpec, Unit1LessonSpec, Unit1LessonSpec] = [
    {
      ...base.unit1[0],
      xpReward: 45,
      minCorrectToPass: 6,
      questions: expandQuestionsToTen(base.languageId, 'u1-l1', [...u1l1Custom, ...base.unit1[0].questions], languagePool)
    },
    {
      ...base.unit1[1],
      xpReward: 45,
      minCorrectToPass: 6,
      questions: expandQuestionsToTen(base.languageId, 'u1-l2', [...u1l2Custom, ...base.unit1[1].questions], languagePool)
    },
    {
      ...base.unit1[2],
      xpReward: 45,
      minCorrectToPass: 6,
      questions: expandQuestionsToTen(base.languageId, 'u1-l3', [...u1l3Custom, ...base.unit1[2].questions], languagePool)
    }
  ];

  const jumpQuiz: ChallengeLessonSpec = {
    ...base.jumpQuiz,
    xpReward: 45,
    minCorrectToPass: 6,
    questions: expandQuestionsToTen(
      base.languageId,
      'jump-gate',
      [...jumpCustom, ...base.unit2[0].questions, ...base.unit2[1].questions],
      languagePool
    )
  };

  const unit2: [ChallengeLessonSpec, ChallengeLessonSpec] = [
    {
      ...base.unit2[0],
      xpReward: 45,
      minCorrectToPass: 6,
      questions: expandQuestionsToTen(base.languageId, 'u2-l1', [...u2l1Custom, ...base.unit2[0].questions], languagePool)
    },
    {
      ...base.unit2[1],
      xpReward: 45,
      minCorrectToPass: 6,
      questions: expandQuestionsToTen(base.languageId, 'u2-l2', [...u2l2Custom, ...base.unit2[1].questions], languagePool)
    }
  ];

  const unit3: ChallengeLessonSpec = {
    ...base.unit3,
    xpReward: 45,
    minCorrectToPass: 6,
    questions: expandQuestionsToTen(base.languageId, 'u3-l1', [...u3l1Custom, ...base.unit3.questions], languagePool)
  };

  return {
    ...base,
    unit1,
    jumpQuiz,
    unit2,
    unit3
  };
}

export function isNodeCompleted(
  progress: LearningProgressState,
  langId: LanguageId,
  nodeId: string
): boolean {
  return (progress.completedNodesByLang[langId] ?? []).includes(nodeId);
}

export function isUnit2Unlocked(
  progress: LearningProgressState,
  langId: LanguageId
): boolean {
  if (progress.jumpUnlockedByLang[langId]) return true;
  const done = progress.completedNodesByLang[langId] ?? [];
  return (
    done.includes('u1-l1') &&
    done.includes('u1-l2') &&
    done.includes('u1-l3') &&
    Boolean(progress.chestClaimedByLang[langId])
  );
}
