package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"
)

const defaultGeminiModel = "gemini-3.5-flash-lite"

var geminiHTTPClient = &http.Client{
	Timeout: 45 * time.Second,
}

type aiFileSnippet struct {
	Path    string `json:"path"`
	Content string `json:"content"`
}

type aiAnalyzeRequest struct {
	Mode             string          `json:"mode"`
	ProjectName      string          `json:"project_name"`
	ActiveFile       string          `json:"active_file,omitempty"`
	Code             string          `json:"code,omitempty"`
	Files            []aiFileSnippet `json:"files,omitempty"`
	ExperienceLevel  string          `json:"experience_level,omitempty"`
	ExplanationStyle string          `json:"explanation_style,omitempty"`
}

type aiFlowStep struct {
	Step        int    `json:"step"`
	Title       string `json:"title"`
	Detail      string `json:"detail"`
	Execution   string `json:"execution"`
	Files       string `json:"files,omitempty"`
}

type aiFunctionItem struct {
	Name     string `json:"name"`
	File     string `json:"file"`
	Role     string `json:"role"`
	RunsWith string `json:"runs_with,omitempty"`
}

type aiUsageSnapshot struct {
	InputTokens  int `json:"input_tokens"`
	OutputTokens int `json:"output_tokens"`
	TotalTokens  int `json:"total_tokens"`
}

type aiAnalysisResult struct {
	ProjectSummary string            `json:"project_summary"`
	EntryPoints    []string          `json:"entry_points"`
	ExecutionFlow  []aiFlowStep      `json:"execution_flow"`
	Functions      []aiFunctionItem  `json:"functions"`
	ParallelNotes  string            `json:"parallel_notes"`
	Model          string            `json:"model"`
	Usage          *aiUsageSnapshot  `json:"usage,omitempty"`
}

type aiMetricEvent struct {
	Timestamp    int64  `json:"timestamp"`
	Model        string `json:"model"`
	InputTokens  int    `json:"input_tokens"`
	OutputTokens int    `json:"output_tokens"`
	Status       int    `json:"status"`
	Success      bool   `json:"success"`
}

type aiMetricsSnapshot struct {
	Tier              string          `json:"tier"`
	Model             string          `json:"model"`
	TotalInputTokens  int             `json:"total_input_tokens"`
	TotalOutputTokens int             `json:"total_output_tokens"`
	TotalRequests     int             `json:"total_requests"`
	SuccessRequests   int             `json:"success_requests"`
	Error503Count     int             `json:"error_503_count"`
	ErrorOtherCount   int             `json:"error_other_count"`
	CurrentRPM        int             `json:"current_rpm"`
	PeakRPM           int             `json:"peak_rpm"`
	LimitRPM          int             `json:"limit_rpm"`
	CurrentTPM        int             `json:"current_tpm"`
	PeakTPM           int             `json:"peak_tpm"`
	LimitTPM          int             `json:"limit_tpm"`
	CurrentRPD        int             `json:"current_rpd"`
	PeakRPD           int             `json:"peak_rpd"`
	LimitRPD          int             `json:"limit_rpd"`
	RecentEvents      []aiMetricEvent `json:"recent_events"`
}

var (
	aiMetricsMu     sync.Mutex
	aiMetricEvents  []aiMetricEvent
	aiPeakRPM       int
	aiPeakTPM       int
	aiPeakRPD       int
	aiTotalInTok    int
	aiTotalOutTok   int
	aiTotalReqs     int
	aiSuccessReqs   int
	aiErr503Count   int
	aiErrOtherCount int
)

