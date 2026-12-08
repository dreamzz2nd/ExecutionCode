export interface ValidatedLocalFile {
  path: string;
  content: string;
}

export interface RejectedLocalFile {
  path: string;
  reason: string;
}

export interface LocalImportValidationResult {
  accepted: ValidatedLocalFile[];
  rejected: RejectedLocalFile[];
  rootFolderName: string | null;
}

const MAX_FILE_BYTES = 512 * 1024;
const MAX_IMPORT_FILES = 200;

const SKIP_FOLDER_SEGMENTS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.svelte-kit',
  '.next',
  '.nuxt',
  'vendor',
  '__pycache__',
  '.venv',
  'venv',
  '.idea',
  '.vscode'
]);

const BLOCKED_EXTENSIONS = new Set([
  // Gambar / Foto
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp', 'tif', 'tiff', 'avif', 'heic', 'psd', 'ai', 'raw',
  // Video
  'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm', 'm4v', '3gp', 'mpeg', 'mpg',
  // Audio
  'mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'wma',
  // Executable / Berbahaya / Binary
  'exe', 'dll', 'so', 'dylib', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'vbs', 'vbe', 'jse', 'wsf', 'wsh',
  'ps1', 'psm1', 'reg', 'inf', 'cpl', 'jar', 'war', 'ear', 'apk', 'ipa', 'app', 'deb', 'rpm', 'dmg', 'iso',
  'img', 'bin', 'elf', 'class', 'pyc', 'pyo', 'o', 'obj', 'a', 'lib', 'wasm',
  // Arsip / Dokumen / Font / Database Biner
  'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'woff', 'woff2', 'ttf', 'otf', 'eot', 'sqlite', 'sqlite3', 'db'
]);

const ALLOWED_EXTENSIONS = new Set([
  'js', 'mjs', 'cjs', 'ts', 'mts', 'cts', 'jsx', 'tsx',
  'py', 'php', 'phtml', 'go', 'java', 'c', 'cpp', 'cc', 'cxx', 'h', 'hpp', 'hh',
  'cs', 'rb', 'rs', 'swift', 'kt', 'kts', 'dart', 'scala', 'lua', 'r', 'pl', 'pm',
  'sql', 'html', 'htm', 'css', 'scss', 'sass', 'less', 'svelte', 'vue', 'astro',
  'json', 'jsonc', 'yaml', 'yml', 'toml', 'xml', 'ini', 'cfg', 'conf', 'env', 'example',
  'md', 'markdown', 'txt', 'csv', 'tsv', 'graphql', 'gql', 'prisma', 'proto',
  'sh', 'bash', 'zsh', 'twig', 'ejs', 'pug', 'hbs', 'mustache', 'mod', 'sum', 'lock'
]);

const ALLOWED_EXACT_NAMES = new Set([
  'dockerfile',
  'makefile',
  'procfile',
  'readme',
  'license',
  'licence',
  'changelog',
  'gemfile',
  'rakefile',
  'podfile',
  'vagrantfile',
  '.gitignore',
  '.gitattributes',
  '.editorconfig',
  '.prettierrc',
  '.eslintrc',
  '.npmrc',
  '.nvmrc',
  '.dockerignore',
  '.htaccess',
  '.env',
  '.env.example',
  'go.mod',
  'go.sum'
]);

export function shouldSkipProjectPath(relPath: string): boolean {
  const segments = relPath.replace(/\\/g, '/').toLowerCase().split('/').filter(Boolean);
  return segments.some((seg) => SKIP_FOLDER_SEGMENTS.has(seg));
}

