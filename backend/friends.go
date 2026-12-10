package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

type FriendStats struct {
	XP               int    `json:"xp"`
	Streak           int    `json:"streak"`
	Energy           int    `json:"energy"`
	Hearts           int    `json:"hearts"`
	CompletedLessons int    `json:"completed_lessons"`
	CorrectQuizzes   int    `json:"correct_quizzes"`
	AccuracyPercent  int    `json:"accuracy_percent"`
	FavoriteLanguage string `json:"favorite_language"`
	RankTitle        string `json:"rank_title"`
}

type ProfileTheme struct {
	PresetID     string `json:"preset_id"`
	PrimaryColor string `json:"primary_color"`
	AccentColor  string `json:"accent_color"`
}

type FriendProfile struct {
	ID           string        `json:"id"`
	Username     string        `json:"username"`
	DisplayName  string        `json:"display_name"`
	AvatarURL    string        `json:"avatar_url,omitempty"`
	Status       string        `json:"status"`
	LastActiveAt int64         `json:"last_active_at"`
	Bio          string        `json:"bio"`
	Badges       []string      `json:"badges"`
	ProfileTheme *ProfileTheme `json:"profile_theme,omitempty"`
	Stats        FriendStats   `json:"stats"`
}

type PrivateMessage struct {
	ID         string `json:"id"`
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text"`
	CreatedAt  int64  `json:"created_at"`
	Read       bool   `json:"read"`
}

type HeartbeatRequest struct {
	UserID       string        `json:"user_id"`
	Username     string        `json:"username"`
	DisplayName  string        `json:"display_name"`
	AvatarURL    string        `json:"avatar_url,omitempty"`
	ProfileTheme *ProfileTheme `json:"profile_theme,omitempty"`
	Stats        FriendStats   `json:"stats"`
}

type AddFriendRequest struct {
	UserID         string `json:"user_id"`
	FriendUsername string `json:"friend_username"`
}

type SendMessageRequest struct {
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text"`
}

var friendsStore = struct {
	sync.RWMutex
	directory   map[string]FriendProfile
	friendships map[string][]string
	messages    map[string][]PrivateMessage
}{
	directory:   make(map[string]FriendProfile),
	friendships: make(map[string][]string),
	messages:    make(map[string][]PrivateMessage),
}

func init() {
	now := time.Now().UnixMilli()
	seeds := []FriendProfile{
		{
			ID:           "friend:raka",
			Username:     "rakapratama",
			DisplayName:  "Raka Pratama",
			Status:       "online",
			LastActiveAt: now - 30_000,
			Bio:          "Sedang bedah alur async JavaScript & Node.js.",
			Badges:       []string{"Penjelajah JS", "Streak 7 Hari", "Bug Hunter"},
			ProfileTheme: &ProfileTheme{PresetID: "sunset-amber", PrimaryColor: "#f59e0b", AccentColor: "#ef4444"},
			Stats: FriendStats{
				XP:               480,
				Streak:           7,
				Energy:           8,
				Hearts:           5,
				CompletedLessons: 14,
				CorrectQuizzes:   42,
				AccuracyPercent:  92,
				FavoriteLanguage: "javascript",
				RankTitle:        "Arsitek Kode",
			},
		},
		{
			ID:           "friend:sinta",
			Username:     "sintawijaya",
			DisplayName:  "Sinta Wijaya",
			Status:       "online",
			LastActiveAt: now - 45_000,
			Bio:          "Fokus latihan Python & struktur data harian.",
			Badges:       []string{"Master Python", "Rajin Misi"},
			ProfileTheme: &ProfileTheme{PresetID: "ocean-pulse", PrimaryColor: "#0ea5e9", AccentColor: "#6366f1"},
			Stats: FriendStats{
				XP:               340,
				Streak:           5,
				Energy:           6,
				Hearts:           5,
				CompletedLessons: 11,
				CorrectQuizzes:   31,
				AccuracyPercent:  89,
				FavoriteLanguage: "python",
				RankTitle:        "Analis Alur",
			},
		},
		{
			ID:           "friend:bima",
			Username:     "bimasaputra",
			DisplayName:  "Bima Saputra",
			Status:       "offline",
			LastActiveAt: now - 42*60_000,
			Bio:          "Lagi eksplorasi backend Go & REST API.",
			Badges:       []string{"Gopher Pemula"},
			ProfileTheme: &ProfileTheme{PresetID: "cyber-teal", PrimaryColor: "#14b8a6", AccentColor: "#0284c7"},
			Stats: FriendStats{
				XP:               195,
				Streak:           3,
				Energy:           4,
				Hearts:           4,
				CompletedLessons: 6,
				CorrectQuizzes:   18,
				AccuracyPercent:  84,
				FavoriteLanguage: "go",
				RankTitle:        "Perintis Kode",
			},
		},
		{
			ID:           "friend:nadia",
			Username:     "nadiakusuma",
			DisplayName:  "Nadia Kusuma",
			Status:       "online",
			LastActiveAt: now - 15_000,
			Bio:          "Suka tantangan cari bug PHP & TypeScript.",
			Badges:       []string{"Detektif Bug", "Teman Aktif"},
			ProfileTheme: &ProfileTheme{PresetID: "berry-violet", PrimaryColor: "#8b5cf6", AccentColor: "#ec4899"},
			Stats: FriendStats{
				XP:               290,
				Streak:           6,
				Energy:           7,
				Hearts:           5,
				CompletedLessons: 9,
				CorrectQuizzes:   27,
				AccuracyPercent:  90,
				FavoriteLanguage: "typescript",
				RankTitle:        "Pemburu Bug",
			},
		},
	}

	for _, s := range seeds {
		friendsStore.directory[s.ID] = s
	}
}

