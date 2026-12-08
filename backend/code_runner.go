package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const defaultPistonURL = "https://emkc.org/api/v2/piston/execute"

var pistonHTTPClient = &http.Client{
	Timeout: 20 * time.Second,
}

var javaPublicClassPattern = regexp.MustCompile(`\bpublic\s+class\s+([A-Za-z_][A-Za-z0-9_]*)`)

type runtimeTarget struct {
	PistonLanguage string
	Version        string
	DefaultFile    string
}

var supportedRuntimes = map[string]runtimeTarget{
	"python":     {PistonLanguage: "python", Version: "3.10.0", DefaultFile: "main.py"},
	"php":        {PistonLanguage: "php", Version: "8.2.3", DefaultFile: "main.php"},
	"go":         {PistonLanguage: "go", Version: "1.16.2", DefaultFile: "main.go"},
	"java":       {PistonLanguage: "java", Version: "15.0.2", DefaultFile: "Main.java"},
	"cpp":        {PistonLanguage: "c++", Version: "10.2.0", DefaultFile: "main.cpp"},
	"c":          {PistonLanguage: "c", Version: "10.2.0", DefaultFile: "main.c"},
	"csharp":     {PistonLanguage: "csharp", Version: "6.12.0", DefaultFile: "Program.cs"},
	"rust":       {PistonLanguage: "rust", Version: "1.68.2", DefaultFile: "main.rs"},
	"ruby":       {PistonLanguage: "ruby", Version: "3.0.1", DefaultFile: "main.rb"},
	"typescript": {PistonLanguage: "typescript", Version: "5.0.3", DefaultFile: "main.ts"},
	"kotlin":     {PistonLanguage: "kotlin", Version: "1.8.20", DefaultFile: "Main.kt"},
	"swift":      {PistonLanguage: "swift", Version: "5.3.3", DefaultFile: "main.swift"},
	"dart":       {PistonLanguage: "dart", Version: "2.19.6", DefaultFile: "main.dart"},
	"bash":       {PistonLanguage: "bash", Version: "5.2.0", DefaultFile: "script.sh"},
	"lua":        {PistonLanguage: "lua", Version: "5.4.4", DefaultFile: "main.lua"},
	"r":          {PistonLanguage: "rscript", Version: "4.1.1", DefaultFile: "main.r"},
	"perl":       {PistonLanguage: "perl", Version: "5.36.0", DefaultFile: "main.pl"},
	"scala":      {PistonLanguage: "scala", Version: "3.2.2", DefaultFile: "Main.scala"},
	"elixir":     {PistonLanguage: "elixir", Version: "1.11.3", DefaultFile: "main.exs"},
	"javascript": {PistonLanguage: "javascript", Version: "18.15.0", DefaultFile: "main.js"},
}

type codeRunRequest struct {
	Language string `json:"language"`
	Code     string `json:"code"`
	FileName string `json:"file_name,omitempty"`
	Stdin    string `json:"stdin,omitempty"`
}

type codeRunResult struct {
	Language      string `json:"language"`
	Version       string `json:"version"`
	Stdout        string `json:"stdout"`
	Stderr        string `json:"stderr"`
	CompileOutput string `json:"compile_output,omitempty"`
	ExitCode      int    `json:"exit_code"`
}

type pistonFile struct {
	Name    string `json:"name,omitempty"`
	Content string `json:"content"`
}

type pistonExecuteRequest struct {
	Language string       `json:"language"`
	Version  string       `json:"version"`
	Files    []pistonFile `json:"files"`
	Stdin    string       `json:"stdin,omitempty"`
}

type pistonStageOutput struct {
	Stdout string `json:"stdout"`
	Stderr string `json:"stderr"`
	Output string `json:"output"`
	Code   int    `json:"code"`
}

type pistonExecuteResponse struct {
	Language string             `json:"language"`
	Version  string             `json:"version"`
	Compile  *pistonStageOutput `json:"compile,omitempty"`
	Run      *pistonStageOutput `json:"run,omitempty"`
	Message  string             `json:"message,omitempty"`
}

func registerCodeRunnerRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/code/run", enableCORS(handleCodeRun))
}

func resolvePistonURL() string {
	if custom := strings.TrimSpace(os.Getenv("PISTON_API_URL")); custom != "" {
		return custom
	}
	return defaultPistonURL
}

func resolveExecutionFileName(lang string, target runtimeTarget, requestedFile string, code string) string {
	if lang == "java" {
		if matches := javaPublicClassPattern.FindStringSubmatch(code); len(matches) == 2 {
			return matches[1] + ".java"
		}
	}
	base := strings.TrimSpace(filepath.Base(requestedFile))
	if base != "" && base != "." && base != string(filepath.Separator) {
		return base
	}
	return target.DefaultFile
}

func handleCodeRun(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{
			Success: false,
			Message: "Metode harus POST",
		})
		return
	}

	var req codeRunRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 512*1024)).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Payload JSON tidak valid",
		})
		return
	}

	langKey := strings.ToLower(strings.TrimSpace(req.Language))
	target, ok := supportedRuntimes[langKey]
	if !ok {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: fmt.Sprintf("Bahasa %q belum didukung oleh runner backend", req.Language),
		})
		return
	}

	if strings.TrimSpace(req.Code) == "" {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Kode tidak boleh kosong",
		})
		return
	}

	execFileName := resolveExecutionFileName(langKey, target, req.FileName, req.Code)
	pistonPayload := pistonExecuteRequest{
		Language: target.PistonLanguage,
		Version:  target.Version,
		Files: []pistonFile{
			{
				Name:    execFileName,
				Content: req.Code,
			},
		},
		Stdin: req.Stdin,
	}

	bodyBytes, err := json.Marshal(pistonPayload)
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{
			Success: false,
			Message: "Gagal menyiapkan permintaan eksekusi",
		})
		return
	}

	upstreamReq, err := http.NewRequestWithContext(r.Context(), http.MethodPost, resolvePistonURL(), bytes.NewReader(bodyBytes))
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{
			Success: false,
			Message: "Gagal membuat request ke runner",
		})
		return
	}
	upstreamReq.Header.Set("Content-Type", "application/json")

	resp, err := pistonHTTPClient.Do(upstreamReq)
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Gagal terhubung ke sandbox eksekusi kode: " + err.Error(),
		})
		return
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 1024*1024))
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Gagal membaca respons dari sandbox eksekusi kode",
		})
		return
	}

	var pistonResp pistonExecuteResponse
	if err := json.Unmarshal(respBytes, &pistonResp); err != nil {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Respons sandbox eksekusi kode tidak valid",
		})
		return
	}

	if resp.StatusCode >= 400 {
		msg := strings.TrimSpace(pistonResp.Message)
		if msg == "" {
			msg = fmt.Sprintf("Sandbox eksekusi mengembalikan status %d", resp.StatusCode)
		}
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: msg,
		})
		return
	}

	result := codeRunResult{
		Language: pistonResp.Language,
		Version:  pistonResp.Version,
	}

	if pistonResp.Compile != nil {
		compileErr := strings.TrimSpace(pistonResp.Compile.Stderr)
		if compileErr == "" {
			compileErr = strings.TrimSpace(pistonResp.Compile.Output)
		}
		if pistonResp.Compile.Code != 0 || compileErr != "" {
			result.CompileOutput = compileErr
			if pistonResp.Compile.Code != 0 {
				result.ExitCode = pistonResp.Compile.Code
			}
		}
	}

	if pistonResp.Run != nil {
		result.Stdout = pistonResp.Run.Stdout
		result.Stderr = pistonResp.Run.Stderr
		if pistonResp.Run.Code != 0 || result.ExitCode == 0 {
			result.ExitCode = pistonResp.Run.Code
		}
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Eksekusi selesai",
		Data:    result,
	})
}
