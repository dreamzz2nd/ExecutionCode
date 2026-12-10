-- ==========================================================
-- SKEMA DATABASE MYSQL UNTUK EXCODE (LIGHTWEIGHT & OPTIMIZED)
-- ==========================================================

CREATE DATABASE IF NOT EXISTS excode_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE excode_db;

-- 1. TABEL PENGGUNA & STATUS GAMIFIKASI
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(150),
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    streak INT DEFAULT 0,          -- 🔥 Hari berturut-turut belajar
    hearts INT DEFAULT 5,          -- ❤️ Sisa nyawa kuis
    energy INT DEFAULT 5,          -- 🔋 Batre Energi harian
    xp INT DEFAULT 120,            -- 💎 Total poin XP
    profile_theme_id VARCHAR(50) DEFAULT 'excode-classic',
    profile_theme_primary VARCHAR(16) DEFAULT '#58cc02',
    profile_theme_accent VARCHAR(16) DEFAULT '#1cb0f6',
    is_online BOOLEAN DEFAULT FALSE,
    last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. TABEL BOOKMARK & RIWAYAT REPO GITHUB YANG DIPELAJARI
CREATE TABLE IF NOT EXISTS saved_repos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    repo_name VARCHAR(150) NOT NULL,       -- contoh: "kasir-ayam-geprek-api"
    repo_url VARCHAR(255),
    default_branch VARCHAR(50) DEFAULT 'main',
    last_accessed TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX (user_id)
);

-- 3. TABEL PROGRESS BELAJAR PER FILE
CREATE TABLE IF NOT EXISTS user_progress (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    repo_name VARCHAR(150) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    last_step_index INT DEFAULT 0,
    is_completed BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY user_file_unique (user_id, repo_name, file_path)
);

-- 4. TABEL CACHE SOAL KUIS HASIL GENERATE GEMINI
-- Kuis disimpan di sini agar request yang sama tidak memanggil Gemini berulang kali
CREATE TABLE IF NOT EXISTS generated_quizzes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code_hash VARCHAR(64) NOT NULL,        -- SHA-256 dari baris kode yang dibedah
    repo_name VARCHAR(150),
    file_path VARCHAR(255),
    line_number INT NOT NULL,               -- Muncul di baris ke berapa
    question TEXT NOT NULL,                 -- Pertanyaan kuis
    options JSON NOT NULL,                  -- 4 Opsi pilihan ganda: ["25000", "20000", ...]
    correct_answer VARCHAR(100) NOT NULL,
    explanation TEXT,                       -- Pesan bersahabat dari maskot 🦉
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code_hash (code_hash)
);

-- 5. TABEL KLAIM MISI HARIAN
CREATE TABLE IF NOT EXISTS daily_quest_claims (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    quest_id VARCHAR(80) NOT NULL,
    quest_date DATE NOT NULL,
    reward_type ENUM('energy', 'hearts', 'xp', 'combo') NOT NULL,
    reward_amount INT NOT NULL DEFAULT 0,
    claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY user_quest_date_unique (user_id, quest_id, quest_date)
);

-- 6. TABEL DAFTAR TEMAN
CREATE TABLE IF NOT EXISTS friendships (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    friend_id INT NOT NULL,
    status ENUM('accepted', 'pending') NOT NULL DEFAULT 'accepted',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_friendship (user_id, friend_id)
);

-- 7. TABEL PESAN TEKS PRIBADI TEMAN
CREATE TABLE IF NOT EXISTS private_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    receiver_id INT NOT NULL,
    message_text TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_conversation (sender_id, receiver_id, created_at)
);