func conversationKey(a, b string) string {
	if a < b {
		return a + "::" + b
	}
	return b + "::" + a
}

func computeLiveStatus(p FriendProfile, nowMs int64) FriendProfile {
	if strings.HasPrefix(p.ID, "friend:") {
		return p
	}
	if nowMs-p.LastActiveAt <= 2*60_000 {
		p.Status = "online"
	} else {
		p.Status = "offline"
	}
	return p
}

func registerFriendsRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/friends/list", enableCORS(handleFriendsList))
	mux.HandleFunc("/api/friends/heartbeat", enableCORS(handleFriendsHeartbeat))
	mux.HandleFunc("/api/friends/add", enableCORS(handleFriendsAdd))
	mux.HandleFunc("/api/friends/messages", enableCORS(handleFriendsMessages))
}

func handleFriendsList(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	nowMs := time.Now().UnixMilli()

	friendsStore.RLock()
	defer friendsStore.RUnlock()

	seen := make(map[string]bool)
	out := make([]FriendProfile, 0, len(friendsStore.directory))

	if userID != "" {
		for _, fid := range friendsStore.friendships[userID] {
			if p, ok := friendsStore.directory[fid]; ok && fid != userID {
				seen[fid] = true
				out = append(out, computeLiveStatus(p, nowMs))
			}
		}
	}

	for id, p := range friendsStore.directory {
		if id == userID || seen[id] {
			continue
		}
		if strings.HasPrefix(id, "friend:") {
			out = append(out, computeLiveStatus(p, nowMs))
		}
	}

	sort.Slice(out, func(i, j int) bool {
		if out[i].Status != out[j].Status {
			return out[i].Status == "online"
		}
		return out[i].Stats.XP > out[j].Stats.XP
	})

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Daftar teman berhasil dimuat",
		Data: map[string]any{
			"friends": out,
		},
	})
}

func handleFriendsHeartbeat(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}

	var req HeartbeatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
		return
	}

	userID := strings.TrimSpace(req.UserID)
	if userID == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id wajib diisi"})
		return
	}

	username := strings.ToLower(strings.TrimSpace(req.Username))
	if username == "" {
		username = strings.ToLower(strings.ReplaceAll(userID, ":", "_"))
	}
	displayName := strings.TrimSpace(req.DisplayName)
	if displayName == "" {
		displayName = username
	}
	if req.Stats.RankTitle == "" {
		req.Stats.RankTitle = "Pembelajar Aktif"
	}
	if req.Stats.FavoriteLanguage == "" {
		req.Stats.FavoriteLanguage = "javascript"
	}

	nowMs := time.Now().UnixMilli()
	friendsStore.Lock()
	friendsStore.directory[userID] = FriendProfile{
		ID:           userID,
		Username:     username,
		DisplayName:  displayName,
		AvatarURL:    strings.TrimSpace(req.AvatarURL),
		Status:       "online",
		LastActiveAt: nowMs,
		Bio:          "Aktif belajar di ExCode.",
		Badges:       []string{"Pembelajar ExCode"},
		ProfileTheme: req.ProfileTheme,
		Stats:        req.Stats,
	}
	friendsStore.Unlock()

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Status online diperbarui",
		Data: map[string]any{
			"status":         "online",
			"last_active_at": nowMs,
		},
	})
}

