package main

import (
	"encoding/json"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
)

var serverStartedAt = time.Now()

var adminOverrides = struct {
	sync.RWMutex
	roles  map[string]string
	active map[string]bool
}{
	roles:  make(map[string]string),
	active: make(map[string]bool),
}

func getAdminEmails() map[string]bool {
	raw := strings.TrimSpace(os.Getenv("ADMIN_EMAILS"))
	if raw == "" {
		raw = "ibrahimrizky696@gmail.com,rizkylimit7882@gmail.com"
	}
	out := make(map[string]bool)
	for _, part := range strings.Split(raw, ",") {
		clean := strings.ToLower(strings.TrimSpace(part))
		if clean != "" {
			out[clean] = true
		}
	}
	return out
}

func getAdminGithubLogins() map[string]bool {
	raw := strings.TrimSpace(os.Getenv("ADMIN_GITHUB_LOGINS"))
	if raw == "" {
		raw = "dreamzz2nd"
	}
	out := make(map[string]bool)
	for _, part := range strings.Split(raw, ",") {
		clean := strings.ToLower(strings.TrimSpace(part))
		if clean != "" {
			out[clean] = true
		}
	}
	return out
}

func isAdminIdentity(email string, githubLogin string) bool {
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	cleanLogin := strings.ToLower(strings.TrimSpace(githubLogin))

	adminOverrides.RLock()
	if cleanEmail != "" {
		if role, ok := adminOverrides.roles["email:"+cleanEmail]; ok {
			adminOverrides.RUnlock()
			return role == "admin"
		}
	}
	if cleanLogin != "" {
		if role, ok := adminOverrides.roles["gh:"+cleanLogin]; ok {
			adminOverrides.RUnlock()
			return role == "admin"
		}
	}
	adminOverrides.RUnlock()

	if cleanEmail != "" && getAdminEmails()[cleanEmail] {
		return true
	}
	if cleanLogin != "" && getAdminGithubLogins()[cleanLogin] {
		return true
	}
	return false
}

func resolveRequestIdentity(r *http.Request) (email string, githubLogin string) {
	email = strings.TrimSpace(r.Header.Get("X-Admin-Email"))
	if email == "" {
		email = strings.TrimSpace(r.URL.Query().Get("email"))
	}
	if sess, err := readSession(r); err == nil && sess != nil {
		githubLogin = strings.TrimSpace(sess.Login)
	}
	if githubLogin == "" {
		githubLogin = strings.TrimSpace(r.Header.Get("X-Admin-Github"))
	}
	if githubLogin == "" {
		githubLogin = strings.TrimSpace(r.URL.Query().Get("github_login"))
	}
	return email, githubLogin
}

func registerAdminRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/admin/me", enableCORS(handleAdminMe))
	mux.HandleFunc("/api/admin/overview", enableCORS(handleAdminOverview))
	mux.HandleFunc("/api/admin/users", enableCORS(handleAdminUsers))
	mux.HandleFunc("/api/admin/users/update", enableCORS(handleAdminUserUpdate))
	mux.HandleFunc("/api/admin/users/delete", enableCORS(handleAdminUserDelete))
}

func handleAdminMe(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	email, ghLogin := resolveRequestIdentity(r)
	isAdmin := isAdminIdentity(email, ghLogin)
	role := "user"
	if isAdmin {
		role = "admin"
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Status role berhasil diperiksa",
		Data: map[string]any{
			"role":         role,
			"is_admin":     isAdmin,
			"email":        email,
			"github_login": ghLogin,
		},
	})
}

