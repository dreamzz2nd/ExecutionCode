package main

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	sessionCookieName    = "excode_gh_session"
	oauthStateCookieName = "excode_gh_oauth_state"
	sessionTTL           = 7 * 24 * time.Hour
	oauthStateTTL        = 10 * time.Minute
)

var (
	repoSegmentPattern = regexp.MustCompile(`^[A-Za-z0-9._-]+$`)
	codeFilePattern    = regexp.MustCompile(`(?i)\.(js|ts|jsx|tsx|py|php|go|java|c|cpp|rb|svelte)$`)
	ghHTTPClient       = &http.Client{Timeout: 15 * time.Second}

	ephemeralKeyOnce sync.Once
	ephemeralKey     []byte
)

type githubSession struct {
	AccessToken string `json:"access_token"`
	Login       string `json:"login"`
	Name        string `json:"name"`
	AvatarURL   string `json:"avatar_url"`
	ExpiresAt   int64  `json:"exp"`
}

type githubUserPublic struct {
	Login     string `json:"login"`
	Name      string `json:"name"`
	AvatarURL string `json:"avatar_url"`
}

type githubRepoSummary struct {
	Name          string `json:"name"`
	FullName      string `json:"full_name"`
	Description   string `json:"description"`
	Language      string `json:"language"`
	DefaultBranch string `json:"default_branch"`
	Private       bool   `json:"private"`
}

type githubFileNode struct {
	Path string `json:"path"`
	Type string `json:"type"`
}

func getSessionKey() []byte {
	if secret := strings.TrimSpace(os.Getenv("SESSION_SECRET")); secret != "" {
		sum := sha256.Sum256([]byte(secret))
		return sum[:]
	}
	ephemeralKeyOnce.Do(func() {
		log.Println("[WARN] SESSION_SECRET is not set; generating an ephemeral session key (sessions will reset on restart)")
		key := make([]byte, 32)
		if _, err := rand.Read(key); err != nil {
			log.Fatalf("failed to generate ephemeral session key: %v", err)
		}
		ephemeralKey = key
	})
	return ephemeralKey
}

func isHTTPSRequest(r *http.Request) bool {
	if r.TLS != nil {
		return true
	}
	return strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

func getRequestOrigin(r *http.Request) string {
	scheme := "http"
	if isHTTPSRequest(r) {
		scheme = "https"
	}
	host := r.Header.Get("X-Forwarded-Host")
	if host == "" {
		host = r.Host
	}
	return fmt.Sprintf("%s://%s", scheme, host)
}

func getFrontendRedirectURL(r *http.Request, query string) string {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("FRONTEND_URL")), "/")
	if base == "" {
		base = "/"
	} else {
		base += "/"
	}
	if query == "" {
		return base
	}
	return base + "?" + query
}

func getGithubCallbackURL(r *http.Request) string {
	if cb := strings.TrimSpace(os.Getenv("GITHUB_CALLBACK_URL")); cb != "" {
		return cb
	}
	return getRequestOrigin(r) + "/api/auth/github/callback"
}

func sealSession(w http.ResponseWriter, r *http.Request, sess githubSession) error {
	payload, err := json.Marshal(sess)
	if err != nil {
		return err
	}
	block, err := aes.NewCipher(getSessionKey())
	if err != nil {
		return err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return err
	}
	sealed := gcm.Seal(nonce, nonce, payload, nil)
	encoded := base64.RawURLEncoding.EncodeToString(sealed)

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    encoded,
		Path:     "/",
		MaxAge:   int(sessionTTL.Seconds()),
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   isHTTPSRequest(r),
	})
	return nil
}

func readSession(r *http.Request) (*githubSession, error) {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil {
		return nil, err
	}
	raw, err := base64.RawURLEncoding.DecodeString(cookie.Value)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(getSessionKey())
	if err != nil {
		return nil, err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}
	if len(raw) < gcm.NonceSize() {
		return nil, errors.New("invalid session payload")
	}
	nonce, ciphertext := raw[:gcm.NonceSize()], raw[gcm.NonceSize():]
	plaintext, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return nil, err
	}
	var sess githubSession
	if err := json.Unmarshal(plaintext, &sess); err != nil {
		return nil, err
	}
	if sess.AccessToken == "" || time.Now().Unix() > sess.ExpiresAt {
		return nil, errors.New("session expired")
	}
	return &sess, nil
}