func handleFriendsAdd(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}

	var req AddFriendRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
		return
	}

	userID := strings.TrimSpace(req.UserID)
	target := strings.ToLower(strings.TrimPrefix(strings.TrimSpace(req.FriendUsername), "@"))
	if userID == "" || target == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id dan username teman wajib diisi"})
		return
	}

	nowMs := time.Now().UnixMilli()
	friendsStore.Lock()
	defer friendsStore.Unlock()

	var matched *FriendProfile
	for _, p := range friendsStore.directory {
		if p.ID != userID && (strings.ToLower(p.Username) == target || strings.ToLower(p.ID) == target) {
			cp := computeLiveStatus(p, nowMs)
			matched = &cp
			break
		}
	}

	if matched == nil {
		newID := "friend:custom:" + target
		runes := []rune(target)
		display := strings.ToUpper(string(runes[:1])) + string(runes[1:])
		created := FriendProfile{
			ID:           newID,
			Username:     target,
			DisplayName:  display,
			Status:       "offline",
			LastActiveAt: nowMs - 15*60_000,
			Bio:          "Teman belajar baru di ExCode.",
			Badges:       []string{"Teman Baru"},
			Stats: FriendStats{
				XP:               120,
				Streak:           1,
				Energy:           5,
				Hearts:           5,
				CompletedLessons: 2,
				CorrectQuizzes:   6,
				AccuracyPercent:  80,
				FavoriteLanguage: "javascript",
				RankTitle:        "Pembelajar Baru",
			},
		}
		friendsStore.directory[newID] = created
		matched = &created
	}

	existing := friendsStore.friendships[userID]
	alreadyAdded := false
	for _, fid := range existing {
		if fid == matched.ID {
			alreadyAdded = true
			break
		}
	}
	if !alreadyAdded {
		friendsStore.friendships[userID] = append(existing, matched.ID)
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Teman berhasil ditambahkan",
		Data: map[string]any{
			"friend": matched,
		},
	})
}

func handleFriendsMessages(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
		peerID := strings.TrimSpace(r.URL.Query().Get("peer_id"))
		if userID == "" || peerID == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id dan peer_id wajib diisi"})
			return
		}
		key := conversationKey(userID, peerID)
		friendsStore.RLock()
		src := friendsStore.messages[key]
		msgs := make([]PrivateMessage, len(src))
		copy(msgs, src)
		friendsStore.RUnlock()

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Pesan pribadi dimuat",
			Data: map[string]any{
				"messages": msgs,
			},
		})
	case http.MethodPost:
		var req SendMessageRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
			return
		}
		senderID := strings.TrimSpace(req.SenderID)
		receiverID := strings.TrimSpace(req.ReceiverID)
		text := strings.TrimSpace(req.Text)
		if senderID == "" || receiverID == "" || text == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Pengirim, penerima, dan isi pesan wajib diisi"})
			return
		}
		if runes := []rune(text); len(runes) > 1000 {
			text = string(runes[:1000])
		}

		nowMs := time.Now().UnixMilli()
		msg := PrivateMessage{
			ID:         fmt.Sprintf("msg-%d-%d", nowMs, time.Now().UnixNano()%10000),
			SenderID:   senderID,
			ReceiverID: receiverID,
			Text:       text,
			CreatedAt:  nowMs,
			Read:       false,
		}
		key := conversationKey(senderID, receiverID)

		friendsStore.Lock()
		friendsStore.messages[key] = append(friendsStore.messages[key], msg)
		if len(friendsStore.messages[key]) > 200 {
			friendsStore.messages[key] = friendsStore.messages[key][len(friendsStore.messages[key])-200:]
		}
		friendsStore.Unlock()

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Pesan terkirim",
			Data: map[string]any{
				"message": msg,
			},
		})
	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode tidak didukung"})
	}
}