func handleAdminOverview(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{
			Success: false,
			Message: "Akses ditolak: hanya akun dengan role admin yang dapat mengakses dashboard ini.",
		})
		return
	}

	geminiModel := strings.TrimSpace(os.Getenv("GEMINI_MODEL"))
	if geminiModel == "" {
		geminiModel = defaultGeminiModel
	}

	adminEmails := make([]string, 0)
	for k := range getAdminEmails() {
		adminEmails = append(adminEmails, k)
	}
	adminLogins := make([]string, 0)
	for k := range getAdminGithubLogins() {
		adminLogins = append(adminLogins, k)
	}

	uptime := time.Since(serverStartedAt).Round(time.Second).String()
	_ = json.NewDecoder // keep consistent imports

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Ringkasan sistem admin siap",
		Data: map[string]any{
			"gemini_configured":       strings.TrimSpace(os.Getenv("GEMINI_API_KEY")) != "",
			"gemini_model":            geminiModel,
			"github_oauth_configured": strings.TrimSpace(os.Getenv("GITHUB_CLIENT_ID")) != "" && strings.TrimSpace(os.Getenv("GITHUB_CLIENT_SECRET")) != "",
			"piston_url":              resolvePistonURL(),
			"supported_languages":     len(supportedRuntimes),
			"server_uptime":           uptime,
			"admin_emails":            adminEmails,
			"admin_github_logins":     adminLogins,
			"ai_metrics":              getGeminiMetricsSnapshot(),
			"mysql_connected":         mysqlDB != nil,
		},
	})
}

type adminUserDTO struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Email       string `json:"email"`
	GithubLogin string `json:"github_login,omitempty"`
	Provider    string `json:"provider"`
	Role        string `json:"role"`
	XP          int    `json:"xp"`
	Streak      int    `json:"streak"`
	Active      bool   `json:"active"`
	LastActive  int64  `json:"last_active"`
	Status      string `json:"status"`
}

func resolveAdminUserRoleAndActive(id string, email string, ghLogin string) (string, bool) {
	cleanID := strings.TrimSpace(id)
	cleanEmail := strings.ToLower(strings.TrimSpace(email))
	cleanLogin := strings.ToLower(strings.TrimSpace(ghLogin))

	role := "user"
	if isAdminIdentity(email, ghLogin) {
		role = "admin"
	}
	active := true

	adminOverrides.RLock()
	if cleanID != "" {
		if r, ok := adminOverrides.roles["id:"+cleanID]; ok {
			role = r
		}
		if a, ok := adminOverrides.active["id:"+cleanID]; ok {
			active = a
		}
	}
	if cleanEmail != "" {
		if a, ok := adminOverrides.active["email:"+cleanEmail]; ok {
			active = a
		}
	}
	if cleanLogin != "" {
		if a, ok := adminOverrides.active["gh:"+cleanLogin]; ok {
			active = a
		}
	}
	adminOverrides.RUnlock()
	return role, active
}

func handleAdminUsers(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{
			Success: false,
			Message: "Akses ditolak: hanya admin yang dapat melihat daftar pengguna.",
		})
		return
	}

	friendsStore.RLock()
	profiles := make([]FriendProfile, 0, len(friendsStore.directory))
	for _, p := range friendsStore.directory {
		profiles = append(profiles, p)
	}
	friendsStore.RUnlock()

	users := make([]adminUserDTO, 0, len(profiles))
	for _, p := range profiles {
		provider := "google"
		userGH := ""
		if strings.HasPrefix(p.ID, "gh:") {
			provider = "github"
			userGH = strings.TrimPrefix(p.ID, "gh:")
		} else if p.Username != "" && p.Email == "" {
			userGH = p.Username
		}
		name := strings.TrimSpace(p.DisplayName)
		if name == "" {
			name = strings.TrimSpace(p.Username)
		}
		if name == "" {
			name = p.ID
		}
		role, active := resolveAdminUserRoleAndActive(p.ID, p.Email, userGH)
		users = append(users, adminUserDTO{
			ID:          p.ID,
			Name:        name,
			Email:       p.Email,
			GithubLogin: userGH,
			Provider:    provider,
			Role:        role,
			XP:          p.Stats.XP,
			Streak:      p.Stats.Streak,
			Active:      active,
			LastActive:  p.LastActiveAt,
			Status:      p.Status,
		})
	}

	sort.Slice(users, func(i, j int) bool {
		if users[i].LastActive != users[j].LastActive {
			return users[i].LastActive > users[j].LastActive
		}
		return users[i].Name < users[j].Name
	})

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Daftar pengguna berhasil dimuat",
		Data:    users,
	})
}

