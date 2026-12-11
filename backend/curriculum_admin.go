package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type CustomCurriculumFile struct {
	Name string `json:"name"`
	Code string `json:"code"`
}

type CustomCurriculumQuestion struct {
	ID                 string                 `json:"id"`
	LanguageID         string                 `json:"languageId"`
	NodeID             string                 `json:"nodeId"`
	Kind               string                 `json:"kind"` // "flow-quiz" | "bug-hunt" | "multi-file-flow"
	Prompt             string                 `json:"prompt"`
	Hint               string                 `json:"hint,omitempty"`
	Files              []CustomCurriculumFile `json:"files"`
	ActiveFileIndex    int                    `json:"activeFileIndex,omitempty"`
	FocusLine          int                    `json:"focusLine,omitempty"`
	Options            []string               `json:"options,omitempty"`
	CorrectOptionIndex int                    `json:"correctOptionIndex,omitempty"`
	BugFileIndex       int                    `json:"bugFileIndex,omitempty"`
	BugLine            int                    `json:"bugLine,omitempty"`
	Explanation        string                 `json:"explanation"`
	CreatedBy          string                 `json:"createdBy,omitempty"`
	UpdatedAt          int64                  `json:"updatedAt"`
}

var customCurriculumStore = struct {
	sync.RWMutex
	loaded    bool
	questions map[string]CustomCurriculumQuestion
}{
	questions: make(map[string]CustomCurriculumQuestion),
}

func resolveCustomQuestionsFilePath() string {
	if custom := strings.TrimSpace(os.Getenv("CUSTOM_QUESTIONS_FILE")); custom != "" {
		return custom
	}
	return filepath.Join("data", "custom_questions.json")
}

func ensureCustomQuestionsLoadedLocked() {
	if customCurriculumStore.loaded {
		return
	}
	customCurriculumStore.loaded = true
	raw, err := os.ReadFile(resolveCustomQuestionsFilePath())
	if err != nil {
		return
	}
	var list []CustomCurriculumQuestion
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	for _, q := range list {
		if q.ID != "" {
			customCurriculumStore.questions[q.ID] = q
		}
	}
}

func persistCustomQuestionsLocked() {
	list := make([]CustomCurriculumQuestion, 0, len(customCurriculumStore.questions))
	for _, q := range customCurriculumStore.questions {
		list = append(list, q)
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].UpdatedAt > list[j].UpdatedAt
	})

	target := resolveCustomQuestionsFilePath()
	_ = os.MkdirAll(filepath.Dir(target), 0o755)
	if raw, err := json.MarshalIndent(list, "", "  "); err == nil {
		_ = os.WriteFile(target, raw, 0o644)
	}
}

func registerCurriculumRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/curriculum/custom", enableCORS(handleGetCustomCurriculum))
	mux.HandleFunc("/api/admin/curriculum/questions", enableCORS(handleAdminCurriculumQuestions))
}

func handleGetCustomCurriculum(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	langFilter := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("language")))

	customCurriculumStore.Lock()
	ensureCustomQuestionsLoadedLocked()
	out := make([]CustomCurriculumQuestion, 0, len(customCurriculumStore.questions))
	for _, q := range customCurriculumStore.questions {
		if langFilter != "" && strings.ToLower(q.LanguageID) != langFilter {
			continue
		}
		out = append(out, q)
	}
	customCurriculumStore.Unlock()

	sort.Slice(out, func(i, j int) bool {
		return out[i].UpdatedAt < out[j].UpdatedAt
	})

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Soal kurikulum custom dimuat",
		Data:    out,
	})
}

func handleAdminCurriculumQuestions(w http.ResponseWriter, r *http.Request) {
	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{
			Success: false,
			Message: "Akses ditolak: hanya admin yang dapat mengelola soal kurikulum.",
		})
		return
	}

	switch r.Method {
	case http.MethodPost:
		var req CustomCurriculumQuestion
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload JSON tidak valid"})
			return
		}

		req.LanguageID = strings.ToLower(strings.TrimSpace(req.LanguageID))
		req.NodeID = strings.TrimSpace(req.NodeID)
		req.Kind = strings.TrimSpace(req.Kind)
		req.Prompt = strings.TrimSpace(req.Prompt)
		req.Explanation = strings.TrimSpace(req.Explanation)

		if req.LanguageID == "" || req.NodeID == "" || req.Prompt == "" || len(req.Files) == 0 {
			sendJSON(w, http.StatusBadRequest, Response{
				Success: false,
				Message: "Bahasa, level target, pertanyaan, dan minimal 1 file kode wajib diisi.",
			})
			return
		}
		if req.Kind != "flow-quiz" && req.Kind != "bug-hunt" && req.Kind != "multi-file-flow" {
			req.Kind = "flow-quiz"
		}
		if strings.TrimSpace(req.ID) == "" {
			req.ID = "custom-" + time.Now().UTC().Format("20060102150405")
		}
		if req.CreatedBy == "" {
			if email != "" {
				req.CreatedBy = email
			} else {
				req.CreatedBy = ghLogin
			}
		}
		req.UpdatedAt = time.Now().UnixMilli()

		customCurriculumStore.Lock()
		ensureCustomQuestionsLoadedLocked()
		customCurriculumStore.questions[req.ID] = req
		persistCustomQuestionsLocked()
		customCurriculumStore.Unlock()
		go dbUpsertCustomQuestion(req)

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Soal berhasil disimpan",
			Data:    req,
		})

	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if id == "" {
			var body struct {
				ID string `json:"id"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			id = strings.TrimSpace(body.ID)
		}
		if id == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "ID soal wajib diisi"})
			return
		}

		customCurriculumStore.Lock()
		ensureCustomQuestionsLoadedLocked()
		delete(customCurriculumStore.questions, id)
		persistCustomQuestionsLocked()
		customCurriculumStore.Unlock()
		go dbDeleteCustomQuestion(id)

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Soal berhasil dihapus",
		})

	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST atau DELETE"})
	}
}
