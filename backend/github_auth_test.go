package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"testing"
	"time"
)

func TestSessionSealAndReadRoundTrip(t *testing.T) {
	t.Setenv("SESSION_SECRET", "test-secret-key-for-unit-tests")

	rec := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "https://excode.vercel.app/api/auth/me", nil)
	req.Header.Set("X-Forwarded-Proto", "https")

	want := githubSession{
		AccessToken: "gho_test_token_123",
		Login:       "octocat",
		Name:        "The Octocat",
		AvatarURL:   "https://avatars.githubusercontent.com/u/583231",
		ExpiresAt:   time.Now().Add(time.Hour).Unix(),
	}
	if err := sealSession(rec, req, want); err != nil {
		t.Fatalf("sealSession failed: %v", err)
	}

	cookies := rec.Result().Cookies()
	if len(cookies) != 1 {
		t.Fatalf("expected 1 cookie, got %d", len(cookies))
	}
	if !cookies[0].HttpOnly || !cookies[0].Secure {
		t.Fatalf("expected HttpOnly and Secure cookie attributes, got HttpOnly=%v Secure=%v", cookies[0].HttpOnly, cookies[0].Secure)
	}

	readReq := httptest.NewRequest(http.MethodGet, "https://excode.vercel.app/api/auth/me", nil)
	readReq.AddCookie(cookies[0])

	got, err := readSession(readReq)
	if err != nil {
		t.Fatalf("readSession failed: %v", err)
	}
	if got.AccessToken != want.AccessToken || got.Login != want.Login {
		t.Fatalf("session mismatch: got %+v, want %+v", got, want)
	}
}

func TestRepoAndPathValidation(t *testing.T) {
	if owner, repo, ok := isValidRepoFullName("octocat/hello-world"); !ok || owner != "octocat" || repo != "hello-world" {
		t.Fatalf("expected valid repo, got ok=%v owner=%q repo=%q", ok, owner, repo)
	}
	for _, bad := range []string{"", "octocat", "../etc/passwd", "a/b/c", "./repo"} {
		if _, _, ok := isValidRepoFullName(bad); ok {
			t.Fatalf("expected invalid repo for %q", bad)
		}
	}

	if escaped, ok := escapeGitHubPath("src/lib/my file.ts"); !ok || escaped != "src/lib/my%20file.ts" {
		t.Fatalf("unexpected escaped path: ok=%v escaped=%q", ok, escaped)
	}
	for _, bad := range []string{"", "../secret", "src/../secret", "/"} {
		if _, ok := escapeGitHubPath(bad); ok {
			t.Fatalf("expected invalid path for %q", bad)
		}
	}
}

func TestGitHubLoginRedirectAndAuthMe(t *testing.T) {
	t.Setenv("GITHUB_CLIENT_ID", "test-client-id")
	defer os.Unsetenv("GITHUB_CLIENT_ID")

	mux := http.NewServeMux()
	registerGitHubRoutes(mux)

	// 1. /api/auth/github/login redirects to GitHub with repo + read:user scope
	loginReq := httptest.NewRequest(http.MethodGet, "http://localhost:5173/api/auth/github/login", nil)
	loginRec := httptest.NewRecorder()
	mux.ServeHTTP(loginRec, loginReq)

	if loginRec.Code != http.StatusFound {
		t.Fatalf("expected 302 redirect, got %d", loginRec.Code)
	}
	loc, err := url.Parse(loginRec.Header().Get("Location"))
	if err != nil {
		t.Fatalf("invalid redirect Location: %v", err)
	}
	if loc.Host != "github.com" || loc.Query().Get("scope") != "repo read:user" {
		t.Fatalf("unexpected OAuth redirect URL: %s", loc.String())
	}

	// 2. /api/auth/me without cookie returns authenticated: false
	meReq := httptest.NewRequest(http.MethodGet, "http://localhost:5173/api/auth/me", nil)
	meRec := httptest.NewRecorder()
	mux.ServeHTTP(meRec, meReq)

	if meRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", meRec.Code)
	}
	var meBody Response
	if err := json.Unmarshal(meRec.Body.Bytes(), &meBody); err != nil {
		t.Fatalf("invalid JSON from /api/auth/me: %v", err)
	}
	dataMap, _ := meBody.Data.(map[string]any)
	if auth, _ := dataMap["authenticated"].(bool); auth {
		t.Fatalf("expected authenticated=false, got true")
	}

	// 3. /api/github/repos without username and without cookie returns 401
	reposReq := httptest.NewRequest(http.MethodGet, "http://localhost:5173/api/github/repos", nil)
	reposRec := httptest.NewRecorder()
	mux.ServeHTTP(reposRec, reposReq)
	if reposRec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when unauthenticated, got %d", reposRec.Code)
	}
}

func TestExtractRepoZipFiles(t *testing.T) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)

	entries := map[string][]byte{
		"owner-repo-1234/":                         {},
		"owner-repo-1234/README.md":                []byte("# Hello"),
		"owner-repo-1234/backend/main.go":          []byte("package main\nfunc main() {}\n"),
		"owner-repo-1234/frontend/src/App.svelte":  []byte("<h1>Hi</h1>"),
		"owner-repo-1234/node_modules/a/index.js":  []byte("ignored"),
		"owner-repo-1234/assets/logo.png":          {0x89, 0x50, 0x4e, 0x47, 0x00, 0x01},
	}

	for name, content := range entries {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatalf("zip create %s: %v", name, err)
		}
		if _, err := w.Write(content); err != nil {
			t.Fatalf("zip write %s: %v", name, err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("zip close: %v", err)
	}

	files, _, err := extractRepoZipFiles(buf.Bytes(), 50, 64*1024)
	if err != nil {
		t.Fatalf("extractRepoZipFiles failed: %v", err)
	}
	if len(files) != 3 {
		t.Fatalf("expected 3 extracted text files, got %d: %+v", len(files), files)
	}
	if files[0].Path != "README.md" || files[1].Path != "backend/main.go" || files[2].Path != "frontend/src/App.svelte" {
		t.Fatalf("unexpected extracted paths: %+v", files)
	}
}
