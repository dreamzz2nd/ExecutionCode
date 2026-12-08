package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHandleAdminMe_Roles(t *testing.T) {
	t.Setenv("ADMIN_EMAILS", "admin@excode.biz.id")
	t.Setenv("ADMIN_GITHUB_LOGINS", "bossdev")

	mux := http.NewServeMux()
	registerAdminRoutes(mux)

	// Non-admin user
	reqUser := httptest.NewRequest(http.MethodGet, "/api/admin/me?email=siswa@excode.biz.id", nil)
	recUser := httptest.NewRecorder()
	mux.ServeHTTP(recUser, reqUser)
	if recUser.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", recUser.Code)
	}
	var respUser struct {
		Data struct {
			Role    string `json:"role"`
			IsAdmin bool   `json:"is_admin"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recUser.Body.Bytes(), &respUser)
	if respUser.Data.IsAdmin || respUser.Data.Role != "user" {
		t.Fatalf("expected user role, got %+v", respUser.Data)
	}

	// Admin user
	reqAdmin := httptest.NewRequest(http.MethodGet, "/api/admin/me?email=admin@excode.biz.id", nil)
	recAdmin := httptest.NewRecorder()
	mux.ServeHTTP(recAdmin, reqAdmin)
	var respAdmin struct {
		Data struct {
			Role    string `json:"role"`
			IsAdmin bool   `json:"is_admin"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recAdmin.Body.Bytes(), &respAdmin)
	if !respAdmin.Data.IsAdmin || respAdmin.Data.Role != "admin" {
		t.Fatalf("expected admin role, got %+v", respAdmin.Data)
	}
}

func TestHandleAdminOverview_ForbiddenForNonAdmin(t *testing.T) {
	t.Setenv("ADMIN_EMAILS", "admin@excode.biz.id")
	t.Setenv("ADMIN_GITHUB_LOGINS", "bossdev")

	mux := http.NewServeMux()
	registerAdminRoutes(mux)

	req := httptest.NewRequest(http.MethodGet, "/api/admin/overview", nil)
	req.Header.Set("X-Admin-Email", "guest@gmail.com")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for non-admin, got %d", rec.Code)
	}

	reqOk := httptest.NewRequest(http.MethodGet, "/api/admin/overview", nil)
	reqOk.Header.Set("X-Admin-Email", "admin@excode.biz.id")
	recOk := httptest.NewRecorder()
	mux.ServeHTTP(recOk, reqOk)

	if recOk.Code != http.StatusOK {
		t.Fatalf("expected 200 for admin, got %d", recOk.Code)
	}
}