func recordGeminiCall(model string, status int, inputTok int, outputTok int, success bool) {
	now := time.Now()
	aiMetricsMu.Lock()
	defer aiMetricsMu.Unlock()

	aiTotalReqs++
	aiTotalInTok += inputTok
	aiTotalOutTok += outputTok
	if success {
		aiSuccessReqs++
	} else if status == http.StatusServiceUnavailable {
		aiErr503Count++
	} else {
		aiErrOtherCount++
	}

	aiMetricEvents = append(aiMetricEvents, aiMetricEvent{
		Timestamp:    now.UnixMilli(),
		Model:        model,
		InputTokens:  inputTok,
		OutputTokens: outputTok,
		Status:       status,
		Success:      success,
	})
	if len(aiMetricEvents) > 500 {
		aiMetricEvents = aiMetricEvents[len(aiMetricEvents)-500:]
	}

	cutoffMin := now.Add(-1 * time.Minute).UnixMilli()
	cutoffDay := now.Add(-24 * time.Hour).UnixMilli()
	rpm := 0
	tpm := 0
	rpd := 0
	for _, ev := range aiMetricEvents {
		if ev.Timestamp >= cutoffDay {
			rpd++
		}
		if ev.Timestamp >= cutoffMin {
			rpm++
			tpm += ev.InputTokens + ev.OutputTokens
		}
	}
	if rpm > aiPeakRPM {
		aiPeakRPM = rpm
	}
	if tpm > aiPeakTPM {
		aiPeakTPM = tpm
	}
	if rpd > aiPeakRPD {
		aiPeakRPD = rpd
	}
}

func getGeminiMetricsSnapshot() aiMetricsSnapshot {
	now := time.Now()
	cutoffMin := now.Add(-1 * time.Minute).UnixMilli()
	cutoffDay := now.Add(-24 * time.Hour).UnixMilli()

	aiMetricsMu.Lock()
	defer aiMetricsMu.Unlock()

	rpm := 0
	tpm := 0
	rpd := 0
	for _, ev := range aiMetricEvents {
		if ev.Timestamp >= cutoffDay {
			rpd++
		}
		if ev.Timestamp >= cutoffMin {
			rpm++
			tpm += ev.InputTokens + ev.OutputTokens
		}
	}

	recentStart := 0
	if len(aiMetricEvents) > 20 {
		recentStart = len(aiMetricEvents) - 20
	}
	recent := make([]aiMetricEvent, len(aiMetricEvents[recentStart:]))
	copy(recent, aiMetricEvents[recentStart:])

	model := strings.TrimSpace(os.Getenv("GEMINI_MODEL"))
	if model == "" {
		model = defaultGeminiModel
	}

	return aiMetricsSnapshot{
		Tier:              "Free tier",
		Model:             model,
		TotalInputTokens:  aiTotalInTok,
		TotalOutputTokens: aiTotalOutTok,
		TotalRequests:     aiTotalReqs,
		SuccessRequests:   aiSuccessReqs,
		Error503Count:     aiErr503Count,
		ErrorOtherCount:   aiErrOtherCount,
		CurrentRPM:        rpm,
		PeakRPM:           aiPeakRPM,
		LimitRPM:          15,
		CurrentTPM:        tpm,
		PeakTPM:           aiPeakTPM,
		LimitTPM:          250000,
		CurrentRPD:        rpd,
		PeakRPD:           aiPeakRPD,
		LimitRPD:          500,
		RecentEvents:      recent,
	}
}

type geminiPart struct {
	Text string `json:"text"`
}

type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}

type geminiGenerationConfig struct {
	ResponseMimeType string `json:"responseMimeType,omitempty"`
	Temperature      float64 `json:"temperature,omitempty"`
}

type geminiGenerateRequest struct {
	Contents         []geminiContent         `json:"contents"`
	GenerationConfig *geminiGenerationConfig `json:"generationConfig,omitempty"`
}

type geminiUsageMetadata struct {
	PromptTokenCount     int `json:"promptTokenCount"`
	CandidatesTokenCount int `json:"candidatesTokenCount"`
	TotalTokenCount      int `json:"totalTokenCount"`
}

type geminiGenerateResponse struct {
	Candidates []struct {
		Content struct {
			Parts []geminiPart `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
	UsageMetadata *geminiUsageMetadata `json:"usageMetadata,omitempty"`
	Error         *struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	} `json:"error,omitempty"`
}

// loadDotEnvIfPresent membaca file .env lokal tanpa menimpa env var yang sudah ada.
func loadDotEnvIfPresent(paths ...string) {
	for _, p := range paths {
		raw, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(raw), "\n") {
			trimmed := strings.TrimSpace(line)
			if trimmed == "" || strings.HasPrefix(trimmed, "#") {
				continue
			}
			eqIdx := strings.IndexByte(trimmed, '=')
			if eqIdx <= 0 {
				continue
			}
			key := strings.TrimSpace(trimmed[:eqIdx])
			val := strings.TrimSpace(trimmed[eqIdx+1:])
			val = strings.Trim(val, `"'`)
			if key != "" && os.Getenv(key) == "" {
				_ = os.Setenv(key, val)
			}
		}
	}
}

func registerGeminiRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/ai/analyze", enableCORS(handleGeminiAnalyze))
	mux.HandleFunc("/api/ai/explain-blocks", enableCORS(handleGeminiExplainBlocks))
}

type aiBlockInput struct {
	Index   int    `json:"index"`
	Title   string `json:"title"`
	Preview string `json:"preview"`
}

type aiExplainBlocksRequest struct {
	FileName         string         `json:"file_name"`
	Blocks           []aiBlockInput `json:"blocks"`
	ExperienceLevel  string         `json:"experience_level,omitempty"`
	ExplanationStyle string         `json:"explanation_style,omitempty"`
}

type aiBlockExplanation struct {
	Index       int    `json:"index"`
	Explanation string `json:"explanation"`
}

func callGeminiWithFallback(
	r *http.Request,
	primaryModel string,
	apiKey string,
	bodyBytes []byte,
) (geminiGenerateResponse, string, int, error) {
	candidates := []string{primaryModel}
	if strings.TrimSpace(os.Getenv("GEMINI_API_URL")) == "" {
		// Retry model utama sekali setelah jeda singkat jika kena high demand (503),
		// lalu coba model generasi baru lain jika tersedia.
		candidates = append(candidates, primaryModel, "gemini-3.5-flash")
	}

	var lastResp geminiGenerateResponse
	var lastStatus int
	var lastModel string

	for idx, model := range candidates {
		if idx > 0 {
			select {
			case <-time.After(1200 * time.Millisecond):
			case <-r.Context().Done():
				return lastResp, lastModel, http.StatusGatewayTimeout, r.Context().Err()
			}
		}
		lastModel = model
		endpoint := resolveGeminiEndpoint(model, apiKey)
		upstreamReq, err := http.NewRequestWithContext(r.Context(), http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
		if err != nil {
			return geminiGenerateResponse{}, model, http.StatusInternalServerError, err
		}
		upstreamReq.Header.Set("Content-Type", "application/json")

		resp, err := geminiHTTPClient.Do(upstreamReq)
		if err != nil {
			if idx == len(candidates)-1 {
				return geminiGenerateResponse{}, model, http.StatusBadGateway, err
			}
			continue
		}

		respBytes, readErr := io.ReadAll(io.LimitReader(resp.Body, 1024*1024))
		resp.Body.Close()
		if readErr != nil {
			if idx == len(candidates)-1 {
				return geminiGenerateResponse{}, model, http.StatusBadGateway, readErr
			}
			continue
		}

		var gResp geminiGenerateResponse
		if unmarshalErr := json.Unmarshal(respBytes, &gResp); unmarshalErr != nil {
			if idx == len(candidates)-1 {
				return geminiGenerateResponse{}, model, http.StatusBadGateway, unmarshalErr
			}
			continue
		}

		if resp.StatusCode < 400 && gResp.Error == nil {
			inTok, outTok := 0, 0
			if gResp.UsageMetadata != nil {
				inTok = gResp.UsageMetadata.PromptTokenCount
				outTok = gResp.UsageMetadata.CandidatesTokenCount
			}
			recordGeminiCall(model, resp.StatusCode, inTok, outTok, true)
			return gResp, model, resp.StatusCode, nil
		}

		recordGeminiCall(model, resp.StatusCode, 0, 0, false)

		errMsg := ""
		if gResp.Error != nil {
			errMsg = strings.ToLower(gResp.Error.Message)
		}

		// Jangan timpa error transient (503 high demand) dengan error "no longer available" dari model fallback
		isUnavailableForNew := strings.Contains(errMsg, "no longer available") || resp.StatusCode == http.StatusNotFound
		if idx > 0 && isUnavailableForNew && lastStatus != 0 {
			continue
		}

		lastResp = gResp
		lastStatus = resp.StatusCode

		isTransient := resp.StatusCode == http.StatusServiceUnavailable ||
			resp.StatusCode == http.StatusTooManyRequests ||
			strings.Contains(errMsg, "high demand") ||
			strings.Contains(errMsg, "try again") ||
			strings.Contains(errMsg, "overloaded")

		if !isTransient || idx == len(candidates)-1 {
			return lastResp, model, lastStatus, nil
		}
	}

	return lastResp, lastModel, lastStatus, nil
}

func handleGeminiExplainBlocks(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}

	apiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY"))
	if apiKey == "" {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "GEMINI_API_KEY belum diisi di backend/.env",
		})
		return
	}

	var req aiExplainBlocksRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 256*1024)).Decode(&req); err != nil || len(req.Blocks) == 0 {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Daftar blok tidak valid"})
		return
	}

	var b strings.Builder
	b.WriteString("Kamu adalah mentor ngoding yang ramah di ExCode. Untuk setiap blok/fungsi di bawah, JABARKAN isinya secara manusiawi dan mudah dimengerti (1-2 kalimat santai bahasa Indonesia sehari-hari).\n")
	if guidance := buildStyleGuidance(req.ExperienceLevel, req.ExplanationStyle); guidance != "" {
		b.WriteString(guidance)
	}
	b.WriteString("PENTING: Jangan cuma mengulang nama fungsi atau menulis 'Blok fungsi X'. Jabarkan langkah kerjanya di dalam (misal: mengosongkan wadah HTML dulu, lalu melooping setiap baris kode untuk ditampilkan ke layar) dan efeknya ke aplikasi!\n")
	b.WriteString("Kembalikan HANYA JSON array: [{\"index\":0,\"explanation\":\"...\"}].\n")
	b.WriteString(fmt.Sprintf("File: %s\n", req.FileName))
	for i, blk := range req.Blocks {
		if i >= 12 {
			break
		}
		preview := strings.TrimSpace(blk.Preview)
		if len(preview) > 500 {
			preview = preview[:500]
		}
		b.WriteString(fmt.Sprintf("%d) [%s]\n%s\n---\n", blk.Index, blk.Title, preview))
	}

	model := strings.TrimSpace(os.Getenv("GEMINI_MODEL"))
	if model == "" {
		model = defaultGeminiModel
	}

	payload := geminiGenerateRequest{
		Contents: []geminiContent{
			{Parts: []geminiPart{{Text: b.String()}}},
		},
		GenerationConfig: &geminiGenerationConfig{
			ResponseMimeType: "application/json",
			Temperature:      0.2,
		},
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{Success: false, Message: "Gagal menyiapkan request AI"})
		return
	}

	gResp, _, status, err := callGeminiWithFallback(r, model, apiKey, bodyBytes)
	if err != nil || status >= 400 || len(gResp.Candidates) == 0 || len(gResp.Candidates[0].Content.Parts) == 0 {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Gemini API gagal menjelaskan blok"})
		return
	}

	rawText := extractJSONFromGeminiText(gResp.Candidates[0].Content.Parts[0].Text)
	var items []aiBlockExplanation
	if err := json.Unmarshal([]byte(rawText), &items); err != nil {
		sendJSON(w, http.StatusBadGateway, Response{Success: false, Message: "Format JSON penjelasan blok tidak valid"})
		return
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Penjelasan blok selesai",
		Data:    items,
	})
}

