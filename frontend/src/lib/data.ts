import type { SampleCode, DemoRepo } from './types';

export const SAMPLE_CODES: Record<string, SampleCode> = {
  js: {
    filename: "checkoutController.js",
    lang: "JavaScript",
    code: `let hargaAyam = 15000
let jumlahPorsi = 2
let totalBelanja = hargaAyam * jumlahPorsi
let diskon = 0
if (totalBelanja >= 25000) {
  diskon = 5000
  totalBelanja = totalBelanja - diskon
}
console.log("Total bayar:", totalBelanja)`
  },
  php: {
    filename: "AbsensiController.php",
    lang: "PHP / Laravel",
    code: `$jamDatang = 7
$batasMasuk = 7
$poinDisiplin = 100
if ($jamDatang <= $batasMasuk) {
  $status = "Tepat Waktu"
  $poinDisiplin = $poinDisiplin + 10
}
echo $status`
  },
  python: {
    filename: "hitung_xp.py",
    lang: "Python",
    code: `xp_awal = 100
bonus_streak = 25
total_xp = xp_awal + bonus_streak
if total_xp >= 120:
  level_user = "Master Koding"
print(level_user)`
  }
};

export const DEMO_REPOS: DemoRepo[] = [
  {
    name: "e-absen-qr-sekolah",
    description: "Aplikasi absensi siswa berbasis QR Code & perhitungan poin",
    language: "PHP",
    isDemo: true,
    files: [
      { path: "app/Http/Controllers/AbsensiController.php", sampleKey: "php" },
      { path: "public/js/scannerLogic.js", sampleKey: "js" }
    ]
  },
  {
    name: "kasir-ayam-geprek-api",
    description: "Backend perhitungan pesanan, diskon promo, dan struk otomatis",
    language: "JavaScript",
    isDemo: true,
    files: [
      { path: "controllers/checkoutController.js", sampleKey: "js" },
      { path: "scripts/hitung_xp.py", sampleKey: "python" }
    ]
  }
];