func clearCookie(w http.ResponseWriter, r *http.Request, name, path string) {
	http.SetCookie(w, &http.Cookie{
		Name:     name,
		Value:    "",
		Path:     path,
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   isHTTPSRequest(r),
	})
}

func doGitHubJSON(ctx context.Context, method, targetURL, token string, body io.Reader, accept string) ([]byte, int, error) {
	req, err := http.NewRequestWithContext(ctx, method, targetURL, body)
	if err != nil {
		return nil, 0, err
	}
	if accept == "" {
		accept = "application/vnd.github.v3+json"
	}
	req.Header.Set("Accept", accept)
	req.Header.Set("User-Agent", "ExCode-App")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := ghHTTPClient.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	data, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return nil, resp.StatusCode, err
	}
	return data, resp.StatusCode, nil
}

func isValidRepoFullName(fullName string) (string, string, bool) {
	parts := strings.Split(fullName, "/")
	if len(parts) != 2 {
		return "", "", false
	}
	owner, repo := parts[0], parts[1]
	if owner == "." || owner == ".." || repo == "." || repo == ".." {
		return "", "", false
	}
	if !repoSegmentPattern.MatchString(owner) || !repoSegmentPattern.MatchString(repo) {
		return "", "", false
	}
	return owner, repo, true
}

func escapeGitHubPath(rawPath string) (string, bool) {
	trimmed := strings.Trim(rawPath, "/")
	if trimmed == "" {
		return "", false
	}
	segments := strings.Split(trimmed, "/")
	escaped := make([]string, 0, len(segments))
	for _, seg := range segments {
		if seg == "" || seg == "." || seg == ".." {
			return "", false
		}
		escaped = append(escaped, url.PathEscape(seg))
	}
	return strings.Join(escaped, "/"), true
}

func registerGitHubRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/auth/github/login", enableCORS(handleGitHubLogin))
	mux.HandleFunc("/api/auth/github/callback", enableCORS(handleGitHubCallback))
	mux.HandleFunc("/api/auth/me", enableCORS(handleAuthMe))
	mux.HandleFunc("/api/auth/logout", enableCORS(handleAuthLogout))
	mux.HandleFunc("/api/github/repos", enableCORS(handleGitHubRepos))
	mux.HandleFunc("/api/github/tree", enableCORS(handleGitHubTree))
	mux.HandleFunc("/api/github/file", enableCORS(handleGitHubFile))
}

func handleGitHubLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	clientID := strings.TrimSpace(os.Getenv("GITHUB_CLIENT_ID"))
	if clientID == "" {
		q := url.Values{}
		q.Set("github_auth_error", "oauth_not_configured")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	stateBytes := make([]byte, 16)
	if _, err := rand.Read(stateBytes); err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{Success: false, Message: "Gagal membuat OAuth state"})
		return
	}
	state := hex.EncodeToString(stateBytes)

	http.SetCookie(w, &http.Cookie{
		Name:     oauthStateCookieName,
		Value:    state,
		Path:     "/api/auth/github/callback",
		MaxAge:   int(oauthStateTTL.Seconds()),
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   isHTTPSRequest(r),
	})

	params := url.Values{}
	params.Set("client_id", clientID)
	params.Set("redirect_uri", getGithubCallbackURL(r))
	params.Set("scope", "repo read:user")
	params.Set("state", state)

	http.Redirect(w, r, "https://github.com/login/oauth/authorize?"+params.Encode(), http.StatusFound)
}

