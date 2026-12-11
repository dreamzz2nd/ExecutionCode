package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"
)

// Response standar JSON
type Response struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

// Model Quiz yang dihasilkan
type QuizQuestion struct {
	LineNumber    int      `json:"line_number"`
	Question      string   `json:"question"`
	Options       []string `json:"options"`
	CorrectAnswer string   `json:"correct_answer"`
	Explanation   string   `json:"explanation"`
}

// Request untuk generate quiz dari potongan kode
type GenerateQuizRequest struct {
	Code     string `json:"code"`
	Language string `json:"language"`
	FilePath string `json:"file_path"`
}

// Middleware CORS agar frontend Svelte bisa request tanpa hambatan
func enableCORS(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Vary", "Origin")
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}

		next(w, r)
	}
}

// Helper kirim JSON
func sendJSON(w http.ResponseWriter, status int, payload Response) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func main() {
	loadDotEnvIfPresent(".env", "backend/.env")
	initMySQL()
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()

	// 1. Health Check
	mux.HandleFunc("/api/health", enableCORS(func(w http.ResponseWriter, r *http.Request) {
		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "ExCode Go Backend is running smoothly!",
			Data: map[string]any{
				"timestamp": time.Now().Format(time.RFC3339),
				"version":   "1.0.0",
			},
		})
	}))

	// 2. Generate Quiz Otomatis (Gemini Endpoint)
	mux.HandleFunc("/api/quiz/generate", enableCORS(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Method not allowed"})
			return
		}

		var req GenerateQuizRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
			return
		}

		// Mock / Prototype respons soal cerdas
		// Di tahap berikutnya, fungsi ini terhubung langsung ke SDK Gemini 1.5 Flash dan cache MySQL
		mockQuizzes := []QuizQuestion{
			{
				LineNumber:    12,
				Question:      "Berapa nilai variabel 'totalBelanja' setelah diskon dipotong?",
				Options:       []string{"25000", "20000", "30000", "15000"},
				CorrectAnswer: "25000",
				Explanation:   "Tepat sekali! Total belanja awal 30.000 dikurangi diskon 5.000 menjadi 25.000.",
			},
		}

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Soal kuis berhasil di-generate",
			Data: map[string]any{
				"file_path": req.FilePath,
				"quizzes":   mockQuizzes,
			},
		})
	}))

	// 3. GitHub OAuth & Repo Import Proxy
	registerGitHubRoutes(mux)

	// 4. Multi-language Code Execution Proxy
	registerCodeRunnerRoutes(mux)

	// 5. Gemini AI Code & Repo Flow Analyzer
	registerGeminiRoutes(mux)

	// 6. Admin Role & Dashboard Diagnostics
	registerAdminRoutes(mux)

	// 7. Daftar Teman, Status Online/Offline & Pesan Pribadi
	registerFriendsRoutes(mux)

	// 8. Langganan Hyper Code & Family
	registerSubscriptionRoutes(mux)
	// 8. Manajemen Soal Kurikulum Custom oleh Admin
	registerCurriculumRoutes(mux)

	// 9. Sinkronisasi Workspace & Progress Akun ke MySQL
	registerWorkspaceRoutes(mux)

	// 10. Pengaturan Random Reward & Katalog Achievement Admin
	registerRewardsAndAwardsRoutes(mux)

	server := &http.Server{
		Addr:         ":" + port,
		Handler:      mux,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
	}

	fmt.Printf("[SERVER] ExCode Backend Server berjalan di http://localhost:%s\n", port)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server error: %v", err)
	}
}