func resolveGeminiEndpoint(model, apiKey string) string {
	if custom := strings.TrimSpace(os.Getenv("GEMINI_API_URL")); custom != "" {
		return custom
	}
	return fmt.Sprintf(
		"https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s",
		model,
		apiKey,
	)
}

func buildStyleGuidance(experienceLevel, explanationStyle string) string {
	var parts []string
	switch strings.TrimSpace(experienceLevel) {
	case "pemula":
		parts = append(parts, "Level pengguna: pemula dari nol — hindari istilah teknis berat tanpa penjelasan singkat.")
	case "dasar":
		parts = append(parts, "Level pengguna: paham dasar variabel & percabangan — jelaskan koneksi antar blok dengan jelas.")
	case "menengah":
		parts = append(parts, "Level pengguna: sudah terbiasa membuat proyek — boleh menyebut pola/struktur kode secara ringkas.")
	case "mahir":
		parts = append(parts, "Level pengguna: berpengalaman/pro — langsung sorot alur arsitektur, edge case, dan tanggung jawab fungsi.")
	}
	switch strings.TrimSpace(explanationStyle) {
	case "santai_analogi":
		parts = append(parts, "Gaya penjelasan pilihan pengguna: santai dengan analogi sehari-hari yang mudah dibayangkan.")
	case "langkah_demi_langkah":
		parts = append(parts, "Gaya penjelasan pilihan pengguna: detail langkah demi langkah mengikuti urutan eksekusi & perubahan data.")
	case "teknis_ringkas":
		parts = append(parts, "Gaya penjelasan pilihan pengguna: teknis, padat, dan langsung ke inti logika.")
	case "contoh_nyata":
		parts = append(parts, "Gaya penjelasan pilihan pengguna: fokus pada dampak nyata kode terhadap tampilan, data, atau pengalaman pengguna.")
	}
	if len(parts) == 0 {
		return ""
	}
	return strings.Join(parts, " ") + "\n"
}

