package main

import (
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"time"
)

var serverStartedAt = time.Now()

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
	if cleanEmail := strings.ToLower(strings.TrimSpace(email)); cleanEmail != "" {
		if getAdminEmails()[cleanEmail] {
			return true
		}
	}
	if cleanLogin := strings.ToLower(strings.TrimSpace(githubLogin)); cleanLogin != "" {
		if getAdminGithubLogins()[cleanLogin] {
			return true
		}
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
		},
	})
}