export function validateImportableFile(file: File, relativePath: string): { valid: boolean; reason?: string } {
  const cleanPath = relativePath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const baseName = cleanPath.split('/').pop()?.toLowerCase() ?? file.name.toLowerCase();

  if (!baseName) {
    return { valid: false, reason: 'Nama file tidak valid' };
  }

  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) {
    return { valid: false, reason: 'File gambar/foto tidak diizinkan' };
  }
  if (mime.startsWith('video/')) {
    return { valid: false, reason: 'File video tidak diizinkan' };
  }
  if (mime.startsWith('audio/')) {
    return { valid: false, reason: 'File audio tidak diizinkan' };
  }
  if (
    mime === 'application/pdf' ||
    mime === 'application/zip' ||
    mime === 'application/x-msdownload' ||
    mime === 'application/x-dosexec'
  ) {
    return { valid: false, reason: 'File biner/arsip tidak diizinkan' };
  }

  const dotIdx = baseName.lastIndexOf('.');
  const ext = dotIdx > 0 ? baseName.slice(dotIdx + 1) : '';

  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    return { valid: false, reason: `Ekstensi .${ext} (media/biner/berisiko) ditolak` };
  }

  // Semua file teks/kode/framework non-biner (termasuk .blade.php, .svelte, .vue, .dart, .cs, artisan, dll.)
  // diizinkan selama tidak masuk daftar ekstensi media/berbahaya dan lolos cek null-byte UTF-8.
  if (file.size > MAX_FILE_BYTES) {
    return { valid: false, reason: 'Ukuran file melebihi batas 512 KB' };
  }

  return { valid: true };
}

async function readFileFromEntry(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

async function readEntriesBatch(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => {
    reader.readEntries(resolve, reject);
  });
}

async function collectEntryFiles(
  entry: FileSystemEntry,
  prefix: string,
  out: Array<{ file: File; path: string }>
): Promise<void> {
  const currentPath = prefix ? `${prefix}/${entry.name}` : entry.name;
  if (shouldSkipProjectPath(currentPath)) {
    return;
  }

  if (entry.isFile) {
    const file = await readFileFromEntry(entry as FileSystemFileEntry);
    out.push({ file, path: currentPath });
    return;
  }

  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    while (true) {
      const batch = await readEntriesBatch(reader);
      if (batch.length === 0) break;
      for (const child of batch) {
        if (out.length >= MAX_IMPORT_FILES * 2) return;
        await collectEntryFiles(child, currentPath, out);
      }
    }
  }
}

export async function validateAndReadFileList(
  rawFiles: Array<{ file: File; path: string }>,
  rootFolderName: string | null = null
): Promise<LocalImportValidationResult> {
  const accepted: ValidatedLocalFile[] = [];
  const rejected: RejectedLocalFile[] = [];

  for (const item of rawFiles) {
    const cleanPath = item.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (!cleanPath || shouldSkipProjectPath(cleanPath)) continue;

    if (accepted.length >= MAX_IMPORT_FILES) {
      rejected.push({ path: cleanPath, reason: `Melebihi batas maksimal ${MAX_IMPORT_FILES} file` });
      continue;
    }

    const check = validateImportableFile(item.file, cleanPath);
    if (!check.valid) {
      rejected.push({ path: cleanPath, reason: check.reason || 'File tidak diizinkan' });
      continue;
    }

    try {
      const content = await item.file.text();
      if (content.includes('\u0000')) {
        rejected.push({ path: cleanPath, reason: 'Terdeteksi konten biner berbahaya/tidak valid' });
        continue;
      }
      accepted.push({ path: cleanPath, content });
    } catch {
      rejected.push({ path: cleanPath, reason: 'Gagal membaca isi file sebagai teks' });
    }
  }

  return { accepted, rejected, rootFolderName };
}

export async function processDroppedDataTransfer(
  dataTransfer: DataTransfer
): Promise<LocalImportValidationResult> {
  const collected: Array<{ file: File; path: string }> = [];
  let rootFolderName: string | null = null;

  const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    if (entries.length === 1 && entries[0].isDirectory) {
      rootFolderName = entries[0].name;
    }
    for (const entry of entries) {
      await collectEntryFiles(entry, '', collected);
    }
  } else {
    const files = Array.from(dataTransfer.files || []);
    for (const file of files) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      collected.push({ file, path: rel });
    }
  }

  return validateAndReadFileList(collected, rootFolderName);
}