func buildAnalyzePrompt(req aiAnalyzeRequest) string {
	var b strings.Builder
	b.WriteString("Kamu adalah mentor ngoding yang ramah dan asik di ExCode (seperti teman ngoding yang jago menjelaskan hal rumit jadi gampang dipahami).\n")
	b.WriteString("Gunakan bahasa Indonesia sehari-hari yang santai, natural, manusiawi, dan enak dibaca oleh pemula maupun developer — hindari bahasa kaku seperti buku teks atau terjemahan mesin.\n")
	if guidance := buildStyleGuidance(req.ExperienceLevel, req.ExplanationStyle); guidance != "" {
		b.WriteString(guidance)
	}
	b.WriteString("Jelaskan apa sebenarnya yang dilakukan proyek/file ini, mulai dari mana programnya jalan pertama kali, fungsi-fungsi utamanya ngapain aja, dan mana bagian yang jalan satu per satu vs jalan barengan.\n\n")
	b.WriteString("Kembalikan HANYA JSON valid dengan skema persis berikut:\n")
	b.WriteString(`{
  "project_summary": "ceritakan dengan bahasa santai & gampang dicerna (2-3 kalimat): aplikasi/file ini sebenarnya buat apa dan cara kerjanya secara garis besar",
  "entry_points": ["file atau fungsi yang pertama kali dijalankan saat program dibuka"],
  "execution_flow": [
    {
      "step": 1,
      "title": "judul singkat yang jelas (misal: 'Siapkan Tampilan Awal' atau 'Ambil Data dari Server')",
      "detail": "ceritakan dengan bahasa manusiawi apa yang terjadi di langkah ini dan kenapa itu dilakukan",
      "execution": "sequential | parallel | async | event",
      "files": "file terkait"
    }
  ],
  "functions": [
    {
      "name": "nama fungsi / class / route / komponen",
      "file": "path file",
      "role": "jelaskan tugasnya dengan bahasa sederhana (misal: 'Ngurus login user ke GitHub')",
      "runs_with": "kapan dia jalan / bareng sama siapa (misal: 'Baru jalan pas tombol Jalankan diklik')"
    }
  ],
  "parallel_notes": "jelaskan dengan bahasa yang gampang dibayangkan: bagian mana yang jalan barengan atau nunggu di belakang layar (misal ambil data API sambil tampilan tetap bisa diklik), atau bilang terus terang kalau semuanya jalan urut dari atas ke bawah."
}`)
	b.WriteString("\n\n")
	b.WriteString(fmt.Sprintf("Nama Proyek: %s\n", req.ProjectName))
	if req.ActiveFile != "" {
		b.WriteString(fmt.Sprintf("File Aktif: %s\n", req.ActiveFile))
	}

	if req.Code != "" {
		codeSnippet := req.Code
		if len(codeSnippet) > 12000 {
			codeSnippet = codeSnippet[:12000] + "\n... (dipotong)"
		}
		b.WriteString("\n=== KODE FILE AKTIF ===\n")
		b.WriteString(codeSnippet)
		b.WriteString("\n")
	}

	if len(req.Files) > 0 {
		b.WriteString("\n=== STRUKTUR & CUPLIKAN FILE PROYEK ===\n")
		totalChars := 0
		for i, f := range req.Files {
			if i >= 25 || totalChars > 24000 {
				break
			}
			snippet := f.Content
			if len(snippet) > 1800 {
				snippet = snippet[:1800] + "\n... (dipotong)"
			}
			totalChars += len(snippet)
			b.WriteString(fmt.Sprintf("\n--- %s ---\n%s\n", f.Path, snippet))
		}
	}

	return b.String()
}