func handleAdminUserUpdate(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}

	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{
			Success: false,
			Message: "Akses ditolak: hanya admin yang dapat mengubah akses pengguna.",
		})
		return
	}

	var req struct {
		ID          string `json:"id"`
		Email       string `json:"email"`
		GithubLogin string `json:"github_login"`
		Role        string `json:"role,omitempty"`
		Active      *bool  `json:"active,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload tidak valid"})
		return
	}

	cleanID := strings.TrimSpace(req.ID)
	cleanEmail := strings.ToLower(strings.TrimSpace(req.Email))
	cleanLogin := strings.ToLower(strings.TrimSpace(req.GithubLogin))

	adminOverrides.Lock()
	if req.Role == "admin" || req.Role == "user" {
		if cleanID != "" {
			adminOverrides.roles["id:"+cleanID] = req.Role
		}
		if cleanEmail != "" {
			adminOverrides.roles["email:"+cleanEmail] = req.Role
		}
		if cleanLogin != "" {
			adminOverrides.roles["gh:"+cleanLogin] = req.Role
		}
	}
	if req.Active != nil {
		if cleanID != "" {
			adminOverrides.active["id:"+cleanID] = *req.Active
		}
		if cleanEmail != "" {
			adminOverrides.active["email:"+cleanEmail] = *req.Active
		}
		if cleanLogin != "" {
			adminOverrides.active["gh:"+cleanLogin] = *req.Active
		}
	}
	adminOverrides.Unlock()
	go dbUpdateUserAccess(cleanID, req.Role, req.Active)

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Status pengguna diperbarui",
	})
}

func handleAdminUserDelete(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodDelete {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST atau DELETE"})
		return
	}

	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{
			Success: false,
			Message: "Akses ditolak: hanya admin yang dapat menghapus akun pengguna.",
		})
		return
	}

	var req struct {
		ID          string `json:"id"`
		Email       string `json:"email"`
		GithubLogin string `json:"github_login"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload tidak valid"})
		return
	}

	cleanID := strings.TrimSpace(req.ID)
	cleanEmail := strings.ToLower(strings.TrimSpace(req.Email))
	cleanLogin := strings.ToLower(strings.TrimSpace(req.GithubLogin))
	if cleanID == "" && cleanEmail == "" && cleanLogin == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "ID atau identitas pengguna wajib diisi"})
		return
	}

	deletedIDs := make(map[string]bool)
	if cleanID != "" {
		deletedIDs[cleanID] = true
	}

	friendsStore.Lock()
	if cleanID != "" {
		delete(friendsStore.directory, cleanID)
	}
	for id, profile := range friendsStore.directory {
		if (cleanID != "" && id == cleanID) ||
			(cleanEmail != "" && strings.ToLower(strings.TrimSpace(profile.Email)) == cleanEmail) ||
			(cleanLogin != "" && strings.ToLower(strings.TrimSpace(profile.GithubLogin)) == cleanLogin) {
			// If a specific ID was given, only match that ID unless no ID was given.
			if cleanID == "" || id == cleanID {
				deletedIDs[id] = true
				delete(friendsStore.directory, id)
			}
		}
	}
	for pairID, rec := range friendsStore.friendships {
		if deletedIDs[rec.FromUserID] || deletedIDs[rec.ToUserID] {
			delete(friendsStore.friendships, pairID)
		}
	}
	for pairID, msgs := range friendsStore.messages {
		for _, m := range msgs {
			if deletedIDs[m.SenderID] || deletedIDs[m.ReceiverID] {
				delete(friendsStore.messages, pairID)
				break
			}
		}
	}
	friendsStore.Unlock()

	adminOverrides.Lock()
	for id := range deletedIDs {
		delete(adminOverrides.roles, "id:"+id)
		delete(adminOverrides.active, "id:"+id)
	}
	if cleanEmail != "" && cleanID == "" {
		delete(adminOverrides.roles, "email:"+cleanEmail)
		delete(adminOverrides.active, "email:"+cleanEmail)
	}
	if cleanLogin != "" && cleanID == "" {
		delete(adminOverrides.roles, "gh:"+cleanLogin)
		delete(adminOverrides.active, "gh:"+cleanLogin)
	}
	adminOverrides.Unlock()

	rewardsAwardsStore.Lock()
	for id := range deletedIDs {
		delete(rewardsAwardsStore.userGrants, id)
	}
	rewardsAwardsStore.Unlock()

	for id := range deletedIDs {
		go dbDeleteUser(id)
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Akun pengguna berhasil dihapus",
	})
}
