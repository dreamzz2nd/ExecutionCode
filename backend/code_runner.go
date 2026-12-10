package main

import (
	"bytes"
	"encoding/base64"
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

const (
	defaultPistonURL = "https://emkc.org/api/v2/piston/execute"
	defaultJudge0URL = "https://ce.judge0.com/submissions?base64_encoded=true&wait=true"
)

var pistonHTTPClient = &http.Client{
	Timeout: 20 * time.Second,
}

var javaPublicClassPattern = regexp.MustCompile(`\bpublic\s+class\s+([A-Za-z_][A-Za-z0-9_]*)`)

type runtimeTarget struct {
	PistonLanguage string
	Version        string
	DefaultFile    string
	Judge0ID       int
	Judge0Version  string
}

var supportedRuntimes = map[string]runtimeTarget{
	"python":     {PistonLanguage: "python", Version: "3.10.0", DefaultFile: "main.py", Judge0ID: 109, Judge0Version: "Python 3.13.2"},
	"php":        {PistonLanguage: "php", Version: "8.2.3", DefaultFile: "main.php", Judge0ID: 98, Judge0Version: "PHP 8.3.11"},
	"go":         {PistonLanguage: "go", Version: "1.16.2", DefaultFile: "main.go", Judge0ID: 107, Judge0Version: "Go 1.23.5"},
	"java":       {PistonLanguage: "java", Version: "15.0.2", DefaultFile: "Main.java", Judge0ID: 91, Judge0Version: "JDK 17.0.6"},
	"cpp":        {PistonLanguage: "c++", Version: "10.2.0", DefaultFile: "main.cpp", Judge0ID: 105, Judge0Version: "GCC 14.1.0"},
	"c":          {PistonLanguage: "c", Version: "10.2.0", DefaultFile: "main.c", Judge0ID: 103, Judge0Version: "GCC 14.1.0"},
	"csharp":     {PistonLanguage: "csharp", Version: "6.12.0", DefaultFile: "Program.cs", Judge0ID: 51, Judge0Version: "Mono 6.6.0"},
	"rust":       {PistonLanguage: "rust", Version: "1.68.2", DefaultFile: "main.rs", Judge0ID: 108, Judge0Version: "Rust 1.85.0"},
	"ruby":       {PistonLanguage: "ruby", Version: "3.0.1", DefaultFile: "main.rb", Judge0ID: 72, Judge0Version: "Ruby 2.7.0"},
	"typescript": {PistonLanguage: "typescript", Version: "5.0.3", DefaultFile: "main.ts", Judge0ID: 101, Judge0Version: "TypeScript 5.6.2"},
	"kotlin":     {PistonLanguage: "kotlin", Version: "1.8.20", DefaultFile: "Main.kt", Judge0ID: 111, Judge0Version: "Kotlin 2.1.10"},
	"swift":      {PistonLanguage: "swift", Version: "5.3.3", DefaultFile: "main.swift", Judge0ID: 83, Judge0Version: "Swift 5.2.3"},
	"dart":       {PistonLanguage: "dart", Version: "2.19.6", DefaultFile: "main.dart", Judge0ID: 90, Judge0Version: "Dart 2.19.2"},
	"bash":       {PistonLanguage: "bash", Version: "5.2.0", DefaultFile: "script.sh", Judge0ID: 46, Judge0Version: "Bash 5.0.0"},
	"lua":        {PistonLanguage: "lua", Version: "5.4.4", DefaultFile: "main.lua", Judge0ID: 64, Judge0Version: "Lua 5.3.5"},
	"r":          {PistonLanguage: "rscript", Version: "4.1.1", DefaultFile: "main.r", Judge0ID: 99, Judge0Version: "R 4.4.1"},
	"perl":       {PistonLanguage: "perl", Version: "5.36.0", DefaultFile: "main.pl", Judge0ID: 85, Judge0Version: "Perl 5.28.1"},
	"scala":      {PistonLanguage: "scala", Version: "3.2.2", DefaultFile: "Main.scala", Judge0ID: 112, Judge0Version: "Scala 3.4.2"},
	"elixir":     {PistonLanguage: "elixir", Version: "1.11.3", DefaultFile: "main.exs", Judge0ID: 57, Judge0Version: "Elixir 1.9.4"},
	"javascript": {PistonLanguage: "javascript", Version: "18.15.0", DefaultFile: "main.js", Judge0ID: 102, Judge0Version: "Node.js 22.08.0"},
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

type judge0SubmissionRequest struct {
	SourceCode string `json:"source_code"`
	LanguageID int    `json:"language_id"`
	Stdin      string `json:"stdin,omitempty"`
}

type judge0Status struct {
	ID          int    `json:"id"`
	Description string `json:"description"`
}

type judge0SubmissionResponse struct {
	Stdout        *string       `json:"stdout"`
	Stderr        *string       `json:"stderr"`
	CompileOutput *string       `json:"compile_output"`
	Message       *string       `json:"message"`
	ExitCode      *int          `json:"exit_code"`
	Status        *judge0Status `json:"status"`
	Error         string        `json:"error,omitempty"`
}

func registerCodeRunnerRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/code/run", enableCORS(handleCodeRun))
}

func resolveJudge0URL() string {
	if custom := strings.TrimSpace(os.Getenv("JUDGE0_API_URL")); custom != "" {
		return custom
	}
	return defaultJudge0URL
}

func resolvePistonURL() string {
	if custom := strings.TrimSpace(os.Getenv("PISTON_API_URL")); custom != "" {
		return custom
	}
	return resolveJudge0URL()
}

func decodeBase64Field(encoded *string) string {
	if encoded == nil || strings.TrimSpace(*encoded) == "" {
		return ""
	}
	cleaned := strings.ReplaceAll(*encoded, "\n", "")
	cleaned = strings.ReplaceAll(cleaned, "\r", "")
	raw, err := base64.StdEncoding.DecodeString(cleaned)
	if err != nil {
		return *encoded
	}
	return string(raw)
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

	if strings.TrimSpace(os.Getenv("PISTON_API_URL")) != "" {
		executeWithPiston(w, r, langKey, target, req)
		return
	}

	executeWithJudge0(w, r, langKey, target, req)
}

func executeWithJudge0(w http.ResponseWriter, r *http.Request, langKey string, target runtimeTarget, req codeRunRequest) {
	sourceCode := req.Code
	if langKey == "java" {
		// Judge0 single-file Java compiles as Main.java, so rename any public class to Main.
		sourceCode = javaPublicClassPattern.ReplaceAllString(sourceCode, "public class Main")
	}

	payload := judge0SubmissionRequest{
		SourceCode: base64.StdEncoding.EncodeToString([]byte(sourceCode)),
		LanguageID: target.Judge0ID,
	}
	if req.Stdin != "" {
		payload.Stdin = base64.StdEncoding.EncodeToString([]byte(req.Stdin))
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{
			Success: false,
			Message: "Gagal menyiapkan permintaan eksekusi",
		})
		return
	}

	upstreamReq, err := http.NewRequestWithContext(r.Context(), http.MethodPost, resolveJudge0URL(), bytes.NewReader(bodyBytes))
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

	var jResp judge0SubmissionResponse
	if err := json.Unmarshal(respBytes, &jResp); err != nil {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Respons sandbox eksekusi kode tidak valid",
		})
		return
	}

	if resp.StatusCode >= 400 {
		msg := strings.TrimSpace(jResp.Error)
		if msg == "" && jResp.Message != nil {
			msg = strings.TrimSpace(decodeBase64Field(jResp.Message))
		}
		if msg == "" {
			msg = fmt.Sprintf("Sandbox eksekusi mengembalikan status %d", resp.StatusCode)
		}
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: msg,
		})
		return
	}

	stdout := decodeBase64Field(jResp.Stdout)
	stderr := decodeBase64Field(jResp.Stderr)
	compileOut := strings.TrimSpace(decodeBase64Field(jResp.CompileOutput))
	sysMsg := strings.TrimSpace(decodeBase64Field(jResp.Message))

	if stderr == "" && sysMsg != "" && jResp.Status != nil && jResp.Status.ID != 3 {
		stderr = sysMsg
	}

	exitCode := 0
	if jResp.ExitCode != nil {
		exitCode = *jResp.ExitCode
	} else if jResp.Status != nil && jResp.Status.ID != 3 {
		exitCode = 1
	}

	result := codeRunResult{
		Language:      langKey,
		Version:       target.Judge0Version,
		Stdout:        stdout,
		Stderr:        stderr,
		CompileOutput: compileOut,
		ExitCode:      exitCode,
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Eksekusi selesai",
		Data:    result,
	})
}

func executeWithPiston(w http.ResponseWriter, r *http.Request, langKey string, target runtimeTarget, req codeRunRequest) {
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
