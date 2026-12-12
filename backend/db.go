package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	_ "github.com/go-sql-driver/mysql"
)

var mysqlDB *sql.DB

func initMySQL() {
	dsn := strings.TrimSpace(os.Getenv("MYSQL_DSN"))
	if dsn == "" {
		dsn = strings.TrimSpace(os.Getenv("DATABASE_URL"))
	}
	if dsn == "" {
		log.Println("[MySQL] MYSQL_DSN tidak diset — berjalan dalam mode in-memory/file")
		return
	}

	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Printf("[MySQL] Gagal membuka koneksi: %v", err)
		return
	}

	db.SetMaxOpenConns(20)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)

	if err := db.Ping(); err != nil {
		log.Printf("[MySQL] Ping gagal: %v", err)
		_ = db.Close()
		return
	}

	if err := migrateMySQLTables(db); err != nil {
		log.Printf("[MySQL] Auto-migrate gagal: %v", err)
		_ = db.Close()
		return
	}

	mysqlDB = db
	log.Println("[MySQL] Terhubung & auto-migrate berhasil!")
	hydrateAllFromMySQL()
	hydrateRewardsAndAwardsFromMySQL()
}

func migrateMySQLTables(db *sql.DB) error {
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS excode_users (
			id VARCHAR(128) PRIMARY KEY,
			username VARCHAR(100) NOT NULL,
			display_name VARCHAR(150) NOT NULL,
			email VARCHAR(190) DEFAULT '',
			avatar_url TEXT,
			provider VARCHAR(32) DEFAULT 'google',
			role VARCHAR(16) DEFAULT 'user',
			active BOOLEAN DEFAULT TRUE,
			status VARCHAR(16) DEFAULT 'offline',
			last_active_at BIGINT DEFAULT 0,
			bio TEXT,
			badges_json JSON,
			profile_theme_json JSON,
			stats_json JSON,
			updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_friendships (
			id VARCHAR(255) PRIMARY KEY,
			from_user_id VARCHAR(128) NOT NULL,
			to_user_id VARCHAR(128) NOT NULL,
			status VARCHAR(24) NOT NULL DEFAULT 'pending',
			created_at BIGINT NOT NULL,
			updated_at BIGINT NOT NULL,
			INDEX idx_from_user (from_user_id),
			INDEX idx_to_user (to_user_id)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_messages (
			id VARCHAR(128) PRIMARY KEY,
			pair_id VARCHAR(255) NOT NULL,
			sender_id VARCHAR(128) NOT NULL,
			receiver_id VARCHAR(128) NOT NULL,
			text_body TEXT NOT NULL,
			created_at BIGINT NOT NULL,
			is_read BOOLEAN DEFAULT FALSE,
			INDEX idx_pair_created (pair_id, created_at)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_custom_questions (
			id VARCHAR(128) PRIMARY KEY,
			language_id VARCHAR(40) NOT NULL,
			node_id VARCHAR(40) NOT NULL,
			payload_json LONGTEXT NOT NULL,
			updated_at BIGINT NOT NULL,
			INDEX idx_lang_node (language_id, node_id)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_user_workspaces (
			account_scope VARCHAR(160) PRIMARY KEY,
			payload_json LONGTEXT NOT NULL,
			updated_at BIGINT NOT NULL
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_reward_pool (
			id VARCHAR(128) PRIMARY KEY,
			title VARCHAR(150) NOT NULL,
			description TEXT,
			reward_type VARCHAR(24) NOT NULL DEFAULT 'xp',
			amount INT NOT NULL DEFAULT 10,
			weight INT NOT NULL DEFAULT 1,
			is_active BOOLEAN DEFAULT TRUE,
			created_by VARCHAR(150) DEFAULT '',
			updated_at BIGINT NOT NULL
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_user_rewards (
			id VARCHAR(128) PRIMARY KEY,
			user_id VARCHAR(128) NOT NULL,
			reward_id VARCHAR(128) NOT NULL,
			title VARCHAR(150) NOT NULL,
			description TEXT,
			reward_type VARCHAR(24) NOT NULL DEFAULT 'xp',
			amount INT NOT NULL DEFAULT 10,
			granted_by VARCHAR(150) DEFAULT '',
			claimed BOOLEAN DEFAULT FALSE,
			created_at BIGINT NOT NULL,
			claimed_at BIGINT DEFAULT 0,
			INDEX idx_user_claimed (user_id, claimed)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,

		`CREATE TABLE IF NOT EXISTS excode_awards_catalog (
			id VARCHAR(128) PRIMARY KEY,
			title VARCHAR(150) NOT NULL,
			summary TEXT NOT NULL,
			steps_json LONGTEXT,
			icon VARCHAR(40) DEFAULT 'trophy',
			category VARCHAR(40) DEFAULT 'Pembelajaran',
			metric VARCHAR(40) DEFAULT 'completedLessons',
			target INT NOT NULL DEFAULT 1,
			is_active BOOLEAN DEFAULT TRUE,
			created_by VARCHAR(150) DEFAULT '',
			updated_at BIGINT NOT NULL
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`,
	}

	for _, stmt := range stmts {
		if _, err := db.Exec(stmt); err != nil {
			return fmt.Errorf("exec migration: %w", err)
		}
	}
	return nil
}

func hydrateAllFromMySQL() {
	if mysqlDB == nil {
		return
	}

	// 1. Hydrate Users + Admin Overrides
	if rows, err := mysqlDB.Query(`SELECT id, username, display_name, email, avatar_url, role, active, status, last_active_at, bio, badges_json, profile_theme_json, stats_json FROM excode_users`); err == nil {
		defer rows.Close()
		friendsStore.Lock()
		adminOverrides.Lock()
		for rows.Next() {
			var id, username, displayName, email, avatarURL, role, status, bio string
			var active bool
			var lastActive int64
			var badgesRaw, themeRaw, statsRaw sql.NullString
			if err := rows.Scan(&id, &username, &displayName, &email, &avatarURL, &role, &active, &status, &lastActive, &bio, &badgesRaw, &themeRaw, &statsRaw); err != nil {
				continue
			}
			var badges []string
			if badgesRaw.Valid && badgesRaw.String != "" {
				_ = json.Unmarshal([]byte(badgesRaw.String), &badges)
			}
			var theme *ProfileTheme
			if themeRaw.Valid && themeRaw.String != "" {
				var t ProfileTheme
				if json.Unmarshal([]byte(themeRaw.String), &t) == nil {
					theme = &t
				}
			}
			var stats FriendStats
			if statsRaw.Valid && statsRaw.String != "" {
				_ = json.Unmarshal([]byte(statsRaw.String), &stats)
			}
			friendsStore.directory[id] = FriendProfile{
				ID:           id,
				Username:     username,
				DisplayName:  displayName,
				Email:        email,
				AvatarURL:    avatarURL,
				Status:       status,
				LastActiveAt: lastActive,
				Bio:          bio,
				Badges:       badges,
				ProfileTheme: theme,
				Stats:        stats,
			}
			if role == "admin" || role == "user" {
				adminOverrides.roles["id:"+id] = role
				if email != "" {
					adminOverrides.roles["email:"+strings.ToLower(email)] = role
				}
			}
			adminOverrides.active["id:"+id] = active
		}
		adminOverrides.Unlock()
		friendsStore.Unlock()
	}

	// 2. Hydrate Friendships
	if rows, err := mysqlDB.Query(`SELECT id, from_user_id, to_user_id, status, created_at, updated_at FROM excode_friendships`); err == nil {
		defer rows.Close()
		friendsStore.Lock()
		for rows.Next() {
			var rec FriendshipRecord
			if err := rows.Scan(&rec.ID, &rec.FromUserID, &rec.ToUserID, &rec.Status, &rec.CreatedAt, &rec.UpdatedAt); err == nil {
				friendsStore.friendships[rec.ID] = rec
			}
		}
		friendsStore.Unlock()
	}

	// 3. Hydrate Messages
	if rows, err := mysqlDB.Query(`SELECT id, pair_id, sender_id, receiver_id, text_body, created_at, is_read FROM excode_messages ORDER BY created_at ASC`); err == nil {
		defer rows.Close()
		friendsStore.Lock()
		for rows.Next() {
			var pairID string
			var msg PrivateMessage
			if err := rows.Scan(&msg.ID, &pairID, &msg.SenderID, &msg.ReceiverID, &msg.Text, &msg.CreatedAt, &msg.Read); err == nil {
				friendsStore.messages[pairID] = append(friendsStore.messages[pairID], msg)
			}
		}
		friendsStore.Unlock()
	}

	// 4. Hydrate Custom Curriculum Questions
	if rows, err := mysqlDB.Query(`SELECT payload_json FROM excode_custom_questions`); err == nil {
		defer rows.Close()
		customCurriculumStore.Lock()
		customCurriculumStore.loaded = true
		for rows.Next() {
			var raw string
			if err := rows.Scan(&raw); err == nil {
				var q CustomCurriculumQuestion
				if json.Unmarshal([]byte(raw), &q) == nil && q.ID != "" {
					customCurriculumStore.questions[q.ID] = q
				}
			}
		}
		customCurriculumStore.Unlock()
	}
}

func dbUpsertUser(p FriendProfile) {
	if mysqlDB == nil || p.ID == "" {
		return
	}
	badgesJSON, _ := json.Marshal(p.Badges)
	themeJSON, _ := json.Marshal(p.ProfileTheme)
	statsJSON, _ := json.Marshal(p.Stats)
	provider := "google"
	if strings.HasPrefix(p.ID, "gh:") {
		provider = "github"
	}
	_, _ = mysqlDB.Exec(`
		INSERT INTO excode_users (id, username, display_name, email, avatar_url, provider, status, last_active_at, bio, badges_json, profile_theme_json, stats_json)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE
			username = VALUES(username),
			display_name = VALUES(display_name),
			email = IF(VALUES(email) <> '', VALUES(email), email),
			avatar_url = IF(VALUES(avatar_url) <> '', VALUES(avatar_url), avatar_url),
			status = VALUES(status),
			last_active_at = VALUES(last_active_at),
			bio = VALUES(bio),
			badges_json = VALUES(badges_json),
			profile_theme_json = VALUES(profile_theme_json),
			stats_json = VALUES(stats_json)
	`, p.ID, p.Username, p.DisplayName, p.Email, p.AvatarURL, provider, p.Status, p.LastActiveAt, p.Bio, string(badgesJSON), string(themeJSON), string(statsJSON))
}

func dbUpdateUserAccess(id string, role string, active *bool) {
	if mysqlDB == nil || id == "" {
		return
	}
	if role == "admin" || role == "user" {
		_, _ = mysqlDB.Exec(`UPDATE excode_users SET role = ? WHERE id = ?`, role, id)
	}
	if active != nil {
		_, _ = mysqlDB.Exec(`UPDATE excode_users SET active = ? WHERE id = ?`, *active, id)
	}
}

func dbDeleteUser(id string) {
	if mysqlDB == nil || id == "" {
		return
	}
	rawID := strings.TrimPrefix(id, "uid:")
	uidScope := "uid:" + rawID

	_, _ = mysqlDB.Exec(`DELETE FROM excode_users WHERE id = ? OR id = ? OR id = ?`, id, rawID, uidScope)
	_, _ = mysqlDB.Exec(`DELETE FROM excode_friendships WHERE from_user_id IN (?, ?, ?) OR to_user_id IN (?, ?, ?)`, id, rawID, uidScope, id, rawID, uidScope)
	_, _ = mysqlDB.Exec(`DELETE FROM excode_messages WHERE sender_id IN (?, ?, ?) OR receiver_id IN (?, ?, ?)`, id, rawID, uidScope, id, rawID, uidScope)
	_, _ = mysqlDB.Exec(`DELETE FROM excode_user_rewards WHERE user_id IN (?, ?, ?)`, id, rawID, uidScope)
	_, _ = mysqlDB.Exec(`DELETE FROM excode_user_workspaces WHERE account_scope = ? OR account_scope = ? OR account_scope = ?`, id, rawID, uidScope)
}

func dbUpsertFriendship(rec FriendshipRecord) {
	if mysqlDB == nil || rec.ID == "" {
		return
	}
	_, _ = mysqlDB.Exec(`
		INSERT INTO excode_friendships (id, from_user_id, to_user_id, status, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE
			status = VALUES(status),
			updated_at = VALUES(updated_at)
	`, rec.ID, rec.FromUserID, rec.ToUserID, rec.Status, rec.CreatedAt, rec.UpdatedAt)
}

func dbDeleteFriendship(pairID string) {
	if mysqlDB == nil || pairID == "" {
		return
	}
	_, _ = mysqlDB.Exec(`DELETE FROM excode_friendships WHERE id = ?`, pairID)
}

func dbInsertMessage(pairID string, msg PrivateMessage) {
	if mysqlDB == nil || msg.ID == "" {
		return
	}
	_, _ = mysqlDB.Exec(`
		INSERT INTO excode_messages (id, pair_id, sender_id, receiver_id, text_body, created_at, is_read)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, msg.ID, pairID, msg.SenderID, msg.ReceiverID, msg.Text, msg.CreatedAt, msg.Read)
}

func dbMarkMessagesRead(pairID string, receiverID string) {
	if mysqlDB == nil || pairID == "" || receiverID == "" {
		return
	}
	_, _ = mysqlDB.Exec(`UPDATE excode_messages SET is_read = TRUE WHERE pair_id = ? AND receiver_id = ? AND is_read = FALSE`, pairID, receiverID)
}

func dbUpsertCustomQuestion(q CustomCurriculumQuestion) {
	if mysqlDB == nil || q.ID == "" {
		return
	}
	raw, err := json.Marshal(q)
	if err != nil {
		return
	}
	_, _ = mysqlDB.Exec(`
		INSERT INTO excode_custom_questions (id, language_id, node_id, payload_json, updated_at)
		VALUES (?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE
			language_id = VALUES(language_id),
			node_id = VALUES(node_id),
			payload_json = VALUES(payload_json),
			updated_at = VALUES(updated_at)
	`, q.ID, q.LanguageID, q.NodeID, string(raw), q.UpdatedAt)
}

func dbDeleteCustomQuestion(id string) {
	if mysqlDB == nil || id == "" {
		return
	}
	_, _ = mysqlDB.Exec(`DELETE FROM excode_custom_questions WHERE id = ?`, id)
}

func registerWorkspaceRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/account/workspace", enableCORS(handleAccountWorkspace))
}

func handleAccountWorkspace(w http.ResponseWriter, r *http.Request) {
	if mysqlDB == nil {
		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "MySQL belum aktif",
			Data:    nil,
		})
		return
	}

	switch r.Method {
	case http.MethodGet:
		scope := strings.TrimSpace(r.URL.Query().Get("scope"))
		if scope == "" || scope == "guest" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Scope akun wajib diisi"})
			return
		}
		var raw string
		var updatedAt int64
		err := mysqlDB.QueryRow(`SELECT payload_json, updated_at FROM excode_user_workspaces WHERE account_scope = ?`, scope).Scan(&raw, &updatedAt)
		if err == sql.ErrNoRows {
			sendJSON(w, http.StatusOK, Response{Success: true, Message: "Belum ada data workspace", Data: nil})
			return
		}
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, Response{Success: false, Message: "Gagal membaca workspace MySQL"})
			return
		}
		var payload map[string]any
		_ = json.Unmarshal([]byte(raw), &payload)
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Workspace dimuat", Data: payload})

	case http.MethodPost:
		var req struct {
			Scope   string         `json:"scope"`
			Payload map[string]any `json:"payload"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024*1024)).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload JSON tidak valid"})
			return
		}
		scope := strings.TrimSpace(req.Scope)
		if scope == "" || scope == "guest" || req.Payload == nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Scope atau payload tidak valid"})
			return
		}
		raw, _ := json.Marshal(req.Payload)
		now := time.Now().UnixMilli()
		_, err := mysqlDB.Exec(`
			INSERT INTO excode_user_workspaces (account_scope, payload_json, updated_at)
			VALUES (?, ?, ?)
			ON DUPLICATE KEY UPDATE
				payload_json = VALUES(payload_json),
				updated_at = VALUES(updated_at)
		`, scope, string(raw), now)
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, Response{Success: false, Message: "Gagal menyimpan workspace ke MySQL"})
			return
		}
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Workspace tersimpan di MySQL"})

	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET atau POST"})
	}
}
