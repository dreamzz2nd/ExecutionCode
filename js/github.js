// ================= INTEGRASI GITHUB API & MODAL =================

function openGithubModal() {
  document.getElementById("githubModal").classList.remove("hidden");
}

function closeGithubModal() {
  document.getElementById("githubModal").classList.add("hidden");
}

async function fetchGithubRepos() {
  const username = document.getElementById("ghUsernameInput").value.trim();
  const token = document.getElementById("ghTokenInput").value.trim();
  const repoContainer = document.getElementById("repoListContainer");

  if (!username && !token) {
    alert("Masukkan Username GitHub atau Personal Access Token dulu ya!");
    return;
  }

  repoContainer.innerHTML = `<p class="text-xs font-bold text-sky-500 py-6 text-center animate-pulse">⏳ Mengambil repositori dari GitHub...</p>`;

  try {
    const headers = { Accept: "application/vnd.github.v3+json" };
    if (token) headers["Authorization"] = `token ${token}`;

    const url =
      token && !username
        ? `https://api.github.com/user/repos?sort=updated&per_page=30`
        : `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error("Gagal mengambil repo. Pastikan username/token benar.");
    const repos = await res.json();

    renderRepoList(repos, headers);
  } catch (err) {
    repoContainer.innerHTML = `<p class="text-xs font-bold text-red-500 py-4 text-center">❌ ${err.message}</p>`;
  }
}

function loadDemoRepos() {
  renderRepoList(DEMO_REPOS, {});
}

function renderRepoList(repos, headers) {
  const repoContainer = document.getElementById("repoListContainer");
  document.getElementById("repoCountText").textContent = repos.length;
  repoContainer.innerHTML = "";

  if (repos.length === 0) {
    repoContainer.innerHTML = `<p class="text-xs text-gray-400 font-bold py-6 text-center">Tidak ada repositori publik ditemukan.</p>`;
    return;
  }

  repos.forEach(repo => {
    const btn = document.createElement("button");
    btn.className = "duo-btn duo-outline w-full p-3 text-left flex flex-col items-start gap-1 normal-case";
    btn.innerHTML = `
      <div class="flex items-center justify-between w-full">
        <span class="font-black text-sm text-sky-600 truncate">📁 ${escapeHtml(repo.name)}</span>
        <span class="text-[10px] font-black bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">${escapeHtml(repo.language || "Code")}</span>
      </div>
      <p class="text-xs text-gray-400 font-bold line-clamp-1">${escapeHtml(repo.description || "Tidak ada deskripsi")}</p>
    `;
    btn.onclick = () => selectRepo(repo, headers);
    repoContainer.appendChild(btn);
  });
}

async function selectRepo(repo, headers) {
  const fileContainer = document.getElementById("fileListContainer");
  document.getElementById("activeRepoLabel").textContent = repo.name;

  // Jika Repo Contoh (Demo)
  if (repo.isDemo) {
    fileContainer.innerHTML = "";
    repo.files.forEach(f => {
      const fBtn = document.createElement("button");
      fBtn.className = "duo-btn duo-outline w-full p-2.5 text-left justify-start gap-2 text-xs normal-case";
      fBtn.innerHTML = `<span>📄</span> <span class="truncate font-bold">${escapeHtml(f.path)}</span>`;
      fBtn.onclick = () => {
        loadSample(f.sampleKey, f.path);
        closeGithubModal();
      };
      fileContainer.appendChild(fBtn);
    });
    return;
  }

  // Jika Repo Asli dari GitHub API (Git Trees API)
  fileContainer.innerHTML = `<p class="text-xs font-bold text-sky-500 py-6 text-center animate-pulse">🔍 Memindai isi file di ${escapeHtml(repo.name)}...</p>`;
  try {
    const branch = repo.default_branch || "main";
    const treeUrl = `https://api.github.com/repos/${repo.full_name}/git/trees/${branch}?recursive=1`;
    const res = await fetch(treeUrl, { headers });
    if (!res.ok) throw new Error("Gagal membaca struktur pohon file repo ini.");
    const data = await res.json();

    const codeExtensions = /\.(js|ts|py|php|go|java|c|cpp|rb)$/i;
    const codeFiles = (data.tree || [])
      .filter(item => item.type === "blob" && codeExtensions.test(item.path))
      .slice(0, 40);

    fileContainer.innerHTML = "";
    if (codeFiles.length === 0) {
      fileContainer.innerHTML = `<p class="text-xs text-gray-400 font-bold py-6 text-center">Tidak ditemukan file kode (.js, .php, .py, .go) di repo ini.</p>`;
      return;
    }

    codeFiles.forEach(file => {
      const fBtn = document.createElement("button");
      fBtn.className = "duo-btn duo-outline w-full p-2.5 text-left justify-start gap-2 text-xs normal-case";
      fBtn.innerHTML = `<span>📄</span> <span class="truncate font-bold">${escapeHtml(file.path)}</span>`;
      fBtn.onclick = () => fetchAndVisualizeGithubFile(repo.full_name, file.path, headers);
      fileContainer.appendChild(fBtn);
    });
  } catch (err) {
    fileContainer.innerHTML = `<p class="text-xs font-bold text-red-500 py-4 text-center">❌ ${err.message}</p>`;
  }
}

async function fetchAndVisualizeGithubFile(fullName, filePath, headers) {
  try {
    const url = `https://api.github.com/repos/${fullName}/contents/${filePath}`;
    const res = await fetch(url, { headers });
    const data = await res.json();
    const decodedContent = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ""))));

    document.getElementById("currentFileName").textContent = filePath;
    document.getElementById("fileBadge").textContent = fullName;
    initCodeVisualizer(decodedContent);
    closeGithubModal();
  } catch (err) {
    alert("Gagal memuat isi file: " + err.message);
  }
}
