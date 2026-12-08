package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHandleCodeRun_SuccessPython(t *testing.T) {
	var captured pistonExecuteRequest
	mockPiston := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&captured); err != nil {
			t.Fatalf("failed to decode piston request: %v", err)
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(pistonExecuteResponse{
			Language: "python",
			Version:  "3.10.0",
			Run: &pistonStageOutput{
				Stdout: "Halo, ExCode\n",
				Stderr: "",
				Code:   0,
			},
		})
	}))
	defer mockPiston.Close()

	t.Setenv("PISTON_API_URL", mockPiston.URL)

	mux := http.NewServeMux()
	registerCodeRunnerRoutes(mux)

	body := `{"language":"python","code":"print('Halo, ExCode')","file_name":"Testing.py"}`
	req := httptest.NewRequest(http.MethodPost, "/api/code/run", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()

	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	if captured.Language != "python" || len(captured.Files) != 1 || captured.Files[0].Name != "Testing.py" {
		t.Fatalf("unexpected piston payload: %+v", captured)
	}

	var apiResp struct {
		Success bool          `json:"success"`
		Data    codeRunResult `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &apiResp); err != nil {
		t.Fatalf("failed to parse response: %v", err)
	}
	if !apiResp.Success || apiResp.Data.Stdout != "Halo, ExCode\n" || apiResp.Data.ExitCode != 0 {
		t.Fatalf("unexpected apiResp: %+v", apiResp)
	}
}

func TestHandleCodeRun_JavaPublicClassNameResolution(t *testing.T) {
	var captured pistonExecuteRequest
	mockPiston := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewDecoder(r.Body).Decode(&captured)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(pistonExecuteResponse{
			Language: "java",
			Version:  "15.0.2",
			Run: &pistonStageOutput{
				Stdout: "Halo dari Testing.java!\n",
				Code:   0,
			},
		})
	}))
	defer mockPiston.Close()

	t.Setenv("PISTON_API_URL", mockPiston.URL)

	mux := http.NewServeMux()
	registerCodeRunnerRoutes(mux)

	body := `{"language":"java","code":"public class Testing {\n public static void main(String[] args) { System.out.println(\"Halo\"); }\n}","file_name":"Untitled"}`
	req := httptest.NewRequest(http.MethodPost, "/api/code/run", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()

	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if len(captured.Files) != 1 || captured.Files[0].Name != "Testing.java" {
		t.Fatalf("expected Java filename Testing.java, got %+v", captured.Files)
	}
}

func TestHandleCodeRun_UnsupportedLanguage(t *testing.T) {
	mux := http.NewServeMux()
	registerCodeRunnerRoutes(mux)

	req := httptest.NewRequest(http.MethodPost, "/api/code/run", bytes.NewBufferString(`{"language":"brainfuck","code":"++++"}`))
	rec := httptest.NewRecorder()

	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for unsupported language, got %d", rec.Code)
	}
}