func handleGitHubCallback(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	defer clearCookie(w, r, oauthStateCookieName, "/api/auth/github/callback")

	if ghErr := r.URL.Query().Get("error"); ghErr != "" {
		q := url.Values{}
		q.Set("github_auth_error", ghErr)
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	code := r.URL.Query().Get("code")
	state := r.URL.Query().Get("state")
	stateCookie, err := r.Cookie(oauthStateCookieName)
	if err != nil || code == "" || state == "" || len(state) != len(stateCookie.Value) ||
		subtle.ConstantTimeCompare([]byte(state), []byte(stateCookie.Value)) != 1 {
		q := url.Values{}
		q.Set("github_auth_error", "invalid_state")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	clientID := strings.TrimSpace(os.Getenv("GITHUB_CLIENT_ID"))
	clientSecret := strings.TrimSpace(os.Getenv("GITHUB_CLIENT_SECRET"))
	if clientID == "" || clientSecret == "" {
		q := url.Values{}
		q.Set("github_auth_error", "oauth_not_configured")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	tokenReqBody, _ := json.Marshal(map[string]string{
		"client_id":     clientID,
		"client_secret": clientSecret,
		"code":          code,
		"redirect_uri":  getGithubCallbackURL(r),
	})

	rawTokenResp, status, err := doGitHubJSON(
		r.Context(),
		http.MethodPost,
		"https://github.com/login/oauth/access_token",
		"",
		strings.NewReader(string(tokenReqBody)),
		"application/json",
	)
	if err != nil || status >= 400 {
		q := url.Values{}
		q.Set("github_auth_error", "token_exchange_failed")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	var tokenData struct {
		AccessToken string `json:"access_token"`
		Error       string `json:"error"`
	}
	if err := json.Unmarshal(rawTokenResp, &tokenData); err != nil || tokenData.AccessToken == "" {
		q := url.Values{}
		q.Set("github_auth_error", "token_missing")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	rawUserResp, userStatus, err := doGitHubJSON(
		r.Context(),
		http.MethodGet,
		"https://api.github.com/user",
		tokenData.AccessToken,
		nil,
		"",
	)
	if err != nil || userStatus != http.StatusOK {
		q := url.Values{}
		q.Set("github_auth_error", "user_fetch_failed")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	var ghUser githubUserPublic
	if err := json.Unmarshal(rawUserResp, &ghUser); err != nil || ghUser.Login == "" {
		q := url.Values{}
		q.Set("github_auth_error", "user_parse_failed")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	sess := githubSession{
		AccessToken: tokenData.AccessToken,
		Login:       ghUser.Login,
		Name:        ghUser.Name,
		AvatarURL:   ghUser.AvatarURL,
		ExpiresAt:   time.Now().Add(sessionTTL).Unix(),
	}
	if err := sealSession(w, r, sess); err != nil {
		q := url.Values{}
		q.Set("github_auth_error", "session_error")
		http.Redirect(w, r, getFrontendRedirectURL(r, q.Encode()), http.StatusFound)
		return
	}

	http.Redirect(w, r, getFrontendRedirectURL(r, "github_connected=1"), http.StatusFound)
}

func handleAuthMe(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	sess, err := readSession(r)
	if err != nil {
		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Belum login GitHub",
			Data: map[string]any{
				"authenticated": false,
			},
		})
		return
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Terautentikasi dengan GitHub",
		Data: map[string]any{
			"authenticated": true,
			"user": githubUserPublic{
				Login:     sess.Login,
				Name:      sess.Name,
				AvatarURL: sess.AvatarURL,
			},
		},
	})
}

func handleAuthLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}
	clearCookie(w, r, sessionCookieName, "/")
	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Berhasil logout dari GitHub",
	})
}

func handleGitHubRepos(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	sess, _ := readSession(r)
	token := ""
	if sess != nil {
		token = sess.AccessToken
	}

	username := strings.TrimSpace(r.URL.Query().Get("username"))
	var targetURL string
	if username != "" {
		targetURL = fmt.Sprintf("https://api.github.com/users/%s/repos?sort=updated&per_page=50", url.PathEscape(username))
	} else {
		if token == "" {
			sendJSON(w, http.StatusUnauthorized, Response{
				Success: false,
				Message: "Silakan login GitHub terlebih dahulu untuk memuat repositori akun Anda.",
			})
			return
		}
		targetURL = "https://api.github.com/user/repos?affiliation=owner,collaborator,organization_member&sort=updated&per_page=100"
	}

	raw, status, err := doGitHubJSON(r.Context(), http.MethodGet, targetURL, token, nil, "")
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Gagal menghubungi GitHub API"})
		return
	}
	if status == http.StatusUnauthorized {
		clearCookie(w, r, sessionCookieName, "/")
		sendJSON(w, http.StatusUnauthorized, Response{Success: false, Message: "Sesi GitHub kedaluwarsa. Silakan login ulang."})
		return
	}
	if status != http.StatusOK {
		sendJSON(w, status, Response{Success: false, Message: "Gagal mengambil daftar repositori dari GitHub."})
		return
	}

	var repos []githubRepoSummary
	if err := json.Unmarshal(raw, &repos); err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Respons GitHub tidak valid"})
		return
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Daftar repositori berhasil diambil",
		Data:    repos,
	})
}

