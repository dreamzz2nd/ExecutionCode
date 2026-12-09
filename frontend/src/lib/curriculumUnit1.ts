import type { CurriculumQuestion } from './curriculum';

export interface LessonMaterialSection {
  headline: string;
  explanation: string;
  codeFilename: string;
  codeExample: string;
  keyPoints: [string, string, string];
}

export interface Unit1LessonSpec {
  nodeId: 'u1-l1' | 'u1-l2' | 'u1-l3';
  unit: 1;
  title: string;
  subtitle: string;
  xpReward: number;
  minCorrectToPass: number;
  material: LessonMaterialSection;
  questions: [CurriculumQuestion, CurriculumQuestion, CurriculumQuestion];
}

export const UNIT1_BY_LANGUAGE: Record<string, [Unit1LessonSpec, Unit1LessonSpec, Unit1LessonSpec]> = {
  javascript: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Variabel let & const Keranjang',
      subtitle: 'Pahami cara menyimpan dan mengubah data di JavaScript',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Menyimpan Data dengan const dan let',
        explanation:
          'Di JavaScript modern, gunakan `const` untuk nilai yang tetap (tidak diubah ulang) dan `let` untuk nilai yang boleh berubah seiring program berjalan. Eksekusi berjalan berurutan dari baris atas ke baris bawah.',
        codeFilename: 'keranjang_js.js',
        codeExample: `const hargaKopi = 18000;
let jumlah = 2;
let subtotal = hargaKopi * jumlah;
subtotal = subtotal + 2000;
console.log(subtotal);`,
        keyPoints: [
          '`const` menjaga nilai agar tidak tertimpa secara tidak sengaja.',
          '`let` mengizinkan variabel diperbarui nilainya di baris berikutnya.',
          'Ekspresi di sisi kanan `=` dihitung dulu sebelum disimpan ke kiri.'
        ]
      },
      questions: [
        {
          id: 'js-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Berdasarkan contoh kode di atas, berapa nilai akhir `subtotal` yang dicetak `console.log(subtotal)`?',
          hint: 'Hitung `18000 * 2` terlebih dahulu, lalu tambahkan `2000`.',
          files: [
            {
              name: 'keranjang_js.js',
              code: `const hargaKopi = 18000;
let jumlah = 2;
let subtotal = hargaKopi * jumlah;
subtotal = subtotal + 2000;
console.log(subtotal);`
            }
          ],
          focusLine: 4,
          options: ['38000', '36000', '20000', '40000'],
          correctOptionIndex: 0,
          explanation: '18000 * 2 = 36000, lalu ditambah 2000 menjadi 38000.'
        },
        {
          id: 'js-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa `hargaKopi` dideklarasikan dengan `const` sementara `subtotal` memakai `let`?',
          hint: 'Perhatikan baris mana yang mengubah nilai variabel setelah dibuat.',
          files: [
            {
              name: 'keranjang_js.js',
              code: `const hargaKopi = 18000;
let jumlah = 2;
let subtotal = hargaKopi * jumlah;
subtotal = subtotal + 2000;`
            }
          ],
          focusLine: 1,
          options: [
            'Karena `hargaKopi` tetap, sedangkan `subtotal` diubah lagi nilainya',
            'Karena `const` khusus untuk angka dan `let` khusus teks',
            'Karena `let` lebih cepat dijalankan browser dibanding `const`',
            'Karena variabel `const` tidak bisa dipakai dalam perkalian'
          ],
          correctOptionIndex: 0,
          explanation: '`const` dipakai untuk nilai konstan (`hargaKopi`), sedangkan `let` dipakai untuk variabel yang di-update (`subtotal`).'
        },
        {
          id: 'js-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Kode ini error `Assignment to constant variable` saat dijalankan! Klik baris yang mencoba mengubah nilai variabel `const`.',
          hint: 'Periksa baris yang mengubah `ongkir`.',
          files: [
            {
              name: 'ongkir_bug.js',
              code: `const ongkir = 5000;
let total = 20000;
ongkir = 8000;
total = total + ongkir;`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: '`ongkir` dibuat dengan `const`, sehingga `ongkir = 8000` di baris 3 memicu error. Gunakan `let ongkir` jika nilainya perlu berubah.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Validasi Kupon & Strict ===',
      subtitle: 'Mengambil keputusan dengan `if / else` dan operator `===`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Percabangan Logika dengan if / else & ===',
        explanation:
          'Percabangan `if` mengecek apakah kondisi bernilai `true`. Di JavaScript, selalu utamakan `===` (strict equality) karena membandingkan nilai sekaligus tipe datanya, sehingga menghindari bug perbandingan aneh.',
        codeFilename: 'kupon_promo.js',
        codeExample: `const kode = "KOPI10";
const total = 45000;
let potongan = 0;
if (kode === "KOPI10" && total >= 40000) {
  potongan = 10000;
}
console.log(total - potongan);`,
        keyPoints: [
          '`===` memeriksa kecocokan nilai dan tipe data (mis. `"10" === 10` bernilai `false`).',
          'Operator `&&` (DAN) menuntut kedua kondisi di kiri dan kanan bernilai `true`.',
          'Jika kondisi `if` bernilai `false`, blok di dalamnya dilewati.'
        ]
      },
      questions: [
        {
          id: 'js-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Dengan `kode = "KOPI10"` dan `total = 30000`, berapa angka yang dicetak `console.log`?',
          hint: 'Cek apakah `total >= 40000` terpenuhi.',
          files: [
            {
              name: 'kupon_promo.js',
              code: `const kode = "KOPI10";
const total = 30000;
let potongan = 0;
if (kode === "KOPI10" && total >= 40000) {
  potongan = 10000;
}
console.log(total - potongan);`
            }
          ],
          focusLine: 4,
          options: ['30000', '20000', '40000', '10000'],
          correctOptionIndex: 0,
          explanation: 'Karena `total` (30000) < 40000, syarat `&&` bernilai `false`. `potongan` tetap `0`, jadi dicetak 30000.'
        },
        {
          id: 'js-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Apa hasil dari ekspresi `"5000" === 5000` di JavaScript?',
          hint: 'Sisi kiri bertipe string, sisi kanan bertipe number.',
          files: [
            {
              name: 'strict_check.js',
              code: `const input = "5000";
const cocok = input === 5000;`
            }
          ],
          focusLine: 2,
          options: ['false', 'true', '"5000"', 'undefined'],
          correctOptionIndex: 0,
          explanation: 'Operator `===` tidak mengonversi tipe secara diam-diam, jadi string `"5000"` tidak sama dengan angka `5000` (`false`).'
        },
        {
          id: 'js-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Baris kondisi ini tidak membandingkan nilai, melainkan malah MENIMPA `isAdmin` menjadi `true`! Klik baris yang salah.',
          hint: 'Tanda `=` tunggal adalah assignment, bukan perbandingan.',
          files: [
            {
              name: 'cek_admin.js',
              code: `let isAdmin = false;
if (isAdmin = true) {
  console.log("Akses penuh diberikan");
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: '`if (isAdmin = true)` memakai `=` tunggal sehingga mengubah nilai `isAdmin`. Seharusnya `if (isAdmin === true)`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Fungsi Panah & Iterasi Array',
      subtitle: 'Membungkus logika berulang dengan `=>` dan `for...of`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Arrow Function & Loop Array for...of',
        explanation:
          'Fungsi memungkinkan satu logika dipakai berulang kali dengan input berbeda. Bersama loop `for (const item of array)`, kamu bisa memproses setiap elemen daftar satu per satu dari awal hingga akhir.',
        codeFilename: 'poin_member.js',
        codeExample: `const hitungPoin = (daftar) => {
  let poin = 0;
  for (const nilai of daftar) {
    poin += nilai;
  }
  return poin;
};
console.log(hitungPoin([15, 25, 10]));`,
        keyPoints: [
          'Parameter `(daftar)` menerima nilai yang dikirim saat fungsi dipanggil.',
          '`for (const nilai of daftar)` mengulang blok untuk tiap elemen array secara berurutan.',
          '`return poin` mengembalikan hasil akhir ke tempat fungsi dipanggil.'
        ]
      },
      questions: [
        {
          id: 'js-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan ketika `hitungPoin([15, 25, 10])` dijalankan?',
          hint: 'Jumlahkan 15 + 25 + 10.',
          files: [
            {
              name: 'poin_member.js',
              code: `const hitungPoin = (daftar) => {
  let poin = 0;
  for (const nilai of daftar) {
    poin += nilai;
  }
  return poin;
};`
            }
          ],
          focusLine: 6,
          options: ['50', '40', '25', '0'],
          correctOptionIndex: 0,
          explanation: 'Loop menjumlahkan 0 + 15 + 25 + 10 = 50, lalu `return poin` mengembalikan 50.'
        },
        {
          id: 'js-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Jika kita memanggil `hitungPoin([])` (array kosong), berapa nilai yang dikembalikan?',
          hint: 'Loop `for...of` tidak berjalan sama sekali jika array kosong.',
          files: [
            {
              name: 'poin_member.js',
              code: `const hitungPoin = (daftar) => {
  let poin = 0;
  for (const nilai of daftar) {
    poin += nilai;
  }
  return poin;
};`
            }
          ],
          focusLine: 3,
          options: ['0', 'undefined', 'null', 'Error'],
          correctOptionIndex: 0,
          explanation: 'Karena `daftar` kosong, loop tidak dieksekusi dan nilai awal `poin` (`0`) langsung dikembalikan.'
        },
        {
          id: 'js-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Fungsi `hitungPoin` mengembalikan `undefined` bukan angka 50! Klik baris yang hilang kata kunci `return`-nya.',
          hint: 'Cek baris akhir di dalam badan fungsi.',
          files: [
            {
              name: 'poin_bug.js',
              code: `const hitungPoin = (daftar) => {
  let poin = 0;
  for (const nilai of daftar) {
    poin += nilai;
  }
  poin;
};`
            }
          ],
          bugFileIndex: 0,
          bugLine: 6,
          explanation: 'Di dalam blok `{ ... }` arrow function, menulis `poin;` saja tidak mengembalikan nilai. Harus `return poin;`.'
        }
      ]
    }
  ],

  python: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Variabel Dinamis & Skor Python',
      subtitle: 'Menyimpan angka, string, dan menghitung nilai di Python',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Variabel Tanpa Kata Kunci Khusus di Python',
        explanation:
          'Di Python, kamu cukup menulis `nama_variabel = nilai` tanpa `let` atau `const`. Tipe data (angka `int`, teks `str`, desimal `float`) otomatis dikenali dari nilainya, dan `print(...)` menampilkan hasil ke terminal.',
        codeFilename: 'skor_python.py',
        codeExample: `xp_dasar = 100
bonus_harian = 30
total_xp = xp_dasar + bonus_harian
total_xp = total_xp * 2
print("Total XP:", total_xp)`,
        keyPoints: [
          'Penamaan variabel di Python lazim memakai `snake_case` (huruf kecil & garis bawah).',
          'Setiap baris dijalankan dari atas ke bawah secara berurutan.',
          'Variabel bisa diperbarui dengan menugaskan nilai baru menggunakan `=`.'
        ]
      },
      questions: [
        {
          id: 'py-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai `total_xp` yang dicetak oleh `print("Total XP:", total_xp)`?',
          hint: 'Hitung `(100 + 30) * 2`.',
          files: [
            {
              name: 'skor_python.py',
              code: `xp_dasar = 100
bonus_harian = 30
total_xp = xp_dasar + bonus_harian
total_xp = total_xp * 2
print("Total XP:", total_xp)`
            }
          ],
          focusLine: 4,
          options: ['260', '160', '130', '200'],
          correctOptionIndex: 0,
          explanation: '100 + 30 = 130, kemudian baris 4 mengalikannya dengan 2 menjadi 260.'
        },
        {
          id: 'py-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Apa hasil dari `f"Halo {nama}, XP: {xp}"` jika `nama = "Sinta"` dan `xp = 50`?',
          hint: 'f-string di Python menyisipkan nilai variabel di dalam `{}`.',
          files: [
            {
              name: 'sapa.py',
              code: `nama = "Sinta"
xp = 50
pesan = f"Halo {nama}, XP: {xp}"`
            }
          ],
          focusLine: 3,
          options: ['"Halo Sinta, XP: 50"', '"Halo {nama}, XP: {xp}"', 'Error tipe string + int', '"Sinta 50"'],
          correctOptionIndex: 0,
          explanation: 'f-string (`f"..."`) otomatis mengganti `{nama}` dan `{xp}` dengan nilainya masing-masing.'
        },
        {
          id: 'py-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Program Python ini memicu `TypeError: can only concatenate str (not "int") to str`! Klik baris penyebab error.',
          hint: 'Di Python, teks (`str`) tidak bisa langsung dijumlahkan `+` dengan angka (`int`).',
          files: [
            {
              name: 'error_concat.py',
              code: `nama = "Budi"
skor = 90
teks = "Skor " + nama + ": " + skor
print(teks)`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: '`+ skor` gagal karena `skor` bertipe `int`. Gunakan `str(skor)` atau f-string `f"Skor {nama}: {skor}"`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Blok Indentasi & Kondisi Elif',
      subtitle: 'Mengatur alur keputusan dengan `if / elif / else` dan spasi indentasi',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Indentasi & Percabangan elif di Python',
        explanation:
          'Python tidak memakai kurung kurawal `{}` untuk membatasi blok kode, melainkan **indentasi (spasi di awal baris)** dan tanda titik dua `:`. Untuk kondisi berjenjang lebih dari dua, gunakan `elif`.',
        codeFilename: 'tier_member.py',
        codeExample: `poin = 85
tier = "Bronze"
if poin >= 90:
    tier = "Gold"
elif poin >= 70:
    tier = "Silver"
print("Tier:", tier)`,
        keyPoints: [
          'Setiap blok setelah `if`, `elif`, atau `else` wajib diakhiri `:` dan menjorok ke dalam (biasanya 4 spasi).',
          'Python mengecek kondisi dari atas ke bawah dan berhenti di cabang pertama yang `True`.',
          'Jika semua cabang bernilai `False`, blok `else` (jika ada) yang dijalankan.'
        ]
      },
      questions: [
        {
          id: 'py-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `poin = 85`, nilai `tier` apa yang dicetak?',
          hint: 'Apakah `85 >= 90`? Jika tidak, cek `elif poin >= 70`.',
          files: [
            {
              name: 'tier_member.py',
              code: `poin = 85
tier = "Bronze"
if poin >= 90:
    tier = "Gold"
elif poin >= 70:
    tier = "Silver"
print("Tier:", tier)`
            }
          ],
          focusLine: 5,
          options: ['Silver', 'Gold', 'Bronze', 'Gold dan Silver'],
          correctOptionIndex: 0,
          explanation: '85 tidak >= 90, lalu masuk ke `elif poin >= 70:` yang bernilai True sehingga `tier` menjadi `"Silver"`.'
        },
        {
          id: 'py-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Jika `poin = 50`, apa nilai akhir `tier`?',
          hint: 'Nilai awal `tier` sebelum blok `if` adalah `"Bronze"`.',
          files: [
            {
              name: 'tier_member.py',
              code: `poin = 50
tier = "Bronze"
if poin >= 90:
    tier = "Gold"
elif poin >= 70:
    tier = "Silver"
print("Tier:", tier)`
            }
          ],
          focusLine: 2,
          options: ['Bronze', 'Silver', 'Gold', 'None'],
          correctOptionIndex: 0,
          explanation: 'Baik `if` maupun `elif` tidak terpenuhi, jadi `tier` tetap `"Bronze"`.'
        },
        {
          id: 'py-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Python memunculkan `SyntaxError: expected ":"`! Klik baris yang lupa tanda titik dua.',
          hint: 'Periksa akhir baris `if` atau `else`.',
          files: [
            {
              name: 'syntax_if.py',
              code: `umur = 20
if umur >= 17
    status = "Dewasa"
else:
    status = "Remaja"`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Di baris 2, `if umur >= 17` kurang tanda titik dua `:` di akhir baris.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Fungsi def & Loop List Python',
      subtitle: 'Membuat fungsi dengan `def` dan menjumlahkan list dengan `for`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Membuat Fungsi def dan Loop List',
        explanation:
          'Fungsi di Python diawali dengan kata kunci `def nama_fungsi(parameter):`. Untuk mengolah daftar data (`list`), kita memakai `for item in list:` agar setiap angka bisa diproses satu per satu.',
        codeFilename: 'durasi_belajar.py',
        codeExample: `def hitung_menit(catatan):
    total = 0
    for m in catatan:
        total += m
    return total

print(hitung_menit([15, 20, 25]))`,
        keyPoints: [
          '`def` mendefinisikan fungsi; kode di dalamnya tidak jalan sampai fungsi dipanggil.',
          'List ditulis dengan kurung siku `[15, 20, 25]`.',
          '`return` mengembalikan hasil akhir dan langsung menghentikan eksekusi fungsi.'
        ]
      },
      questions: [
        {
          id: 'py-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa output yang dicetak `print(hitung_menit([15, 20, 25]))`?',
          hint: '15 + 20 + 25.',
          files: [
            {
              name: 'durasi_belajar.py',
              code: `def hitung_menit(catatan):
    total = 0
    for m in catatan:
        total += m
    return total`
            }
          ],
          focusLine: 5,
          options: ['60', '45', '35', '25'],
          correctOptionIndex: 0,
          explanation: 'Loop menjumlahkan 15 + 20 + 25 = 60, lalu mengembalikan 60.'
        },
        {
          id: 'py-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Apa yang terjadi jika baris `return total` diletakkan menjorok ke dalam blok `for` (sejajar dengan `total += m`)?',
          hint: '`return` langsung menghentikan fungsi saat dieksekusi.',
          files: [
            {
              name: 'early_return.py',
              code: `def hitung_menit(catatan):
    total = 0
    for m in catatan:
        total += m
        return total`
            }
          ],
          focusLine: 5,
          options: [
            'Fungsi langsung berhenti di iterasi pertama dan hanya mengembalikan 15',
            'Fungsi tetap menjumlahkan seluruh elemen menjadi 60',
            'Python mengeluarkan IndentationError',
            'Fungsi mengembalikan None'
          ],
          correctOptionIndex: 0,
          explanation: 'Karena `return total` berada di dalam loop `for`, fungsi langsung keluar setelah elemen pertama (15).'
        },
        {
          id: 'py-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Fungsi ini selalu mengembalikan hanya elemen pertama `[15]` karena salah indentasi pada `return`! Klik baris yang indentasinya salah.',
          hint: '`return total` seharusnya sejajar dengan `for`, bukan di dalam `for`.',
          files: [
            {
              name: 'loop_bug.py',
              code: `def hitung_menit(catatan):
    total = 0
    for m in catatan:
        total += m
        return total`
            }
          ],
          bugFileIndex: 0,
          bugLine: 5,
          explanation: 'Baris 5 (`return total`) terlalu menjorok ke dalam blok `for`, sehingga loop berhenti pada putaran pertama.'
        }
      ]
    }
  ],

  php: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Variabel $ & Hitung Lembur PHP',
      subtitle: 'Mengenal tanda `$` untuk variabel dan `.` untuk menggabung string',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Variabel Bertanda $ & Penggabungan Teks di PHP',
        explanation:
          'Di PHP, setiap nama variabel wajib diawali tanda `$` (misalnya `$gaji`). Untuk menggabungkan dua teks atau angka menjadi satu kalimat, PHP memakai operator titik `.`, dan setiap pernyataan diakhiri tanda `;`.',
        codeFilename: 'gaji_lembur.php',
        codeExample: `<?php
$jamLembur = 3;
$tarif = 25000;
$bonus = $jamLembur * $tarif;
$total = $bonus + 15000;
echo "Total: " . $total;`,
        keyPoints: [
          'Semua variabel PHP diawali `$` dan bersifat case-sensitive (`$total` ≠ `$Total`).',
          'Operator `.` menggabungkan string (berbeda dari `+` di JS/Python).',
          'Akhiri setiap baris perintah PHP dengan titik koma `;`.'
        ]
      },
      questions: [
        {
          id: 'php-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Teks apa yang dicetak oleh `echo "Total: " . $total;`?',
          hint: '3 * 25000 + 15000.',
          files: [
            {
              name: 'gaji_lembur.php',
              code: `<?php
$jamLembur = 3;
$tarif = 25000;
$bonus = $jamLembur * $tarif;
$total = $bonus + 15000;
echo "Total: " . $total;`
            }
          ],
          focusLine: 6,
          options: ['Total: 90000', 'Total: 75000', 'Total: 40000', 'Total: 15000'],
          correctOptionIndex: 0,
          explanation: '$bonus = 3 * 25000 = 75000, ditambah 15000 menjadi 90000.'
        },
        {
          id: 'php-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa PHP menggunakan titik `.` pada `"Total: " . $total`, bukan tanda `+`?',
          hint: 'Di PHP, `+` selalu melakukan penjumlahan aritmatika.',
          files: [
            {
              name: 'concat.php',
              code: `<?php
$teks = "Halo " . "ExCode";`
            }
          ],
          focusLine: 2,
          options: [
            'Karena `.` adalah operator penggabung string, sedangkan `+` khusus operasi angka',
            'Karena `+` hanya boleh dipakai di dalam fungsi',
            'Karena PHP tidak mendukung string',
            'Supaya variabel otomatis menjadi konstanta'
          ],
          correctOptionIndex: 0,
          explanation: 'Di PHP, operator penggabung string adalah `.` (titik), bukan `+`.'
        },
        {
          id: 'php-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Variabel `tarif` pada baris ini lupa diawali simbol `$` sehingga memicu error! Klik baris yang salah.',
          hint: 'Cek seluruh nama variabel di tiap baris.',
          files: [
            {
              name: 'bug_dollar.php',
              code: `<?php
$jam = 2;
tarif = 20000;
$hasil = $jam * $tarif;
echo $hasil;`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `tarif` tidak memiliki tanda `$` (`$tarif = 20000;`).'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Cek Jam Masuk & Operator === PHP',
      subtitle: 'Menentukan status absensi dengan `if / else` di PHP',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Percabangan Absensi & Operator Perbandingan PHP',
        explanation:
          'Seperti JavaScript, PHP juga memiliki `==` dan `===`. Gunakan `===` untuk perbandingan ketat (nilai dan tipe harus sama) serta `<=` / `>=` untuk mengecek batas angka inklusif.',
        codeFilename: 'absensi_masuk.php',
        codeExample: `<?php
$jamDatang = 7;
$poin = 100;
if ($jamDatang <= 7) {
  $poin = $poin + 10;
} else {
  $poin = $poin - 5;
}
echo $poin;`,
        keyPoints: [
          '`<=` berarti "kurang dari atau sama dengan" (tepat 7 tetap masuk).',
          'Blok `else` hanya berjalan jika kondisi `if` bernilai `false`.',
          'Gunakan `===` saat membandingkan string atau status agar aman dari konversi tipe otomatis.'
        ]
      },
      questions: [
        {
          id: 'php-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `$jamDatang = 8`, berapa nilai `$poin` yang dicetak oleh `echo $poin;`?',
          hint: 'Apakah `8 <= 7`? Jika tidak, masuk ke `else`.',
          files: [
            {
              name: 'absensi_masuk.php',
              code: `<?php
$jamDatang = 8;
$poin = 100;
if ($jamDatang <= 7) {
  $poin = $poin + 10;
} else {
  $poin = $poin - 5;
}
echo $poin;`
            }
          ],
          focusLine: 7,
          options: ['95', '110', '100', '105'],
          correctOptionIndex: 0,
          explanation: 'Karena 8 tidak `<= 7`, blok `else` berjalan: `100 - 5 = 95`.'
        },
        {
          id: 'php-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Apa hasil perbandingan `0 === "0"` di PHP?',
          hint: 'Sisi kiri angka `int`, sisi kanan `string`.',
          files: [
            {
              name: 'strict.php',
              code: `<?php
$sama = (0 === "0");`
            }
          ],
          focusLine: 2,
          options: ['false', 'true', '0', 'Error'],
          correctOptionIndex: 0,
          explanation: 'Dengan `===`, integer `0` dan string `"0"` berbeda tipe sehingga hasilnya `false`.'
        },
        {
          id: 'php-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Baris kondisi ini lupa titik koma di dalam blok sehingga menyebabkan parse error! Klik baris yang lupa `;`.',
          hint: 'Periksa baris di dalam blok `if`.',
          files: [
            {
              name: 'semicolon_bug.php',
              code: `<?php
$poin = 100;
if ($poin >= 90) {
  $status = "Disiplin"
}
echo $status;`
            }
          ],
          bugFileIndex: 0,
          bugLine: 4,
          explanation: 'Di baris 4, `$status = "Disiplin"` kurang titik koma `;` di akhir pernyataan.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Array & Foreach PHP',
      subtitle: 'Menjumlahkan isi array dengan `foreach ($arr as $item)`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Iterasi Daftar Data dengan foreach di PHP',
        explanation:
          'Untuk memproses setiap elemen array di PHP, kita memakai `foreach ($daftar as $item)`. Bersama `function`, kita bisa merangkum perhitungan belanja atau daftar nilai menjadi satu fungsi yang rapi.',
        codeFilename: 'rekap_belanja.php',
        codeExample: `<?php
function hitungKeranjang($daftarHarga) {
  $total = 0;
  foreach ($daftarHarga as $harga) {
    $total += $harga;
  }
  return $total;
}
echo hitungKeranjang([12000, 18000, 5000]);`,
        keyPoints: [
          'Urutan di `foreach` adalah `($array as $elemen)`, bukan `($elemen in $array)`.',
          '`$total += $harga` adalah bentuk singkat dari `$total = $total + $harga`.',
          'Variabel di dalam fungsi PHP bersifat lokal dan harus dikembalikan dengan `return`.'
        ]
      },
      questions: [
        {
          id: 'php-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dicetak `echo hitungKeranjang([12000, 18000, 5000]);`?',
          hint: '12000 + 18000 + 5000.',
          files: [
            {
              name: 'rekap_belanja.php',
              code: `<?php
function hitungKeranjang($daftarHarga) {
  $total = 0;
  foreach ($daftarHarga as $harga) {
    $total += $harga;
  }
  return $total;
}`
            }
          ],
          focusLine: 7,
          options: ['35000', '30000', '23000', '18000'],
          correctOptionIndex: 0,
          explanation: '12000 + 18000 + 5000 = 35000.'
        },
        {
          id: 'php-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Pada `foreach ($daftarHarga as $harga)`, variabel mana yang menampung satu per satu elemen di tiap putaran?',
          hint: 'Perhatikan variabel setelah kata kunci `as`.',
          files: [
            {
              name: 'rekap_belanja.php',
              code: `<?php
foreach ($daftarHarga as $harga) {
  $total += $harga;
}`
            }
          ],
          focusLine: 2,
          options: ['$harga', '$daftarHarga', '$total', '$as'],
          correctOptionIndex: 0,
          explanation: 'Variabel setelah `as` (`$harga`) menampung nilai elemen pada iterasi saat itu.'
        },
        {
          id: 'php-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Baris `foreach` ini menulis urutan terbalik sehingga memicu warning! Klik baris yang terbalik.',
          hint: 'Format PHP yang benar adalah `foreach ($array as $item)`.',
          files: [
            {
              name: 'foreach_bug.php',
              code: `<?php
$daftar = [10, 20, 30];
$total = 0;
foreach ($item as $daftar) {
  $total += $item;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 4,
          explanation: 'Di baris 4 tertulis `foreach ($item as $daftar)` yang terbalik; seharusnya `foreach ($daftar as $item)`.'
        }
      ]
    }
  ],

  typescript: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Type Annotation & Variabel Ketat TS',
      subtitle: 'Menjaga konsistensi tipe `string`, `number`, dan `boolean`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Anotasi Tipe Data dengan : Type',
        explanation:
          'TypeScript menambahkan pemeriksaan tipe di atas JavaScript. Dengan menulis `: string` atau `: number`, editor langsung memperingatkan kalau ada variabel yang tidak sengaja diisi tipe data yang salah sebelum kode dijalankan.',
        codeFilename: 'profil_member.ts',
        codeExample: `const nama: string = "Nadia";
let saldo: number = 50000;
saldo += 25000;
console.log(nama, saldo);`,
        keyPoints: [
          'Anotasi `: number` memastikan variabel hanya boleh berisi angka.',
          'TypeScript tetap dikompilasi menjadi JavaScript sebelum dijalankan browser.',
          'Jika tipe salah (misal string masuk ke `: number`), compiler langsung menandai error.'
        ]
      },
      questions: [
        {
          id: 'ts-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai akhir `saldo` yang dicetak `console.log(nama, saldo)`?',
          hint: '50000 ditambah 25000.',
          files: [
            {
              name: 'profil_member.ts',
              code: `const nama: string = "Nadia";
let saldo: number = 50000;
saldo += 25000;
console.log(nama, saldo);`
            }
          ],
          focusLine: 3,
          options: ['75000', '50000', '25000', '"5000025000"'],
          correctOptionIndex: 0,
          explanation: '`saldo` awal 50000 ditambah 25000 menghasilkan angka 75000.'
        },
        {
          id: 'ts-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Apa keuntungan utama memberi `: number` pada `let saldo: number`?',
          hint: 'Pikirkan kapan kesalahan tipe terdeteksi.',
          files: [
            {
              name: 'profil_member.ts',
              code: `let saldo: number = 50000;`
            }
          ],
          focusLine: 1,
          options: [
            'Mencegah `saldo` diisi teks secara tidak sengaja saat coding/compile',
            'Membuat ukuran angka jadi tak terbatas',
            'Menghapus kebutuhan tanda titik koma',
            'Otomatis menyimpan variabel ke database'
          ],
          correctOptionIndex: 0,
          explanation: 'TypeScript mendeteksi ketidakcocokan tipe sejak fase penulisan kode/compile.'
        },
        {
          id: 'ts-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler TypeScript menolak kode ini karena ketidakcocokan tipe! Klik baris yang melanggar tipe datanya.',
          hint: 'Perhatikan nilai yang dimasukkan ke variabel bertipe `number`.',
          files: [
            {
              name: 'type_bug.ts',
              code: `const nama: string = "Raka";
let poin: number = 100;
poin = "seratus";
console.log(nama, poin);`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `"seratus"` bertipe `string` tetapi dimasukkan ke `poin` yang bertipe `number`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Union Type & Status Transaksi',
      subtitle: 'Membatasi nilai yang sah menggunakan `|` (Union Type)',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Membatasi Nilai dengan Union Type (`|`)',
        explanation:
          'Sering kali sebuah status hanya boleh bernilai beberapa pilihan tertentu, misalnya `"paid" | "pending" | "failed"`. Dengan Union Type di TypeScript, typo seperti `"paidd"` langsung ditolak saat compile.',
        codeFilename: 'status_transaksi.ts',
        codeExample: `type StatusBayar = "paid" | "pending";
const status: StatusBayar = "paid";
let aksesKelas: boolean = false;
if (status === "paid") {
  aksesKelas = true;
}`,
        keyPoints: [
          '`type StatusBayar = "paid" | "pending"` membuat daftar pilihan nilai yang valid.',
          'Jika ada typo saat mengisi `StatusBayar`, TypeScript langsung memberi error.',
          'Cocok dipakai untuk status order, role pengguna, atau mode tema.'
        ]
      },
      questions: [
        {
          id: 'ts-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `status` bernilai `"pending"`, apa nilai akhir `aksesKelas`?',
          hint: 'Cek apakah `status === "paid"` terpenuhi.',
          files: [
            {
              name: 'status_transaksi.ts',
              code: `type StatusBayar = "paid" | "pending";
const status: StatusBayar = "pending";
let aksesKelas: boolean = false;
if (status === "paid") {
  aksesKelas = true;
}`
            }
          ],
          focusLine: 4,
          options: ['false', 'true', '"pending"', 'undefined'],
          correctOptionIndex: 0,
          explanation: 'Karena `status` adalah `"pending"`, kondisi `if` tidak berjalan dan `aksesKelas` tetap `false`.'
        },
        {
          id: 'ts-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Manakah nilai yang DIIZINKAN untuk variabel bertipe `type Role = "admin" | "siswa"`?',
          hint: 'Hanya literal yang terdaftar di union type.',
          files: [
            {
              name: 'role.ts',
              code: `type Role = "admin" | "siswa";`
            }
          ],
          focusLine: 1,
          options: ['"siswa"', '"Admin"', '"guru"', '1'],
          correctOptionIndex: 0,
          explanation: 'Union type bersifat case-sensitive dan eksak, sehingga hanya `"admin"` atau `"siswa"` yang valid.'
        },
        {
          id: 'ts-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Ada typo nilai yang ditolak oleh TypeScript pada `StatusBayar`! Klik baris yang nilainya tidak termasuk union type.',
          hint: 'Bandingkan nilai dengan `"paid" | "pending"`.',
          files: [
            {
              name: 'union_bug.ts',
              code: `type StatusBayar = "paid" | "pending";
let status: StatusBayar = "pending";
status = "lunas";
console.log(status);`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: '`"lunas"` tidak ada di union `"paid" | "pending"`, sehingga baris 3 ditolak oleh TypeScript.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Interface & Fungsi Bertipe Return',
      subtitle: 'Mendefinisikan bentuk objek dengan `interface`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Kontrak Objek dengan interface & Typed Return',
        explanation:
          '`interface` mendeskripsikan properti apa saja yang wajib dimiliki suatu objek (misal `nama: string; harga: number`). Pada fungsi `function totalCart(items: CartItem[]): number`, bagian `: number` setelah parameter menjamin fungsi wajib mengembalikan angka.',
        codeFilename: 'ringkas_cart.ts',
        codeExample: `interface CartItem { nama: string; harga: number; }
function totalCart(items: CartItem[]): number {
  let sum = 0;
  for (const item of items) {
    sum += item.harga;
  }
  return sum;
}`,
        keyPoints: [
          '`interface` memastikan properti objek tidak kurang atau salah nama.',
          '`CartItem[]` berarti array yang berisi objek bertipe `CartItem`.',
          '`: number` setelah parameter memaksa fungsi selalu me-return angka.'
        ]
      },
      questions: [
        {
          id: 'ts-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan `totalCart([{ nama: "Buku", harga: 45000 }, { nama: "Pena", harga: 5000 }])`?',
          hint: 'Jumlahkan `item.harga` dari kedua objek.',
          files: [
            {
              name: 'ringkas_cart.ts',
              code: `interface CartItem { nama: string; harga: number; }
function totalCart(items: CartItem[]): number {
  let sum = 0;
  for (const item of items) {
    sum += item.harga;
  }
  return sum;
}`
            }
          ],
          focusLine: 5,
          options: ['50000', '45000', '5000', '2'],
          correctOptionIndex: 0,
          explanation: '45000 + 5000 = 50000.'
        },
        {
          id: 'ts-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Apa arti `: number` pada `function totalCart(items: CartItem[]): number`?',
          hint: 'Letaknya setelah daftar parameter `(...)`.',
          files: [
            {
              name: 'ringkas_cart.ts',
              code: `function totalCart(items: CartItem[]): number {
  return 0;
}`
            }
          ],
          focusLine: 1,
          options: [
            'Fungsi wajib mengembalikan nilai bertipe number',
            'Parameter `items` hanya boleh berisi satu angka',
            'Fungsi hanya boleh dipanggil sebanyak angka tersebut',
            'Fungsi tidak boleh memiliki variabel bertipe string'
          ],
          correctOptionIndex: 0,
          explanation: '`: number` setelah tanda kurung parameter adalah return type fungsi.'
        },
        {
          id: 'ts-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Fungsi ini error di TypeScript: `Type "string" is not assignable to type "number"`! Klik baris yang membuat return type salah.',
          hint: 'Periksa apa yang dikembalikan `return`.',
          files: [
            {
              name: 'return_bug.ts',
              code: `function hitungTotal(a: number, b: number): number {
  const hasil = a + b;
  return "Total: " + hasil;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Fungsi menjanjikan return `: number`, tetapi baris 3 mengembalikan `string` (`"Total: " + hasil`).'
        }
      ]
    }
  ],

  html: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Tag Semantik Header & Main',
      subtitle: 'Memahami struktur halaman web dengan elemen semantik HTML',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Struktur Semantik Halaman HTML5',
        explanation:
          'HTML menyusun kerangka halaman memakai tag berpasangan seperti `<header>...</header>` dan `<main>...</main>`. Tag semantik memberi tahu browser maupun screen reader peran tiap bagian halaman (kepala halaman, konten utama, kaki halaman).',
        codeFilename: 'struktur_halaman.html',
        codeExample: `<header class="top-bar">
  <h1>Portal Belajar ExCode</h1>
</header>
<main id="konten">
  <p>Selamat datang di kelas markup web.</p>
</main>`,
        keyPoints: [
          'Tag pembuka `<header>` selalu berpasangan dengan penutup `</header>`.',
          '`<h1>` dipakai untuk judul utama halaman (heading level 1).',
          '`<main>` menampung isi inti halaman yang unik.'
        ]
      },
      questions: [
        {
          id: 'html-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Tag mana yang berfungsi membungkus isi utama halaman pada contoh di atas?',
          hint: 'Lihat tag pembungkus paragraf `<p>`.',
          files: [
            {
              name: 'struktur_halaman.html',
              code: `<header class="top-bar">
  <h1>Portal Belajar ExCode</h1>
</header>
<main id="konten">
  <p>Selamat datang di kelas markup web.</p>
</main>`
            }
          ],
          focusLine: 4,
          options: ['<main id="konten">', '<header class="top-bar">', '<h1>', '<p>'],
          correctOptionIndex: 0,
          explanation: 'Elemen `<main>` menandai area konten utama halaman.'
        },
        {
          id: 'html-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Apa fungsi atribut `id="konten"` pada `<main id="konten">`?',
          hint: 'Atribut `id` bersifat unik di satu halaman.',
          files: [
            {
              name: 'struktur_halaman.html',
              code: `<main id="konten">
  <p>Isi halaman</p>
</main>`
            }
          ],
          focusLine: 1,
          options: [
            'Memberi pengenal unik pada elemen agar mudah ditarget CSS/JS/anchor',
            'Membuat teks otomatis menjadi huruf tebal',
            'Menghapus elemen dari tampilan browser',
            'Mengubah tag `<main>` menjadi formulir'
          ],
          correctOptionIndex: 0,
          explanation: '`id` memberi identitas unik pada satu elemen di dokumen HTML.'
        },
        {
          id: 'html-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Struktur tag penutup pada bagian header ini keliru! Klik baris yang tag penutupnya tidak cocok.',
          hint: 'Tag pembuka `<header>` harus ditutup dengan `</header>`.',
          files: [
            {
              name: 'header_bug.html',
              code: `<header>
  <h1>ExCode</h1>
</div>
<main>
  <p>Halo!</p>
</main>`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Baris 3 menulis `</div>`, padahal pembukanya adalah `<header>` sehingga seharusnya `</header>`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Form Input, Label & Required',
      subtitle: 'Menghubungkan `<label>` dan `<input>` serta validasi form HTML',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Membuat Formulir yang Rapi & Tervalidasi',
        explanation:
          'Di HTML, `<label for="email">` terhubung dengan `<input id="email">` lewat kesamaan `for` dan `id`. Menambahkan `type="email"` dan `required` membuat browser otomatis memeriksa format email dan mencegah pengiriman form kosong.',
        codeFilename: 'form_daftar.html',
        codeExample: `<form action="/daftar" method="POST">
  <label for="email">Email</label>
  <input id="email" type="email" required />
  <button type="submit">Daftar</button>
</form>`,
        keyPoints: [
          '`for` pada `<label>` harus sama persis dengan `id` pada `<input>`.',
          '`type="email"` memvalidasi format alamat email (harus ada `@`).',
          'Atribut `required` mewajibkan kolom diisi sebelum submit.'
        ]
      },
      questions: [
        {
          id: 'html-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Apa yang terjadi saat user mengklik teks label `"Email"` pada form di atas?',
          hint: 'Karena `for="email"` cocok dengan `id="email"`.',
          files: [
            {
              name: 'form_daftar.html',
              code: `<form action="/daftar" method="POST">
  <label for="email">Email</label>
  <input id="email" type="email" required />
  <button type="submit">Daftar</button>
</form>`
            }
          ],
          focusLine: 2,
          options: [
            'Kursor otomatis fokus ke kolom input email',
            'Form langsung dikirim ke `/daftar`',
            'Label terhapus dari layar',
            'Tidak terjadi apa-apa'
          ],
          correctOptionIndex: 0,
          explanation: 'Pasangan `for="email"` dan `id="email"` membuat klik pada label otomatis memfokuskan input terkait.'
        },
        {
          id: 'html-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa tombol kirim memakai `type="submit"`?',
          hint: 'Tombol berada di dalam elemen `<form>`.',
          files: [
            {
              name: 'form_daftar.html',
              code: `<form action="/daftar" method="POST">
  <button type="submit">Daftar</button>
</form>`
            }
          ],
          focusLine: 2,
          options: [
            'Untuk memicu validasi dan pengiriman data form ke `action`',
            'Untuk mengosongkan semua input',
            'Untuk membuka tab browser baru',
            'Untuk menonaktifkan form'
          ],
          correctOptionIndex: 0,
          explanation: '`type="submit"` memerintahkan form untuk memvalidasi dan mengirim data ke endpoint di `action`.'
        },
        {
          id: 'html-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Kolom password ini malah menampilkan karakter teks secara terbuka di layar! Klik baris input yang salah `type`-nya.',
          hint: 'Password seharusnya memakai `type="password"`.',
          files: [
            {
              name: 'login_bug.html',
              code: `<form>
  <label for="pass">Kata Sandi</label>
  <input id="pass" type="text" required />
  <button type="submit">Masuk</button>
</form>`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Baris 3 memakai `type="text"` sehingga kata sandi terbaca jelas. Ganti menjadi `type="password"`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Daftar Navigasi & Elemen Gambar',
      subtitle: 'Menulis link navigasi `<a href>` dan gambar aksesibel `<img alt>`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Navigasi <nav> & Gambar Aksesibel <img>',
        explanation:
          'Menu navigasi dibungkus tag `<nav>` berisi tautan `<a href="...">`. Untuk menampilkan gambar, gunakan `<img src="..." alt="..." />` di mana `alt` menjelaskan isi gambar jika gambar gagal dimuat atau dibaca pembaca layar.',
        codeFilename: 'navigasi_media.html',
        codeExample: `<nav aria-label="Menu Utama">
  <a href="#beranda">Beranda</a>
  <a href="#kelas">Kelas</a>
</nav>
<img src="/logo.png" alt="Logo ExCode" />`,
        keyPoints: [
          '`<a href="...">` menentukan alamat tujuan ketika tautan diklik.',
          '`<img src="...">` menentukan sumber gambar, bukan `href`.',
          'Atribut `alt` wajib diisi deskripsi singkat untuk aksesibilitas.'
        ]
      },
      questions: [
        {
          id: 'html-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Kapan teks di atribut `alt="Logo ExCode"` ditampilkan kepada pengguna?',
          hint: 'Pikirkan kondisi gambar gagal dimuat atau screen reader.',
          files: [
            {
              name: 'navigasi_media.html',
              code: `<img src="/logo.png" alt="Logo ExCode" />`
            }
          ],
          focusLine: 1,
          options: [
            'Saat file gambar gagal dimuat atau dibaca oleh screen reader',
            'Setiap kali mouse diarahkan ke halaman',
            'Hanya saat tombol submit diklik',
            'Saat gambar berhasil dimuat dengan ukuran penuh'
          ],
          correctOptionIndex: 0,
          explanation: 'Atribut `alt` tampil sebagai teks pengganti jika gambar error/gagal dimuat dan dibacakan oleh screen reader.'
        },
        {
          id: 'html-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Apa arti `href="#kelas"` pada `<a href="#kelas">Kelas</a>`?',
          hint: 'Tanda `#` di awal `href` merujuk ke `id` di halaman yang sama.',
          files: [
            {
              name: 'navigasi_media.html',
              code: `<a href="#kelas">Kelas</a>`
            }
          ],
          focusLine: 1,
          options: [
            'Menggulir layar ke elemen ber-id `kelas` di halaman yang sama',
            'Membuka situs eksternal kelas.com',
            'Menghapus elemen bernama kelas',
            'Mengirim request POST ke server'
          ],
          correctOptionIndex: 0,
          explanation: '`href="#id"` adalah anchor link untuk melompat ke elemen dengan `id` tersebut pada halaman saat ini.'
        },
        {
          id: 'html-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Gambar logo tidak muncul karena tag `<img>` memakai atribut `href`, bukan `src`! Klik baris bugnya.',
          hint: '`<img>` menggunakan `src="..."`.',
          files: [
            {
              name: 'media_bug.html',
              code: `<header>
  <img href="/momo.png" alt="Maskot Momo" />
  <a href="/mulai">Mulai</a>
</header>`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Tag `<img>` wajib memakai atribut `src="/momo.png"`, bukan `href`.'
        }
      ]
    }
  ],

  css: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Class Selector & Box Model Kartu',
      subtitle: 'Mengenal padding, border, margin, dan radius di CSS',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Box Model: Ruang Dalam (padding) vs Luar (margin)',
        explanation:
          'Setiap elemen HTML diperlakukan CSS seperti kotak. `padding` memberi jarak antara isi teks dan garis tepi (`border`), sedangkan `margin` memberi jarak antara kotak tersebut dengan elemen lain di luarnya.',
        codeFilename: 'kartu_profil.css',
        codeExample: `.kartu {
  background-color: #ffffff;
  border: 2px solid #e5e5e5;
  border-radius: 16px;
  padding: 20px;
}`,
        keyPoints: [
          'Selector titik (`.kartu`) menargetkan elemen dengan `class="kartu"`.',
          '`padding` menambah ruang di DALAM border; `margin` di LUAR border.',
          '`border-radius` melengkungkan sudut kotak.'
        ]
      },
      questions: [
        {
          id: 'css-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Properti mana yang memberi ruang kosong antara teks di dalam `.kartu` dan garis tepinya (`border`)?',
          hint: 'Ruang di dalam kotak.',
          files: [
            {
              name: 'kartu_profil.css',
              code: `.kartu {
  background-color: #ffffff;
  border: 2px solid #e5e5e5;
  border-radius: 16px;
  padding: 20px;
}`
            }
          ],
          focusLine: 5,
          options: ['padding: 20px;', 'border-radius: 16px;', 'border: 2px solid #e5e5e5;', 'background-color: #ffffff;'],
          correctOptionIndex: 0,
          explanation: '`padding` menciptakan jarak antara konten dalam dan `border`.'
        },
        {
          id: 'css-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Selector `.kartu` dalam CSS cocok dengan atribut HTML yang mana?',
          hint: 'Tanda titik `.` mewakili `class`, sedangkan `#` mewakili `id`.',
          files: [
            {
              name: 'kartu_profil.css',
              code: `.kartu { padding: 20px; }`
            }
          ],
          focusLine: 1,
          options: ['<div class="kartu">', '<div id="kartu">', '<kartu>', '<div name="kartu">'],
          correctOptionIndex: 0,
          explanation: 'Selector `.kartu` menarget semua elemen dengan `class="kartu"`.'
        },
        {
          id: 'css-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Warna latar belakang tidak berubah karena nilai hex lupa diawali tanda `#`! Klik baris yang salah.',
          hint: 'Warna hex selalu dimulai dengan `#` (misal `#ffffff`).',
          files: [
            {
              name: 'color_bug.css',
              code: `.kartu {
  background-color: ffffff;
  padding: 16px;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Kode warna hex `ffffff` di baris 2 wajib diawali `#` (`#ffffff`).'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Flexbox Alignment & Gap',
      subtitle: 'Menyusun item sejajar rapi dengan `display: flex`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Mengatur Tata Letak 1-Dimensi dengan Flexbox',
        explanation:
          'Dengan `display: flex` pada kontainer, elemen anak otomatis berjajar menyamping. `justify-content` mengatur perataan sumbu utama (kiri-kanan), `align-items` mengatur sumbu silang (atas-bawah), dan `gap` memberi jarak antar anak.',
        codeFilename: 'navbar_flex.css',
        codeExample: `.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}`,
        keyPoints: [
          '`display: flex` wajib dipasang di elemen pembungkus (parent).',
          '`justify-content: space-between` mendorong anak pertama ke kiri dan terakhir ke kanan.',
          '`align-items: center` menengahkan elemen secara vertikal.'
        ]
      },
      questions: [
        {
          id: 'css-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Apa efek `justify-content: space-between;` jika di dalam `.navbar` ada logo di kiri dan tombol login di kanan?',
          hint: 'Sumbu horizontal dengan ruang sisa di tengah.',
          files: [
            {
              name: 'navbar_flex.css',
              code: `.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}`
            }
          ],
          focusLine: 4,
          options: [
            'Logo menempel di ujung kiri dan tombol menempel di ujung kanan',
            'Logo dan tombol ditumpuk vertikal ke bawah',
            'Keduanya menumpuk di tengah tanpa jarak',
            'Tombol disembunyikan dari layar'
          ],
          correctOptionIndex: 0,
          explanation: '`space-between` membagi seluruh ruang kosong ke antara item-item anak.'
        },
        {
          id: 'css-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Properti mana yang membuat logo dan tombol sejajar rata tengah secara vertikal?',
          hint: 'Perataan sumbu silang (cross axis).',
          files: [
            {
              name: 'navbar_flex.css',
              code: `.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}`
            }
          ],
          focusLine: 3,
          options: ['align-items: center;', 'display: flex;', 'justify-content: space-between;', 'gap: 12px;'],
          correctOptionIndex: 0,
          explanation: '`align-items: center` menyejajarkan anak-anak flex tepat di tengah sumbu vertikal.'
        },
        {
          id: 'css-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Aturan `.navbar` ini error/tidak berlaku karena ada properti yang lupa tanda titik dua `:`! Klik baris yang salah.',
          hint: 'Format CSS adalah `properti: nilai;`.',
          files: [
            {
              name: 'flex_bug.css',
              code: `.navbar {
  display: flex;
  align-items center;
  gap: 12px;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Baris 3 menulis `align-items center;` tanpa tanda `:`. Seharusnya `align-items: center;`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'CSS Grid & Efek Hover Tombol',
      subtitle: 'Membuat layout 2 kolom dengan Grid dan pseudo-class `:hover`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'CSS Grid & Interaksi :hover',
        explanation:
          'CSS Grid memudahkan pembuatan kisi baris & kolom lewat `grid-template-columns: repeat(2, 1fr)`. Sementara pseudo-class `:hover` aktif hanya ketika kursor mouse berada di atas elemen tersebut.',
        codeFilename: 'galeri_grid.css',
        codeExample: `.galeri {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
.tombol:hover {
  transform: translateY(-2px);
}`,
        keyPoints: [
          '`1fr` artinya 1 bagian pecahan dari ruang lebar yang tersedia.',
          '`repeat(2, 1fr)` membuat 2 kolom sama lebar secara otomatis.',
          '`:hover` membuat elemen terasa interaktif saat disentuh kursor.'
        ]
      },
      questions: [
        {
          id: 'css-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Jika di dalam `.galeri` ada 4 kartu, bagaimana susunan tampilannya dengan `repeat(2, 1fr)`?',
          hint: '2 kolom sama lebar.',
          files: [
            {
              name: 'galeri_grid.css',
              code: `.galeri {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}`
            }
          ],
          focusLine: 3,
          options: ['2 baris × 2 kolom sama lebar', '4 kolom dalam 1 baris', '1 kolom ke bawah 4 baris', 'Semua kartu menumpuk'],
          correctOptionIndex: 0,
          explanation: 'Karena diset 2 kolom (`repeat(2, 1fr)`), 4 kartu otomatis tersusun menjadi 2 baris × 2 kolom.'
        },
        {
          id: 'css-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Apa arti `transform: translateY(-2px);` saat `.tombol:hover` aktif?',
          hint: 'Sumbu Y negatif di layar mengarah ke atas.',
          files: [
            {
              name: 'galeri_grid.css',
              code: `.tombol:hover {
  transform: translateY(-2px);
}`
            }
          ],
          focusLine: 2,
          options: [
            'Tombol bergeser naik 2px saat kursor berada di atasnya',
            'Tombol bergeser turun 2px secara permanen',
            'Lebar tombol mengecil 2px',
            'Warna tombol berubah transparan'
          ],
          correctOptionIndex: 0,
          explanation: '`translateY(-2px)` menggeser elemen ke atas sejauh 2px saat di-hover.'
        },
        {
          id: 'css-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Jarak antar kolom grid tidak muncul karena nilai `gap` memakai satuan yang tidak valid! Klik baris yang salah.',
          hint: 'Gunakan satuan CSS valid seperti `px` atau `rem`.',
          files: [
            {
              name: 'grid_bug.css',
              code: `.galeri {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16xp;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 4,
          explanation: 'Baris 4 typo `16xp` (seharusnya `16px`), sehingga browser mengabaikan properti `gap`.'
        }
      ]
    }
  ],

  go: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Short Variable := & Hitung Ongkir',
      subtitle: 'Mengenal deklarasi singkat `:=` dan aturan tipe statis di Go',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Deklarasi Variabel Singkat := di Go',
        explanation:
          'Go adalah bahasa bertipe statis yang cepat dan ringkas. Di dalam fungsi `func main()`, kamu bisa membuat variabel baru sekaligus mengisinya memakai `:=` tanpa menulis `var` atau tipe datanya secara manual.',
        codeFilename: 'hitung_ongkir.go',
        codeExample: `package main
import "fmt"
func main() {
  jarakKm := 5
  tarif := 3000
  ongkir := jarakKm * tarif
  fmt.Println("Ongkir:", ongkir)
}`,
        keyPoints: [
          '`:=` dipakai hanya saat PERTAMA kali membuat variabel baru di dalam fungsi.',
          'Untuk mengubah nilai variabel yang sudah ada, gunakan `=` biasa.',
          'Go tidak mengizinkan variabel lokal dibuat tetapi tidak pernah dipakai.'
        ]
      },
      questions: [
        {
          id: 'go-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai `ongkir` yang dicetak oleh `fmt.Println("Ongkir:", ongkir)`?',
          hint: '5 * 3000.',
          files: [
            {
              name: 'hitung_ongkir.go',
              code: `package main
import "fmt"
func main() {
  jarakKm := 5
  tarif := 3000
  ongkir := jarakKm * tarif
  fmt.Println("Ongkir:", ongkir)
}`
            }
          ],
          focusLine: 6,
          options: ['15000', '8000', '3000', '5'],
          correctOptionIndex: 0,
          explanation: '5 * 3000 = 15000.'
        },
        {
          id: 'go-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Kapan kita memakai `=` biasa alih-alih `:=` di Go?',
          hint: 'Bedakan deklarasi baru vs pengisian ulang variabel.',
          files: [
            {
              name: 're_assign.go',
              code: `ongkir := 15000
ongkir = 18000`
            }
          ],
          focusLine: 2,
          options: [
            'Saat mengubah nilai variabel yang sudah dideklarasikan sebelumnya',
            'Saat membuat variabel baru pertama kali',
            'Saat mengimpor paket `fmt`',
            'Setiap kali menggunakan tipe `int`'
          ],
          correctOptionIndex: 0,
          explanation: '`:=` untuk deklarasi variabel baru, sedangkan `=` untuk meng-update variabel yang sudah ada.'
        },
        {
          id: 'go-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler Go menolak kode ini (`no new variables on left side of :=`)! Klik baris yang salah memakai `:=` lagi.',
          hint: 'Variabel `total` sudah dideklarasikan sebelumnya.',
          files: [
            {
              name: 'bug_assign.go',
              code: `func main() {
  total := 10000
  total := 20000
  println(total)
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `total` sudah ada sehingga memakai `:=` lagi dilarang oleh Go. Ganti menjadi `total = 20000`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Cek Stok Gudang & Zero Value',
      subtitle: 'Percabangan `if` tanpa tanda kurung & nilai default Go',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Percabangan if Gaya Go (Tanpa Kurung)',
        explanation:
          'Di Go, kondisi `if` ditulis tanpa tanda kurung `(...)`, tetapi kurung kurawal `{ ... }` WAJIB ada dan kurung buka `{` harus berada di baris yang sama dengan `if`. Selain itu, variabel tanpa nilai awal otomatis memiliki *zero value* (`0` untuk `int`, `""` untuk `string`, `false` untuk `bool`).',
        codeFilename: 'cek_stok.go',
        codeExample: `stok := 4
status := "Aman"
if stok <= 5 {
  status = "Hampir Habis"
}
fmt.Println(status)`,
        keyPoints: [
          'Penulisan Go: `if stok <= 5 {` (tanpa tanda kurung mengelilingi kondisi).',
          'Zero value: `var n int` bernilai `0`, `var ok bool` bernilai `false`.',
          'Kondisi `if` di Go wajib menghasilkan `bool` (bukan angka `1`/`0`).'
        ]
      },
      questions: [
        {
          id: 'go-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `stok := 8`, nilai `status` apa yang dicetak oleh `fmt.Println(status)`?',
          hint: 'Apakah `8 <= 5` bernilai benar?',
          files: [
            {
              name: 'cek_stok.go',
              code: `stok := 8
status := "Aman"
if stok <= 5 {
  status = "Hampir Habis"
}
fmt.Println(status)`
            }
          ],
          focusLine: 3,
          options: ['Aman', 'Hampir Habis', '"" (string kosong)', 'Error'],
          correctOptionIndex: 0,
          explanation: 'Karena 8 tidak `<= 5`, blok `if` dilewati sehingga `status` tetap `"Aman"`.'
        },
        {
          id: 'go-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Apa nilai awal (zero value) dari `var jumlah int` di Go sebelum diisi angka apa pun?',
          hint: 'Go selalu menginisialisasi memori dengan zero value yang aman.',
          files: [
            {
              name: 'zero.go',
              code: `var jumlah int
fmt.Println(jumlah)`
            }
          ],
          focusLine: 1,
          options: ['0', 'nil', 'undefined', 'NaN'],
          correctOptionIndex: 0,
          explanation: 'Zero value untuk tipe numerik `int` di Go adalah `0`.'
        },
        {
          id: 'go-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler Go menolak kondisi `if stok` karena tipe `int` tidak bisa dipakai langsung sebagai `bool`! Klik baris bugnya.',
          hint: 'Di Go, kondisi `if` harus perbandingan boolean seperti `stok > 0`.',
          files: [
            {
              name: 'if_bug.go',
              code: `func cek(stok int) bool {
  if stok {
    return true
  }
  return false
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Baris 2 (`if stok`) tidak valid di Go karena `stok` bertipe `int`, bukan `bool`. Ubah menjadi `if stok > 0`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Slice, Range Loop & Fungsi Go',
      subtitle: 'Menjumlahkan slice `[]int` dengan `for _, nilai := range`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Menelusuri Slice dengan for range di Go',
        explanation:
          'Go memakai *slice* (`[]int`) untuk daftar data dinamis, dan loop `for idx, val := range data` untuk menelusurinya. Jika indeks `idx` tidak dipakai, ganti dengan garis bawah `_` (blank identifier) agar compiler Go tidak protes variabel tidak terpakai.',
        codeFilename: 'rekap_omzet.go',
        codeExample: `func totalOmzet(hari []int) int {
  total := 0
  for _, nilai := range hari {
    total += nilai
  }
  return total
}`,
        keyPoints: [
          '`range hari` menghasilkan dua hal: indeks dan nilai elemen.',
          'Garis bawah `_` mengabaikan nilai indeks agar compiler Go tetap senang.',
          'Tipe return ditulis setelah parameter fungsi, contoh: `) int {`.'
        ]
      },
      questions: [
        {
          id: 'go-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan ketika `totalOmzet([]int{50000, 75000, 25000})` dipanggil?',
          hint: 'Jumlahkan ketiga angka di dalam slice.',
          files: [
            {
              name: 'rekap_omzet.go',
              code: `func totalOmzet(hari []int) int {
  total := 0
  for _, nilai := range hari {
    total += nilai
  }
  return total
}`
            }
          ],
          focusLine: 6,
          options: ['150000', '125000', '75000', '3'],
          correctOptionIndex: 0,
          explanation: '50000 + 75000 + 25000 = 150000.'
        },
        {
          id: 'go-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa pada `for _, nilai := range hari` digunakan tanda `_` di posisi pertama?',
          hint: 'Ingat aturan ketat Go soal variabel tidak terpakai.',
          files: [
            {
              name: 'rekap_omzet.go',
              code: `for _, nilai := range hari {
  total += nilai
}`
            }
          ],
          focusLine: 1,
          options: [
            'Untuk mengabaikan indeks karena tidak digunakan di dalam loop',
            'Untuk membalik urutan loop dari belakang',
            'Untuk mengubah tipe slice menjadi string',
            'Untuk menghentikan loop lebih cepat'
          ],
          correctOptionIndex: 0,
          explanation: '`_` adalah blank identifier untuk membuang nilai indeks dari `range` tanpa memicu error unused variable.'
        },
        {
          id: 'go-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Fungsi ini gagal compile (`missing return`) karena lupa mengembalikan `total`! Klik baris penutup fungsi atau tempat return yang hilang.',
          hint: 'Cek apa yang ada di dalam `totalOmzet` sebelum `}` penutup.',
          files: [
            {
              name: 'return_bug.go',
              code: `func totalOmzet(hari []int) int {
  total := 0
  for _, nilai := range hari {
    total += nilai
  }
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 5,
          explanation: 'Sebelum kurung tutup `}` di baris 5, fungsi bertipe return `int` wajib menulis `return total`.'
        }
      ]
    }
  ],

  java: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Tipe Primitif & System.out Java',
      subtitle: 'Menulis variabel bertipe eksplisit di dalam class Java',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Deklarasi Tipe Eksplisit & Method main di Java',
        explanation:
          'Di Java, seluruh kode berada di dalam `class` dan program mulai berjalan dari `public static void main(String[] args)`. Setiap variabel wajib menyebutkan tipe datanya di depan nama variabel (seperti `int`, `double`, `String`).',
        codeFilename: 'TiketBioskop.java',
        codeExample: `public class TiketBioskop {
  public static void main(String[] args) {
    int hargaTiket = 40000;
    int jumlah = 2;
    int total = hargaTiket * jumlah;
    System.out.println("Total: " + total);
  }
}`,
        keyPoints: [
          'Tipe `String` diawali huruf kapital `S`, sedangkan `int` dan `boolean` huruf kecil.',
          '`System.out.println(...)` mencetak teks dan berpindah ke baris baru.',
          'Nama file Java umumnya sama persis dengan nama `public class`-nya.'
        ]
      },
      questions: [
        {
          id: 'java-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Teks apa yang dicetak oleh `System.out.println("Total: " + total);`?',
          hint: '40000 * 2.',
          files: [
            {
              name: 'TiketBioskop.java',
              code: `int hargaTiket = 40000;
int jumlah = 2;
int total = hargaTiket * jumlah;
System.out.println("Total: " + total);`
            }
          ],
          focusLine: 4,
          options: ['Total: 80000', 'Total: 40002', '80000', 'Total: 40000'],
          correctOptionIndex: 0,
          explanation: '40000 * 2 = 80000, lalu digabung dengan `"Total: "` menjadi `Total: 80000`.'
        },
        {
          id: 'java-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Dari method manakah JVM (Java Virtual Machine) pertama kali menjalankan program Java?',
          hint: 'Lihat signature method utama di `TiketBioskop.java`.',
          files: [
            {
              name: 'TiketBioskop.java',
              code: `public class TiketBioskop {
  public static void main(String[] args) { }
}`
            }
          ],
          focusLine: 2,
          options: [
            'public static void main(String[] args)',
            'public class TiketBioskop',
            'System.out.println',
            'int total'
          ],
          correctOptionIndex: 0,
          explanation: 'Titik masuk (entry point) standar aplikasi Java selalu `public static void main(String[] args)`.'
        },
        {
          id: 'java-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler Java menolak kode ini (`incompatible types: String cannot be converted to int`)! Klik baris yang salah tipe.',
          hint: 'Periksa nilai yang dimasukkan ke `int jumlah`.',
          files: [
            {
              name: 'TiketBug.java',
              code: `int harga = 40000;
int jumlah = "2";
int total = harga * jumlah;
System.out.println(total);`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Di baris 2, `"2"` adalah `String` (pakai tanda kutip), padahal tipe variabelnya `int`. Hapus kutipnya menjadi `2`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Kondisi Kategori Usia Java',
      subtitle: 'Percabangan `if / else` dan perbandingan `String` yang aman',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Percabangan Kondisi & Aturan .equals() di Java',
        explanation:
          'Percabangan angka di Java memakai `<`, `<=`, `==`, `>=`. Namun hati-hati untuk `String`: membandingkan teks di Java harus memakai `.equals("teks")`, bukan `==`!',
        codeFilename: 'KategoriUsia.java',
        codeExample: `int umur = 15;
String kategori = "Dewasa";
if (umur < 17) {
  kategori = "Pelajar";
}
System.out.println(kategori);`,
        keyPoints: [
          'Kondisi `if (umur < 17)` wajib diapit tanda kurung `(...)`.',
          'Gunakan `==` hanya untuk tipe primitif (`int`, `boolean`, `double`).',
          'Untuk membandingkan `String`, selalu pakai `.equals(...)`.'
        ]
      },
      questions: [
        {
          id: 'java-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `umur = 17`, teks apa yang dicetak oleh `System.out.println(kategori);`?',
          hint: 'Apakah `17 < 17` bernilai `true` atau `false`?',
          files: [
            {
              name: 'KategoriUsia.java',
              code: `int umur = 17;
String kategori = "Dewasa";
if (umur < 17) {
  kategori = "Pelajar";
}
System.out.println(kategori);`
            }
          ],
          focusLine: 3,
          options: ['Dewasa', 'Pelajar', '17', 'null'],
          correctOptionIndex: 0,
          explanation: 'Kondisi `17 < 17` bernilai `false`, sehingga blok `if` tidak berjalan dan `kategori` tetap `"Dewasa"`.'
        },
        {
          id: 'java-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Cara terbaik membandingkan apakah `String tipe` bernilai `"VIP"` di Java adalah?',
          hint: 'Hindari `==` untuk objek `String`.',
          files: [
            {
              name: 'VIP.java',
              code: `String tipe = "VIP";`
            }
          ],
          focusLine: 1,
          options: ['"VIP".equals(tipe)', 'tipe === "VIP"', 'tipe = "VIP"', 'tipe == "VIP"'],
          correctOptionIndex: 0,
          explanation: '`.equals()` membandingkan isi teks `String`, dan `"VIP".equals(tipe)` juga aman jika `tipe` bernilai `null`.'
        },
        {
          id: 'java-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Method ini membandingkan dua `String` memakai `==` padahal seharusnya memakai `.equals()`! Klik baris yang tidak aman.',
          hint: 'Periksa baris `if` pada `cekKode`.',
          files: [
            {
              name: 'KodeBug.java',
              code: `static boolean cekKode(String input) {
  String kode = new String("JAVA10");
  if (input == kode) {
    return true;
  }
  return false;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `input == kode` membandingkan alamat memori objek, bukan isi teks. Seharusnya `kode.equals(input)`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Enhanced For-Loop & Method Java',
      subtitle: 'Menelusuri array dengan `for (int n : nilai)`',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Enhanced For-Loop & Method Bertipe Return di Java',
        explanation:
          'Java menyediakan *enhanced for-loop* (`for (int n : nilai)`) untuk membaca setiap elemen array tanpa mengelola indeks `i` secara manual. Jika method mendeklarasikan return `static int`, method tersebut wajib mengembalikan angka `int`.',
        codeFilename: 'HitungNilai.java',
        codeExample: `static int jumlahkan(int[] nilai) {
  int total = 0;
  for (int n : nilai) {
    total += n;
  }
  return total;
}`,
        keyPoints: [
          '`int[] nilai` artinya array berisi bilangan bulat `int`.',
          'Tanda titik dua `:` pada `for (int n : nilai)` dibaca "untuk setiap n di dalam nilai".',
          'Return type (`int`) harus cocok dengan nilai pada `return`.'
        ]
      },
      questions: [
        {
          id: 'java-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa hasil pemanggilan `jumlahkan(new int[]{80, 90, 70})`?',
          hint: '80 + 90 + 70.',
          files: [
            {
              name: 'HitungNilai.java',
              code: `static int jumlahkan(int[] nilai) {
  int total = 0;
  for (int n : nilai) {
    total += n;
  }
  return total;
}`
            }
          ],
          focusLine: 6,
          options: ['240', '170', '80', '3'],
          correctOptionIndex: 0,
          explanation: '80 + 90 + 70 = 240.'
        },
        {
          id: 'java-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Apa arti kata kunci `void` jika method ditulis `static void cetak() { ... }`?',
          hint: 'Bandingkan dengan `static int jumlahkan(...)`.',
          files: [
            {
              name: 'VoidCheck.java',
              code: `static void cetak(String s) {
  System.out.println(s);
}`
            }
          ],
          focusLine: 1,
          options: [
            'Method tersebut tidak mengembalikan nilai (tidak butuh return nilai)',
            'Method tidak boleh menerima parameter',
            'Method berjalan paralel otomatis',
            'Method hanya boleh dijalankan sekali'
          ],
          correctOptionIndex: 0,
          explanation: '`void` berarti method hanya melakukan aksi tanpa mengembalikan nilai.'
        },
        {
          id: 'java-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Loop klasik ini memicu `ArrayIndexOutOfBoundsException` di putaran terakhir! Klik baris penyebabnya.',
          hint: 'Indeks array terakhir adalah `nilai.length - 1`.',
          files: [
            {
              name: 'ArrayBug.java',
              code: `static int jumlahkan(int[] nilai) {
  int total = 0;
  for (int i = 0; i <= nilai.length; i++) {
    total += nilai[i];
  }
  return total;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `i <= nilai.length` mengakses indeks `nilai.length` yang di luar batas. Gunakan `i < nilai.length`.'
        }
      ]
    }
  ],

  cpp: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Variabel int/double & std::cout C++',
      subtitle: 'Menghitung angka dan memahami pembagian integer di C++',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Tipe Numerik & Output std::cout di C++',
        explanation:
          'Di C++, variabel angka bulat memakai `int` sedangkan desimal memakai `double`. Output dicetak ke layar dengan `std::cout << nilai << std::endl;`. Perhatikan juga urutan pembagian: `int / int` akan membuang angka desimal!',
        codeFilename: 'konversi_suhu.cpp',
        codeExample: `#include <iostream>
int main() {
  int celcius = 25;
  int fahrenheit = (celcius * 9) / 5 + 32;
  std::cout << "F: " << fahrenheit << std::endl;
  return 0;
}`,
        keyPoints: [
          'C++ mengeksekusi operasi di dalam tanda kurung `(...)` terlebih dahulu.',
          'Pembagian dua `int` (mis. `5 / 2`) menghasilkan `2`, bukan `2.5`.',
          'Gunakan `double` (mis. `5.0 / 2`) jika butuh hasil pecahan.'
        ]
      },
      questions: [
        {
          id: 'cpp-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai `fahrenheit` yang dicetak untuk `celcius = 25`?',
          hint: '(25 * 9) = 225, dibagi 5 = 45, lalu + 32.',
          files: [
            {
              name: 'konversi_suhu.cpp',
              code: `int celcius = 25;
int fahrenheit = (celcius * 9) / 5 + 32;`
            }
          ],
          focusLine: 2,
          options: ['77', '72', '57', '45'],
          correctOptionIndex: 0,
          explanation: '(25 * 9) / 5 + 32 = 45 + 32 = 77.'
        },
        {
          id: 'cpp-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai `double x = 7 / 2;` di C++?',
          hint: 'Kedua angka (`7` dan `2`) adalah literal `int`!',
          files: [
            {
              name: 'div_test.cpp',
              code: `double x = 7 / 2;`
            }
          ],
          focusLine: 1,
          options: ['3 (atau 3.0)', '3.5', '4', 'Error compile'],
          correctOptionIndex: 0,
          explanation: 'Karena `7` dan `2` bertipe `int`, pembagian dilakukan secara integer (`3`) sebelum disimpan ke `double`.'
        },
        {
          id: 'cpp-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Program menghitung rata-rata desimal ini malah membuang angka di belakang koma karena pembagian `int / int`! Klik baris yang salah.',
          hint: 'Lihat baris pembagian `total / jumlah`.',
          files: [
            {
              name: 'rata_bug.cpp',
              code: `int total = 7;
int jumlah = 2;
double rata = total / jumlah;
std::cout << rata << std::endl;`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: '`total / jumlah` bertipe `int / int` menghasilkan `3`. Cast salah satu ke double: `static_cast<double>(total) / jumlah`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Operator Logika && dan || Beasiswa C++',
      subtitle: 'Menggabungkan syarat kondisi dengan `&&` dan `||`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Gerbang Logika && (DAN) dan || (ATAU) di C++',
        explanation:
          'Saat mengecek dua kondisi sekaligus, `&&` mewajibkan keduanya benar, sedangkan `||` cukup salah satu saja yang benar. Tipe `bool` di C++ bernilai `true` (1) atau `false` (0).',
        codeFilename: 'cek_beasiswa.cpp',
        codeExample: `int nilai = 88;
int hadir = 95;
bool lolos = false;
if (nilai >= 85 && hadir >= 90) {
  lolos = true;
}`,
        keyPoints: [
          '`A && B` hanya `true` jika A dan B sama-sama `true`.',
          '`A || B` bernilai `true` jika minimal salah satu benar.',
          'Operator `!` membalik kondisi (`!false` menjadi `true`).'
        ]
      },
      questions: [
        {
          id: 'cpp-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `nilai = 90` tetapi `hadir = 80`, berapa nilai akhir `lolos`?',
          hint: 'Syarat `&&` mewajibkan kedua kondisi terpenuhi.',
          files: [
            {
              name: 'cek_beasiswa.cpp',
              code: `int nilai = 90;
int hadir = 80;
bool lolos = false;
if (nilai >= 85 && hadir >= 90) {
  lolos = true;
}`
            }
          ],
          focusLine: 4,
          options: ['false', 'true', '90', '80'],
          correctOptionIndex: 0,
          explanation: '`hadir` (80) tidak `>= 90`, sehingga kondisi `&&` bernilai `false` dan `lolos` tetap `false`.'
        },
        {
          id: 'cpp-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Jika `&&` di baris `if` diganti menjadi `||`, apa hasil `lolos` untuk `nilai = 90, hadir = 80`?',
          hint: '`||` cukup salah satu syarat terpenuhi.',
          files: [
            {
              name: 'cek_beasiswa_or.cpp',
              code: `if (nilai >= 85 || hadir >= 90) {
  lolos = true;
}`
            }
          ],
          focusLine: 1,
          options: ['true', 'false', '0', 'Error'],
          correctOptionIndex: 0,
          explanation: 'Karena `nilai >= 85` bernilai `true`, operator `||` menghasilkan `true`.'
        },
        {
          id: 'cpp-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Baris `if` ini memakai `=` tunggal bukan `==`, sehingga selalu menimpa `aktif` menjadi `true`! Klik baris yang salah.',
          hint: 'Perhatikan tanda sama dengan di dalam `if (...)`.',
          files: [
            {
              name: 'assign_if.cpp',
              code: `bool aktif = false;
if (aktif = true) {
  std::cout << "Akun aktif";
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Baris 2 memakai `=` (assignment), padahal seharusnya `==` (`if (aktif == true)`).'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'std::vector & Loop Fungsi C++',
      subtitle: 'Mengolah koleksi dinamis `std::vector<int>` dengan range-based for',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Koleksi Dinamis std::vector & Range-Based Loop',
        explanation:
          'Di C++ modern, `std::vector<int>` adalah array dinamis yang aman dan fleksibel. Dengan `for (int x : data)` kita bisa menelusuri semua isi vector tanpa khawatir salah menghitung indeks.',
        codeFilename: 'jumlah_genap.cpp',
        codeExample: `#include <vector>
int jumlahGenap(const std::vector<int>& data) {
  int total = 0;
  for (int x : data) {
    if (x % 2 == 0) total += x;
  }
  return total;
}`,
        keyPoints: [
          '`x % 2 == 0` mengecek apakah sisa bagi `x` dengan 2 adalah 0 (bilangan genap).',
          '`const std::vector<int>&` meneruskan referensi tanpa menyalin seluruh vector.',
          'Range-based loop `for (int x : data)` otomatis berhenti di elemen terakhir.'
        ]
      },
      questions: [
        {
          id: 'cpp-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan `jumlahGenap({3, 4, 7, 6})`?',
          hint: 'Hanya bilangan genap (4 dan 6) yang dijumlahkan.',
          files: [
            {
              name: 'jumlah_genap.cpp',
              code: `int jumlahGenap(const std::vector<int>& data) {
  int total = 0;
  for (int x : data) {
    if (x % 2 == 0) total += x;
  }
  return total;
}`
            }
          ],
          focusLine: 4,
          options: ['10', '20', '13', '6'],
          correctOptionIndex: 0,
          explanation: '3 dan 7 ganjil (dilewati); hanya 4 + 6 = 10.'
        },
        {
          id: 'cpp-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa `x % 2 == 0` dipakai di dalam fungsi `jumlahGenap`?',
          hint: '`%` adalah operator modulo (sisa bagi).',
          files: [
            {
              name: 'jumlah_genap.cpp',
              code: `if (x % 2 == 0) total += x;`
            }
          ],
          focusLine: 1,
          options: [
            'Untuk mengecek apakah `x` habis dibagi 2 (bilangan genap)',
            'Untuk membagi `x` menjadi dua sebelum ditambah',
            'Untuk menghitung persen dari `x`',
            'Untuk menghentikan loop ketika `x` bernilai 2'
          ],
          correctOptionIndex: 0,
          explanation: 'Modulo `% 2 == 0` bernilai true hanya untuk bilangan genap.'
        },
        {
          id: 'cpp-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Loop klasik ini membaca indeks `data[data.size()]` di luar batas vector! Klik baris bugnya.',
          hint: 'Periksa tanda `<=` di kondisi `for`.',
          files: [
            {
              name: 'vector_bug.cpp',
              code: `int sumAll(const std::vector<int>& data) {
  int total = 0;
  for (size_t i = 0; i <= data.size(); i++) {
    total += data[i];
  }
  return total;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Di baris 3, `i <= data.size()` mengakses di luar batas vector. Ubah menjadi `i < data.size()`.'
        }
      ]
    }
  ],

  blade: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Sintaks Echo {{ $var }} Blade',
      subtitle: 'Menampilkan variabel PHP di template Laravel Blade dengan aman',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Menampilkan Data dengan {{ $variabel }} di Blade',
        explanation:
          'Laravel Blade mempermudah penulisan tampilan HTML dinamis. Cukup tulis `{{ $nama }}` untuk mencetak isi variabel PHP. Blade otomatis men-escape tag HTML berbahaya (proteksi XSS) di dalam `{{ ... }}`.',
        codeFilename: 'profil.blade.php',
        codeExample: `<section class="card">
  <h1>Halo, {{ $namaPengguna }}</h1>
  <p>Poin Belajar: {{ $poin }}</p>
</section>`,
        keyPoints: [
          '`{{ $var }}` setara dengan `htmlspecialchars($var)` — aman dari injeksi script.',
          'Kamu bisa memadukan tag HTML biasa dengan kurung kurawal ganda Blade.',
          'Variabel `$namaPengguna` dikirim dari Controller Laravel ke file `.blade.php`.'
        ]
      },
      questions: [
        {
          id: 'blade-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `$namaPengguna = "Rafi"` dan `$poin = 120`, apa teks yang tampil di tag `<h1>`?',
          hint: '`{{ $namaPengguna }}` diganti dengan isi variabelnya.',
          files: [
            {
              name: 'profil.blade.php',
              code: `<section class="card">
  <h1>Halo, {{ $namaPengguna }}</h1>
  <p>Poin Belajar: {{ $poin }}</p>
</section>`
            }
          ],
          focusLine: 2,
          options: ['Halo, Rafi', 'Halo, {{ $namaPengguna }}', 'Halo, 120', 'Rafi 120'],
          correctOptionIndex: 0,
          explanation: 'Blade mengganti `{{ $namaPengguna }}` dengan nilai `"Rafi"`, menghasilkan `Halo, Rafi`.'
        },
        {
          id: 'blade-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Apa keunggulan `{{ $komentar }}` dibanding `{!! $komentar !!}` untuk input dari user?',
          hint: 'Ingat keamanan terhadap `<script>` (XSS).',
          files: [
            {
              name: 'xss_info.blade.php',
              code: `<p>{{ $komentar }}</p>`
            }
          ],
          focusLine: 1,
          options: [
            '`{{ }}` otomatis men-escape tag HTML berbahaya sehingga mencegah XSS',
            '`{{ }}` membuat teks menjadi huruf kapital semua',
            '`{{ }}` mengeksekusi kode JavaScript dari input user',
            'Tidak ada perbedaan sama sekali'
          ],
          correctOptionIndex: 0,
          explanation: '`{{ ... }}` mengubah karakter seperti `<` dan `>` menjadi entitas HTML yang aman.'
        },
        {
          id: 'blade-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Variabel `$poin` tidak tercetak karena kurang satu kurung kurawal di sisi penutup! Klik baris yang salah sintaks.',
          hint: 'Blade echo butuh `{{` dan `}}`.',
          files: [
            {
              name: 'echo_bug.blade.php',
              code: `<div class="card">
  <h1>{{ $judul }}</h1>
  <p>Total Poin: {{ $poin }</p>
</div>`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Baris 3 menulis `{{ $poin }` (kurang satu `}`), seharusnya `{{ $poin }}`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Direktif @if / @else Status Akun',
      subtitle: 'Menampilkan elemen HTML secara kondisional dengan direktif `@if`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Percabangan Tampilan dengan @if, @else, @endif',
        explanation:
          'Blade menyediakan direktif diawali `@` seperti `@if(...)`, `@else`, dan `@endif` sehingga kita tidak perlu menulis `<?php if (...): ?>` berulang-ulang di dalam HTML.',
        codeFilename: 'status_akun.blade.php',
        codeExample: `@if($isVerified)
  <span class="badge-green">Akun Terverifikasi</span>
@else
  <span class="badge-gray">Menunggu Verifikasi</span>
@endif`,
        keyPoints: [
          'Setiap `@if(...)` wajib ditutup dengan `@endif`.',
          'Cabang `@else` tampil bila kondisi di `@if` bernilai `false`.',
          'Ada juga direktif tambahan seperti `@elseif` dan `@auth` untuk user yang login.'
        ]
      },
      questions: [
        {
          id: 'blade-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `$isVerified = false`, elemen mana yang dirender ke HTML?',
          hint: 'Karena kondisi `@if($isVerified)` bernilai salah.',
          files: [
            {
              name: 'status_akun.blade.php',
              code: `@if($isVerified)
  <span class="badge-green">Akun Terverifikasi</span>
@else
  <span class="badge-gray">Menunggu Verifikasi</span>
@endif`
            }
          ],
          focusLine: 3,
          options: [
            '<span class="badge-gray">Menunggu Verifikasi</span>',
            '<span class="badge-green">Akun Terverifikasi</span>',
            'Keduanya tampil bersamaan',
            'Tidak ada yang tampil'
          ],
          correctOptionIndex: 0,
          explanation: 'Saat `$isVerified` adalah `false`, Blade merender bagian di bawah `@else`.'
        },
        {
          id: 'blade-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Direktif apa yang wajib menutup sebuah blok `@if(...)` di Laravel Blade?',
          hint: 'Lihat baris terakhir contoh di atas.',
          files: [
            {
              name: 'status_akun.blade.php',
              code: `@if($ok)
  <p>OK</p>
@endif`
            }
          ],
          focusLine: 3,
          options: ['@endif', '@end', '}', '@endforeach'],
          correctOptionIndex: 0,
          explanation: 'Setiap `@if` di Blade harus ditutup dengan `@endif`.'
        },
        {
          id: 'blade-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Template ini memicu error sintaks Blade karena direktif penutupnya salah jenis! Klik baris yang salah.',
          hint: 'Lihat direktif penutup di baris terakhir.',
          files: [
            {
              name: 'blade_if_bug.blade.php',
              code: `@if($isPremium)
  <span>Member Pro</span>
@else
  <span>Member Gratis</span>
@endforeach`
            }
          ],
          bugFileIndex: 0,
          bugLine: 5,
          explanation: 'Blok `@if` di baris 5 ditutup dengan `@endforeach` (untuk loop), seharusnya `@endif`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Loop @forelse & Blok @empty Blade',
      subtitle: 'Merender daftar data sekaligus tampilan kosong dengan rapi',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Perulangan Pintar @forelse ... @empty ... @endforelse',
        explanation:
          'Selain `@foreach`, Blade punya `@forelse($list as $item)` yang sangat praktis: jika `$list` ada isinya, bagian atas diulang; jika `$list` kosong, bagian `@empty` otomatis ditampilkan!',
        codeFilename: 'daftar_produk.blade.php',
        codeExample: `@forelse($produks as $item)
  <div class="row">{{ $item->nama }}</div>
@empty
  <p>Belum ada produk tersedia.</p>
@endforelse`,
        keyPoints: [
          '`@forelse` menggabungkan `@if(count > 0)` dan `@foreach` dalam satu blok.',
          'Jika array punya 3 item, HTML di antara `@forelse` dan `@empty` diulang 3 kali.',
          'Jangan lupa menutup blok dengan `@endforelse`.'
        ]
      },
      questions: [
        {
          id: 'blade-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `$produks` berisi 2 item, berapa banyak `<div class="row">` yang dirender?',
          hint: 'Blok di atas `@empty` diulang sejumlah elemen `$produks`.',
          files: [
            {
              name: 'daftar_produk.blade.php',
              code: `@forelse($produks as $item)
  <div class="row">{{ $item->nama }}</div>
@empty
  <p>Belum ada produk tersedia.</p>
@endforelse`
            }
          ],
          focusLine: 2,
          options: ['2 buah <div class="row">', '1 buah <p>Belum ada produk tersedia.</p>', '0 elemen', '3 buah <div>'],
          correctOptionIndex: 0,
          explanation: 'Karena `$produks` tidak kosong (2 item), Blade merender `<div class="row">` sebanyak 2 kali.'
        },
        {
          id: 'blade-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Kapan tag `<p>Belum ada produk tersedia.</p>` ditampilkan ke pengguna?',
          hint: 'Cek peran direktif `@empty`.',
          files: [
            {
              name: 'daftar_produk.blade.php',
              code: `@forelse($produks as $item)
  <div class="row">{{ $item->nama }}</div>
@empty
  <p>Belum ada produk tersedia.</p>
@endforelse`
            }
          ],
          focusLine: 3,
          options: [
            'Ketika `$produks` kosong (0 item)',
            'Di akhir setiap item produk',
            'Hanya saat terjadi error database',
            'Saat `$produks` berisi lebih dari 10 item'
          ],
          correctOptionIndex: 0,
          explanation: 'Blok `@empty` hanya dirender bila koleksi `$produks` kosong.'
        },
        {
          id: 'blade-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Blok `@forelse` ini ditutup dengan direktif penutup yang keliru! Klik baris yang salah.',
          hint: '`@forelse` harus ditutup dengan `@endforelse`.',
          files: [
            {
              name: 'forelse_bug.blade.php',
              code: `@forelse($produks as $item)
  <li>{{ $item->nama }}</li>
@empty
  <li>Kosong</li>
@endforeach`
            }
          ],
          bugFileIndex: 0,
          bugLine: 5,
          explanation: 'Baris 5 menutup `@forelse` dengan `@endforeach`, seharusnya `@endforelse`.'
        }
      ]
    }
  ],

  ruby: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'Variabel & String Interpolation #{} Ruby',
      subtitle: 'Menulis perhitungan singkat dan menyisipkan nilai ke string Ruby',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Sintaks Bersih & String Interpolation #{...} di Ruby',
        explanation:
          'Ruby terkenal sangat ekspresif dan bersih: tidak butuh titik koma `;` maupun kata kunci `let`/`var`. Untuk menyisipkan variabel ke dalam string berpetik ganda `"..."`, gunakan `#{variabel}`.',
        codeFilename: 'struk_kopi.rb',
        codeExample: `harga_latte = 28000
jumlah = 2
total = harga_latte * jumlah
puts "Total Kopi: #{total}"`,
        keyPoints: [
          '`#{total}` hanya dievaluasi di dalam petik ganda `"..."`, bukan petik tunggal `\'...\'`.',
          '`puts` mencetak teks ke terminal diikuti baris baru.',
          'Penamaan variabel Ruby memakai `snake_case`.'
        ]
      },
      questions: [
        {
          id: 'rb-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Apa output yang dicetak `puts "Total Kopi: #{total}"`?',
          hint: '28000 * 2.',
          files: [
            {
              name: 'struk_kopi.rb',
              code: `harga_latte = 28000
jumlah = 2
total = harga_latte * jumlah
puts "Total Kopi: #{total}"`
            }
          ],
          focusLine: 4,
          options: ['Total Kopi: 56000', 'Total Kopi: #{total}', 'Total Kopi: 28000', '56000'],
          correctOptionIndex: 0,
          explanation: '28000 * 2 = 56000, lalu `#{total}` menyisipkannya menjadi `Total Kopi: 56000`.'
        },
        {
          id: 'rb-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Apa hasil dari `puts \'Total: #{total}\'` (memakai petik tunggal) di Ruby?',
          hint: 'Petik tunggal tidak mengevaluasi interpolasi `#{}`.',
          files: [
            {
              name: 'quote.rb',
              code: `total = 100
puts 'Total: #{total}'`
            }
          ],
          focusLine: 2,
          options: ['Total: #{total}', 'Total: 100', '100', 'Error sintaks'],
          correctOptionIndex: 0,
          explanation: 'Di Ruby, interpolasi `#{...}` hanya aktif di petik ganda `"..."`, sehingga petik tunggal mencetak teks apa adanya.'
        },
        {
          id: 'rb-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Output malah mencetak teks literal `#{total}` karena salah jenis tanda petik! Klik baris bugnya.',
          hint: 'Ganti petik tunggal menjadi petik ganda `"..."`.',
          files: [
            {
              name: 'interp_bug.rb',
              code: `harga = 15000
total = harga * 2
puts 'Bayar: #{total}'`
            }
          ],
          bugFileIndex: 0,
          bugLine: 3,
          explanation: 'Baris 3 memakai petik tunggal `\'...\'` sehingga `#{total}` tidak diproses. Seharusnya `"Bayar: #{total}"`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Kondisi if / elsif / unless Ruby',
      subtitle: 'Percabangan Ruby yang diakhiri kata kunci `end`',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Blok Kondisi if / elsif & Modifier Sejajar di Ruby',
        explanation:
          'Di Ruby, blok kondisi tidak memakai `{}` melainkan ditutup dengan `end`, dan cabang keduanya ditulis `elsif` (tanpa huruf `e`). Ruby juga mendukung bentuk pendek di satu baris seperti `diskon = 10000 if total >= 50000`.',
        codeFilename: 'cek_diskon.rb',
        codeExample: `total = 70000
diskon = 0
if total >= 50000
  diskon = 10000
end
puts total - diskon`,
        keyPoints: [
          'Setiap `if` (atau `unless` / `def`) ditutup dengan `end`.',
          'Cabang kedua di Ruby ditulis `elsif`, bukan `elif` atau `else if`.',
          '`unless kondisi` berjalan hanya jika kondisi bernilai `false` / `nil`.'
        ]
      },
      questions: [
        {
          id: 'rb-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `total = 40000`, berapa nilai yang dicetak `puts total - diskon`?',
          hint: 'Apakah `40000 >= 50000` terpenuhi?',
          files: [
            {
              name: 'cek_diskon.rb',
              code: `total = 40000
diskon = 0
if total >= 50000
  diskon = 10000
end
puts total - diskon`
            }
          ],
          focusLine: 3,
          options: ['40000', '30000', '50000', '0'],
          correctOptionIndex: 0,
          explanation: '40000 < 50000, sehingga `diskon` tetap 0 dan dicetak 40000.'
        },
        {
          id: 'rb-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Kapan pesan `"Silakan login dulu"` dicetak oleh `puts "Silakan login dulu" unless logged_in`?',
          hint: '`unless` berarti "kecuali jika / jika TIDAK".',
          files: [
            {
              name: 'unless_demo.rb',
              code: `puts "Silakan login dulu" unless logged_in`
            }
          ],
          focusLine: 1,
          options: [
            'Saat `logged_in` bernilai `false` atau `nil`',
            'Saat `logged_in` bernilai `true`',
            'Selalu dicetak setiap saat',
            'Tidak pernah dicetak'
          ],
          correctOptionIndex: 0,
          explanation: '`unless` mengeksekusi pernyataan hanya ketika kondisi bernilai falsey (`false` atau `nil`).'
        },
        {
          id: 'rb-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Kode Ruby ini error `undefined method elif` karena memakai sintaks Python di dalam Ruby! Klik baris yang salah.',
          hint: 'Ruby menggunakan `elsif`.',
          files: [
            {
              name: 'elsif_bug.rb',
              code: `skor = 80
if skor >= 90
  puts "A"
elif skor >= 75
  puts "B"
end`
            }
          ],
          bugFileIndex: 0,
          bugLine: 4,
          explanation: 'Di baris 4 tertulis `elif` (sintaks Python); di Ruby harus `elsif`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Method def & Block .each Ruby',
      subtitle: 'Menelusuri array dengan `.each` dan implicit return di Ruby',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Iterasi .each & Implicit Return di Method Ruby',
        explanation:
          'Di Ruby, perulangan array biasanya memakai method `.each do |item| ... end`. Uniknya lagi, di dalam `def`, baris terakhir yang dievaluasi otomatis menjadi nilai kembalian (*implicit return*) meski tanpa kata `return`.',
        codeFilename: 'total_kalori.rb',
        codeExample: `def hitung_kalori(daftar)
  total = 0
  daftar.each do |kal|
    total += kal
  end
  total
end`,
        keyPoints: [
          '`daftar.each do |kal|` mengisi `kal` dengan tiap elemen dari `daftar`.',
          'Ekspresi terakhir (`total`) sebelum `end` otomatis dikembalikan oleh method.',
          'Method `puts` mengembalikan `nil`, jadi jangan jadikan `puts` baris terakhir jika butuh angka.'
        ]
      },
      questions: [
        {
          id: 'rb-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan `hitung_kalori([300, 450, 250])`?',
          hint: '300 + 450 + 250.',
          files: [
            {
              name: 'total_kalori.rb',
              code: `def hitung_kalori(daftar)
  total = 0
  daftar.each do |kal|
    total += kal
  end
  total
end`
            }
          ],
          focusLine: 6,
          options: ['1000', '750', '450', 'nil'],
          correctOptionIndex: 0,
          explanation: '300 + 450 + 250 = 1000, lalu baris terakhir `total` otomatis dikembalikan.'
        },
        {
          id: 'rb-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa `total` di baris 6 tetap mengembalikan `1000` walaupun tidak ada kata `return`?',
          hint: 'Ciri khas *implicit return* Ruby.',
          files: [
            {
              name: 'total_kalori.rb',
              code: `def hitung_kalori(daftar)
  total = 0
  daftar.each do |kal|
    total += kal
  end
  total
end`
            }
          ],
          focusLine: 6,
          options: [
            'Ruby otomatis mengembalikan nilai ekspresi terakhir di dalam `def`',
            'Karena `.each` selalu mengembalikan angka',
            'Karena `total` adalah variabel global',
            'Karena `end` berarti return'
          ],
          correctOptionIndex: 0,
          explanation: 'Ruby memiliki *implicit return*: nilai dari ekspresi terakhir yang dievaluasi menjadi hasil method.'
        },
        {
          id: 'rb-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Block `.each` ini lupa menutup atau salah jumlah `end` sehingga syntax error! Klik baris akhir yang kurang `end` / salah.',
          hint: 'Ada 2 blok (`def` dan `do`), jadi butuh 2 `end`.',
          files: [
            {
              name: 'end_bug.rb',
              code: `def sum_list(arr)
  total = 0
  arr.each do |x|
    total += x
  total
end`
            }
          ],
          bugFileIndex: 0,
          bugLine: 5,
          explanation: 'Block `do |x|` di baris 3 belum ditutup `end` sebelum `total` di baris 5.'
        }
      ]
    }
  ],

  rust: [
    {
      nodeId: 'u1-l1',
      unit: 1,
      title: 'let vs let mut & println! Rust',
      subtitle: 'Memahami aturan immutability default di Rust',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Immutable by Default: let vs let mut di Rust',
        explanation:
          'Di Rust, variabel yang dibuat dengan `let` bersifat **immutable** (tidak bisa diubah lagi) demi keamanan memori. Jika sebuah variabel memang perlu diperbarui, tambahkan kata kunci `mut` (`let mut`).',
        codeFilename: 'energi_player.rs',
        codeExample: `fn main() {
  let max_energi = 100;
  let mut energi = 60;
  energi += 25;
  println!("Energi: {} / {}", energi, max_energi);
}`,
        keyPoints: [
          '`let x = 10;` tidak boleh diubah lagi; `let mut x = 10;` boleh diubah.',
          '`println!` (dengan tanda seru `!`) adalah macro untuk mencetak ke konsol.',
          'Placeholder `{}` diisi berurutan oleh argumen setelah string.'
        ]
      },
      questions: [
        {
          id: 'rs-u1l1-q1',
          kind: 'flow-quiz',
          prompt: 'Apa teks yang dicetak oleh `println!("Energi: {} / {}", energi, max_energi);`?',
          hint: '`energi` dimulai dari 60 lalu ditambah 25.',
          files: [
            {
              name: 'energi_player.rs',
              code: `fn main() {
  let max_energi = 100;
  let mut energi = 60;
  energi += 25;
  println!("Energi: {} / {}", energi, max_energi);
}`
            }
          ],
          focusLine: 5,
          options: ['Energi: 85 / 100', 'Energi: 100 / 85', 'Energi: 60 / 100', 'Energi: 25 / 100'],
          correctOptionIndex: 0,
          explanation: '`energi` menjadi `60 + 25 = 85`, dan `max_energi` adalah `100`.'
        },
        {
          id: 'rs-u1l1-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa `energi` membutuhkan kata kunci `mut` pada `let mut energi = 60;`?',
          hint: 'Lihat baris `energi += 25;`.',
          files: [
            {
              name: 'energi_player.rs',
              code: `let mut energi = 60;
energi += 25;`
            }
          ],
          focusLine: 1,
          options: [
            'Karena variabel Rust bersifat immutable secara default kecuali diberi `mut`',
            'Karena semua tipe angka di Rust wajib memakai `mut`',
            'Agar `energi` bisa dicetak oleh `println!`',
            'Untuk mengubah tipe dari int menjadi float'
          ],
          correctOptionIndex: 0,
          explanation: 'Rust mewajibkan `mut` agar programmer sadar variabel tersebut akan diubah nilainya.'
        },
        {
          id: 'rs-u1l1-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler Rust menolak kode ini (`cannot assign twice to immutable variable skor`)! Klik baris deklarasi yang kurang `mut`.',
          hint: 'Periksa cara deklarasi `skor`.',
          files: [
            {
              name: 'mut_bug.rs',
              code: `fn main() {
  let skor = 10;
  skor += 5;
  println!("{}", skor);
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: 'Baris 2 mendeklarasikan `let skor = 10;` tanpa `mut`, sehingga `skor += 5` ditolak compiler. Ubah ke `let mut skor = 10;`.'
        }
      ]
    },
    {
      nodeId: 'u1-l2',
      unit: 1,
      title: 'Pattern Matching `match` Rank Rust',
      subtitle: 'Mencocokkan kondisi rentang dengan `match` yang ekspresif',
      xpReward: 25,
      minCorrectToPass: 2,
      material: {
        headline: 'Pattern Matching dengan match di Rust',
        explanation:
          'Rust memiliki `match` yang jauh lebih kuat daripada `switch` biasa. `match` memeriksa semua kemungkinan cabang dari atas ke bawah, dan mewajibkan semua kasus ditangani (biasanya memakai `_` untuk kasus lainnya/default).',
        codeFilename: 'peringkat_rank.rs',
        codeExample: `fn main() {
  let skor = 85;
  let rank = match skor {
    90..=100 => "S",
    75..=89 => "A",
    _ => "B",
  };
  println!("Rank: {}", rank);
}`,
        keyPoints: [
          '`90..=100` adalah rentang inklusif dari 90 sampai 100.',
          '`_` menangkap seluruh nilai lain agar `match` selalu lengkap (exhaustive).',
          '`match` adalah ekspresi, sehingga hasilnya bisa langsung disimpan ke `let rank`.'
        ]
      },
      questions: [
        {
          id: 'rs-u1l2-q1',
          kind: 'flow-quiz',
          prompt: 'Jika `skor = 90`, nilai `rank` apa yang dipilih oleh `match`?',
          hint: 'Rentang `90..=100` bersifat inklusif (angka 90 ikut masuk).',
          files: [
            {
              name: 'peringkat_rank.rs',
              code: `let skor = 90;
let rank = match skor {
  90..=100 => "S",
  75..=89 => "A",
  _ => "B",
};`
            }
          ],
          focusLine: 3,
          options: ['"S"', '"A"', '"B"', 'Error'],
          correctOptionIndex: 0,
          explanation: 'Karena `90..=100` mencakup angka 90, cabang `"S"` yang terpilih.'
        },
        {
          id: 'rs-u1l2-q2',
          kind: 'flow-quiz',
          prompt: 'Apa fungsi baris `_ => "B"` pada blok `match` di Rust?',
          hint: 'Rust mewajibkan `match` menangani seluruh kemungkinan nilai `i32`.',
          files: [
            {
              name: 'peringkat_rank.rs',
              code: `let rank = match skor {
  90..=100 => "S",
  _ => "B",
};`
            }
          ],
          focusLine: 3,
          options: [
            'Cabang wildcard/default untuk semua nilai lain yang belum cocok di atasnya',
            'Menghapus variabel `skor` setelah selesai',
            'Menghentikan program dengan panic',
            'Menunjukkan nilai yang kosong/null'
          ],
          correctOptionIndex: 0,
          explanation: '`_` adalah wildcard pattern yang menangkap semua nilai sisa agar `match` bersifat exhaustive.'
        },
        {
          id: 'rs-u1l2-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler Rust error (`non-exhaustive patterns: i32 not covered`) karena `match` tidak mencakup semua angka! Klik baris `match` yang belum lengkap.',
          hint: 'Blok `match` ini tidak punya cabang `_ => ...`.',
          files: [
            {
              name: 'match_bug.rs',
              code: `fn grade(x: i32) -> &'static str {
  match x {
    90..=100 => "S",
    75..=89 => "A",
  }
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 2,
          explanation: '`match x` di baris 2 belum menangani angka di luar 75..=100. Tambahkan cabang `_ => "B"`.'
        }
      ]
    },
    {
      nodeId: 'u1-l3',
      unit: 1,
      title: 'Slice, Iterasi & Expression Return Rust',
      subtitle: 'Menjumlahkan slice `&[i32]` dan return tanpa titik koma',
      xpReward: 30,
      minCorrectToPass: 2,
      material: {
        headline: 'Expression Return (Tanpa ;) & Iterasi Slice di Rust',
        explanation:
          'Di Rust, `&[i32]` adalah referensi ke irisan array integer sehingga bisa di-loop tanpa menyalin data. Selain itu, baris terakhir di dalam fungsi yang **tidak diberi `;`** otomatis menjadi nilai kembalian fungsi!',
        codeFilename: 'hitung_damage.rs',
        codeExample: `fn total_damage(hits: &[i32]) -> i32 {
  let mut sum = 0;
  for h in hits {
    sum += h;
  }
  sum
}`,
        keyPoints: [
          '`-> i32` menyatakan fungsi wajib mengembalikan bilangan bertipe `i32`.',
          'Menulis `sum` (tanpa `;`) di baris terakhir mengembalikan nilai `sum`.',
          'Menulis `sum;` (dengan `;`) mengubahnya menjadi statement bertipe `()` sehingga gagal compile.'
        ]
      },
      questions: [
        {
          id: 'rs-u1l3-q1',
          kind: 'flow-quiz',
          prompt: 'Berapa nilai yang dikembalikan `total_damage(&[20, 35, 15])`?',
          hint: '20 + 35 + 15.',
          files: [
            {
              name: 'hitung_damage.rs',
              code: `fn total_damage(hits: &[i32]) -> i32 {
  let mut sum = 0;
  for h in hits {
    sum += h;
  }
  sum
}`
            }
          ],
          focusLine: 6,
          options: ['70', '55', '35', '()'],
          correctOptionIndex: 0,
          explanation: '20 + 35 + 15 = 70, lalu `sum` tanpa titik koma di baris 6 dikembalikan.'
        },
        {
          id: 'rs-u1l3-q2',
          kind: 'flow-quiz',
          prompt: 'Mengapa baris 6 ditulis `sum` tanpa tanda `;`?',
          hint: 'Bedakan expression vs statement di Rust.',
          files: [
            {
              name: 'hitung_damage.rs',
              code: `fn total_damage(hits: &[i32]) -> i32 {
  let mut sum = 0;
  sum
}`
            }
          ],
          focusLine: 3,
          options: [
            'Agar menjadi expression yang otomatis di-return oleh fungsi',
            'Karena Rust melarang titik koma di seluruh file',
            'Agar `sum` berubah menjadi mutable',
            'Untuk mencetak nilai `sum` ke layar'
          ],
          correctOptionIndex: 0,
          explanation: 'Di Rust, baris terakhir tanpa `;` bertindak sebagai nilai kembalian (return expression) fungsi.'
        },
        {
          id: 'rs-u1l3-q3',
          kind: 'bug-hunt',
          prompt: 'Compiler error (`mismatched types: expected i32, found ()`) karena ada tanda `;` di baris return! Klik baris yang salah.',
          hint: 'Periksa baris terakhir fungsi.',
          files: [
            {
              name: 'semicolon_return.rs',
              code: `fn total_damage(hits: &[i32]) -> i32 {
  let mut sum = 0;
  for h in hits {
    sum += h;
  }
  sum;
}`
            }
          ],
          bugFileIndex: 0,
          bugLine: 6,
          explanation: 'Baris 6 menulis `sum;` dengan titik koma sehingga menghasilkan `()`. Hapus `;` menjadi `sum`.'
        }
      ]
    }
  ]
};
