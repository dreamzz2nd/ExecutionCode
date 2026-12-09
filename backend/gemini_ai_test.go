package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHandleGeminiAnalyze_MissingAPIKey(t *testing.T) {
	t.Setenv("GEMINI_API_KEY", "")

	mux := http.NewServeMux()
	registerGeminiRoutes(mux)

	req := httptest.NewRequest(http.MethodPost, "/api/ai/analyze", bytes.NewBufferString(`{"mode":"file","project_name":"demo","code":"console.log(1)"}`))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when GEMINI_API_KEY is empty, got %d", rec.Code)
	}
}

func TestHandleGeminiAnalyze_Success(t *testing.T) {
	mockGemini := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"candidates": []any{
				map[string]any{
					"content": map[string]any{
						"parts": []any{
							map[string]any{
								"text": `{"project_summary":"Aplikasi checkout JS sederhana.","entry_points":["checkoutController.js"],"execution_flow":[{"step":1,"title":"Hitung Total","detail":"Menghitung harga * porsi","execution":"sequential","files":"checkoutController.js"}],"functions":[{"name":"checkout","file":"checkoutController.js","role":"Menghitung diskon","runs_with":"Berjalan berurutan"}],"parallel_notes":"Tidak ada proses paralel, semua berjalan sekuensial."}`,
							},
						},
					},
				},
			},
		})
	}))
	defer mockGemini.Close()

	t.Setenv("GEMINI_API_KEY", "test-key")
	t.Setenv("GEMINI_API_URL", mockGemini.URL)

	mux := http.NewServeMux()
	registerGeminiRoutes(mux)

	body := `{"mode":"repo","project_name":"demo","files":[{"path":"checkoutController.js","content":"console.log('hi')"}]}`
	req := httptest.NewRequest(http.MethodPost, "/api/ai/analyze", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var apiResp struct {
		Success bool             `json:"success"`
		Data    aiAnalysisResult `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &apiResp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if !apiResp.Success || apiResp.Data.ProjectSummary == "" || len(apiResp.Data.ExecutionFlow) != 1 {
		t.Fatalf("unexpected analysis response: %+v", apiResp)
	}
}

func TestHandleGeminiExplainBlocks_Success(t *testing.T) {
	mockGemini := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"candidates": []any{
				map[string]any{
					"content": map[string]any{
						"parts": []any{
							map[string]any{
								"text": `[{"index":0,"explanation":"Bagian head ini menyiapkan judul halaman dan file CSS."}]`,
							},
						},
					},
				},
			},
		})
	}))
	defer mockGemini.Close()

	t.Setenv("GEMINI_API_KEY", "test-key")
	t.Setenv("GEMINI_API_URL", mockGemini.URL)

	mux := http.NewServeMux()
	registerGeminiRoutes(mux)

	body := `{"file_name":"index.html","blocks":[{"index":0,"title":"Bagian <head>","preview":"<head><title>ExCode</title></head>"}]}`
	req := httptest.NewRequest(http.MethodPost, "/api/ai/explain-blocks", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var apiResp struct {
		Success bool                 `json:"success"`
		Data    []aiBlockExplanation `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &apiResp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if !apiResp.Success || len(apiResp.Data) != 1 || apiResp.Data[0].Explanation == "" {
		t.Fatalf("unexpected block explanations: %+v", apiResp)
	}
}

func TestBuildAnalyzePrompt_IncludesUserPreferences(t *testing.T) {
	prompt := buildAnalyzePrompt(aiAnalyzeRequest{
		Mode:             "file",
		ProjectName:      "demo",
		ActiveFile:       "main.py",
		Code:             "print('halo')",
		ExperienceLevel:  "pemula",
		ExplanationStyle: "santai_analogi",
	})

	if !bytes.Contains([]byte(prompt), []byte("pemula dari nol")) {
		t.Fatalf("expected prompt to include experience guidance, got: %s", prompt)
	}
	if !bytes.Contains([]byte(prompt), []byte("analogi sehari-hari")) {
		t.Fatalf("expected prompt to include explanation style guidance, got: %s", prompt)
	}
}