func handleGitHubTree(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	repo := strings.TrimSpace(r.URL.Query().Get("repo"))
	owner, name, ok := isValidRepoFullName(repo)
	if !ok {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Parameter repo tidak valid"})
		return
	}

	branch := strings.TrimSpace(r.URL.Query().Get("branch"))
	if branch == "" {
		branch = "main"
	}

	token := ""
	if sess, err := readSession(r); err == nil {
		token = sess.AccessToken
	}

	targetURL := fmt.Sprintf(
		"https://api.github.com/repos/%s/%s/git/trees/%s?recursive=1",
		url.PathEscape(owner),
		url.PathEscape(name),
		url.PathEscape(branch),
	)

	raw, status, err := doGitHubJSON(r.Context(), http.MethodGet, targetURL, token, nil, "")
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Gagal menghubungi GitHub API"})
		return
	}
	if status == http.StatusUnauthorized {
		clearCookie(w, r, sessionCookieName, "/")
		sendJSON(w, http.StatusUnauthorized, Response{Success: false, Message: "Sesi GitHub kedaluwarsa. Silakan login ulang."})
		return
	}
	if status != http.StatusOK {
		sendJSON(w, status, Response{Success: false, Message: "Gagal membaca struktur file repositori ini."})
		return
	}

	var treeResp struct {
		Tree []githubFileNode `json:"tree"`
	}
	if err := json.Unmarshal(raw, &treeResp); err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Respons struktur repo tidak valid"})
		return
	}

	filtered := make([]githubFileNode, 0, 100)
	for _, item := range treeResp.Tree {
		if item.Type == "blob" && codeFilePattern.MatchString(item.Path) {
			filtered = append(filtered, item)
			if len(filtered) >= 100 {
				break
			}
		}
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Daftar file berhasil diambil",
		Data:    filtered,
	})
}

func handleGitHubFile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
		return
	}

	repo := strings.TrimSpace(r.URL.Query().Get("repo"))
	owner, name, ok := isValidRepoFullName(repo)
	if !ok {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Parameter repo tidak valid"})
		return
	}

	escapedFilePath, ok := escapeGitHubPath(r.URL.Query().Get("path"))
	if !ok {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Parameter path file tidak valid"})
		return
	}

	token := ""
	if sess, err := readSession(r); err == nil {
		token = sess.AccessToken
	}

	targetURL := fmt.Sprintf(
		"https://api.github.com/repos/%s/%s/contents/%s",
		url.PathEscape(owner),
		url.PathEscape(name),
		escapedFilePath,
	)
	if branch := strings.TrimSpace(r.URL.Query().Get("branch")); branch != "" {
		targetURL += "?ref=" + url.QueryEscape(branch)
	}

	raw, status, err := doGitHubJSON(r.Context(), http.MethodGet, targetURL, token, nil, "")
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Gagal menghubungi GitHub API"})
		return
	}
	if status == http.StatusUnauthorized {
		clearCookie(w, r, sessionCookieName, "/")
		sendJSON(w, http.StatusUnauthorized, Response{Success: false, Message: "Sesi GitHub kedaluwarsa. Silakan login ulang."})
		return
	}
	if status != http.StatusOK {
		sendJSON(w, status, Response{Success: false, Message: "Gagal mengunduh isi file dari GitHub."})
		return
	}

	var fileResp struct {
		Path     string `json:"path"`
		Content  string `json:"content"`
		Encoding string `json:"encoding"`
		Size     int    `json:"size"`
	}
	if err := json.Unmarshal(raw, &fileResp); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Path yang dipilih bukan file teks."})
		return
	}

	decoded := fileResp.Content
	if fileResp.Encoding == "base64" {
		cleaned := strings.NewReplacer("\n", "", "\r", "").Replace(fileResp.Content)
		bytesOut, err := base64.StdEncoding.DecodeString(cleaned)
		if err != nil {
			sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Gagal mendekode isi file Base64"})
			return
		}
		decoded = string(bytesOut)
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Isi file berhasil diambil",
		Data: map[string]any{
			"path":    fileResp.Path,
			"content": decoded,
			"size":    fileResp.Size,
		},
	})
}