func extractJSONFromGeminiText(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if strings.HasPrefix(trimmed, "```") {
		trimmed = strings.TrimPrefix(trimmed, "```json")
		trimmed = strings.TrimPrefix(trimmed, "```")
		trimmed = strings.TrimSuffix(trimmed, "```")
		trimmed = strings.TrimSpace(trimmed)
	}
	return trimmed
}

func handleGeminiAnalyze(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{
			Success: false,
			Message: "Metode harus POST",
		})
		return
	}

	apiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY"))
	if apiKey == "" {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "GEMINI_API_KEY belum diisi di backend/.env atau environment server.",
		})
		return
	}

	var req aiAnalyzeRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 4*1024*1024)).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Payload JSON analisis AI tidak valid",
		})
		return
	}

	if strings.TrimSpace(req.Code) == "" && len(req.Files) == 0 {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Tidak ada kode atau file proyek untuk dianalisis",
		})
		return
	}

	model := strings.TrimSpace(os.Getenv("GEMINI_MODEL"))
	if model == "" {
		model = defaultGeminiModel
	}

	payload := geminiGenerateRequest{
		Contents: []geminiContent{
			{
				Parts: []geminiPart{
					{Text: buildAnalyzePrompt(req)},
				},
			},
		},
		GenerationConfig: &geminiGenerationConfig{
			ResponseMimeType: "application/json",
			Temperature:      0.2,
		},
	}

	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		sendJSON(w, http.StatusInternalServerError, Response{
			Success: false,
			Message: "Gagal menyiapkan request ke Gemini AI",
		})
		return
	}

	gResp, usedModel, status, err := callGeminiWithFallback(r, model, apiKey, bodyBytes)
	if err != nil {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Gagal menghubungi Gemini API: " + err.Error(),
		})
		return
	}

	if status >= 400 || gResp.Error != nil {
		msg := "Gemini API mengembalikan error"
		if gResp.Error != nil && gResp.Error.Message != "" {
			if strings.Contains(strings.ToLower(gResp.Error.Message), "high demand") {
				msg = "Server Gemini AI sedang ramai sementara (high demand). Silakan klik ulang beberapa detik lagi."
			} else {
				msg = gResp.Error.Message
			}
		}
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: msg,
		})
		return
	}

	if len(gResp.Candidates) == 0 || len(gResp.Candidates[0].Content.Parts) == 0 {
		sendJSON(w, http.StatusBadGateway, Response{
			Success: false,
			Message: "Gemini AI tidak menghasilkan output analisis",
		})
		return
	}

	rawText := extractJSONFromGeminiText(gResp.Candidates[0].Content.Parts[0].Text)
	var result aiAnalysisResult
	if err := json.Unmarshal([]byte(rawText), &result); err != nil {
		result = aiAnalysisResult{
			ProjectSummary: rawText,
		}
	}
	result.Model = usedModel
	if gResp.UsageMetadata != nil {
		result.Usage = &aiUsageSnapshot{
			InputTokens:  gResp.UsageMetadata.PromptTokenCount,
			OutputTokens: gResp.UsageMetadata.CandidatesTokenCount,
			TotalTokens:  gResp.UsageMetadata.TotalTokenCount,
		}
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Analisis AI selesai",
		Data:    result,
	})
}
