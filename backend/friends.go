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
	WeeklyXP         int    `json:"weekly_xp"`
	WeeklyXPWeekKey  string `json:"weekly_xp_week_key,omitempty"`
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
	ID                string        `json:"id"`
	Username          string        `json:"username"`
	DisplayName       string        `json:"display_name"`
	Email             string        `json:"email,omitempty"`
	AvatarURL         string        `json:"avatar_url,omitempty"`
	GithubLogin       string        `json:"github_login,omitempty"`
	SelectedLanguages []string      `json:"selected_languages,omitempty"`
	Status            string        `json:"status"`
	LastActiveAt      int64         `json:"last_active_at"`
	Bio               string        `json:"bio"`
	Badges            []string      `json:"badges"`
	ProfileTheme      *ProfileTheme `json:"profile_theme,omitempty"`
	Stats             FriendStats   `json:"stats"`
}

type FriendshipRecord struct {
	ID         string `json:"id"`
	FromUserID string `json:"from_user_id"`
	ToUserID   string `json:"to_user_id"`
	Status     string `json:"status"` // "pending" | "accepted"
	CreatedAt  int64  `json:"created_at"`
	UpdatedAt  int64  `json:"updated_at"`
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
	UserID            string        `json:"user_id"`
	Username          string        `json:"username"`
	DisplayName       string        `json:"display_name"`
	Email             string        `json:"email,omitempty"`
	AvatarURL         string        `json:"avatar_url,omitempty"`
	GithubLogin       string        `json:"github_login,omitempty"`
	SelectedLanguages []string      `json:"selected_languages,omitempty"`
	Bio               string        `json:"bio,omitempty"`
	Offline           bool          `json:"offline,omitempty"`
	ProfileTheme      *ProfileTheme `json:"profile_theme,omitempty"`
	Stats             FriendStats   `json:"stats"`
}

type AddFriendRequest struct {
	UserID         string         `json:"user_id"`
	TargetUserID   string         `json:"target_user_id,omitempty"`
	FriendUsername string         `json:"friend_username,omitempty"`
	FromProfile    *FriendProfile `json:"from_profile,omitempty"`
	TargetProfile  *FriendProfile `json:"target_profile,omitempty"`
}

type RespondFriendRequest struct {
	UserID string `json:"user_id"`
	PairID string `json:"pair_id"`
	Action string `json:"action"` // "accept" | "reject" | "remove"
}

type SendMessageRequest struct {
	ID         string `json:"id,omitempty"`
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Text       string `json:"text"`
}

var friendsStore = struct {
	sync.RWMutex
	directory   map[string]FriendProfile
	friendships map[string]FriendshipRecord // pairID -> record
	messages    map[string][]PrivateMessage // pairID -> messages
	subscribers map[string]map[chan string]struct{}
}{
	directory:   make(map[string]FriendProfile),
	friendships: make(map[string]FriendshipRecord),
	messages:    make(map[string][]PrivateMessage),
	subscribers: make(map[string]map[chan string]struct{}),
}

func pushFriendsSSE(userID string, payload map[string]any) {
	if userID == "" {
		return
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	msg := string(raw)
	friendsStore.RLock()
	subs := friendsStore.subscribers[userID]
	targets := make([]chan string, 0, len(subs))
	for ch := range subs {
		targets = append(targets, ch)
	}
	friendsStore.RUnlock()
	for _, ch := range targets {
		select {
		case ch <- msg:
		default:
		}
	}
}

func conversationKey(a, b string) string {
	if a < b {
		return a + "::" + b
	}
	return b + "::" + a
}

func resolvePairParticipants(pairID string) (string, string, bool) {
	if strings.Contains(pairID, "__") {
		parts := strings.SplitN(pairID, "__", 2)
		if len(parts) == 2 && parts[0] != "" && parts[1] != "" {
			return parts[0], parts[1], true
		}
	}
	if strings.Contains(pairID, "::") {
		parts := strings.SplitN(pairID, "::", 2)
		if len(parts) == 2 && parts[0] != "" && parts[1] != "" {
			return parts[0], parts[1], true
		}
	}
	return "", "", false
}

func computeLiveStatus(p FriendProfile, nowMs int64) FriendProfile {
	if p.Status == "offline" && nowMs-p.LastActiveAt > 0 {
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
	mux.HandleFunc("/api/friends/search", enableCORS(handleFriendsSearch))
	mux.HandleFunc("/api/friends/heartbeat", enableCORS(handleFriendsHeartbeat))
	mux.HandleFunc("/api/friends/add", enableCORS(handleFriendsAdd))
	mux.HandleFunc("/api/friends/respond", enableCORS(handleFriendsRespond))
	mux.HandleFunc("/api/friends/messages", enableCORS(handleFriendsMessages))
	mux.HandleFunc("/api/friends/stream", enableCORS(handleFriendsStream))
	mux.HandleFunc("/api/leaderboard", enableCORS(handleLeaderboard))
}

func currentISOWeekStart(now time.Time) time.Time {
	local := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	weekday := int(local.Weekday()) // 0 = Sunday, 1 = Monday
	diffToMonday := 1 - weekday
	if weekday == 0 {
		diffToMonday = -6
	}
	return local.AddDate(0, 0, diffToMonday)
}

func effectiveWeeklyXP(p FriendProfile, activeWeekKey string, activeWeekStartMs int64) int {
	if p.Stats.WeeklyXPWeekKey != "" {
		if p.Stats.WeeklyXPWeekKey == activeWeekKey {
			if p.Stats.WeeklyXP > 0 {
				return p.Stats.WeeklyXP
			}
			return 0
		}
		return 0
	}
	if p.LastActiveAt >= activeWeekStartMs && p.Stats.XP > 0 {
		return p.Stats.XP
	}
	return 0
}

func handleFriendsStream(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}
	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	if userID == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id wajib diisi"})
		return
	}
	flusher, ok := w.(http.Flusher)
	if !ok {
		sendJSON(w, http.StatusInternalServerError, Response{Success: false, Message: "Streaming tidak didukung"})
		return
	}
	rc := http.NewResponseController(w)
	_ = rc.SetWriteDeadline(time.Time{})

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	ch := make(chan string, 16)
	friendsStore.Lock()
	if friendsStore.subscribers[userID] == nil {
		friendsStore.subscribers[userID] = make(map[chan string]struct{})
	}
	friendsStore.subscribers[userID][ch] = struct{}{}
	friendsStore.Unlock()

	defer func() {
		friendsStore.Lock()
		if subs := friendsStore.subscribers[userID]; subs != nil {
			delete(subs, ch)
			if len(subs) == 0 {
				delete(friendsStore.subscribers, userID)
			}
		}
		friendsStore.Unlock()
	}()

	_, _ = fmt.Fprintf(w, "data: {\"type\":\"connected\"}\n\n")
	flusher.Flush()

	ticker := time.NewTicker(20 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case payload := <-ch:
			_, _ = fmt.Fprintf(w, "data: %s\n\n", payload)
			flusher.Flush()
		case <-ticker.C:
			_, _ = fmt.Fprintf(w, ": keepalive\n\n")
			flusher.Flush()
		}
	}
}

func handleLeaderboard(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	now := time.Now()
	nowMs := now.UnixMilli()
	monday := currentISOWeekStart(now)
	activeWeekKey := strings.TrimSpace(r.URL.Query().Get("week_key"))
	if activeWeekKey == "" {
		activeWeekKey = monday.Format("2006-01-02")
	}
	activeWeekStartMs := monday.UnixMilli()
	if parsed, err := time.ParseInLocation("2006-01-02", activeWeekKey, now.Location()); err == nil {
		activeWeekStartMs = parsed.UnixMilli()
	}

	friendsStore.RLock()
	users := make([]FriendProfile, 0, len(friendsStore.directory))
	for _, p := range friendsStore.directory {
		live := computeLiveStatus(p, nowMs)
		live.Stats.WeeklyXP = effectiveWeeklyXP(live, activeWeekKey, activeWeekStartMs)
		live.Stats.WeeklyXPWeekKey = activeWeekKey
		users = append(users, live)
	}
	friendsStore.RUnlock()

	sort.Slice(users, func(i, j int) bool {
		if users[i].Stats.WeeklyXP != users[j].Stats.WeeklyXP {
			return users[i].Stats.WeeklyXP > users[j].Stats.WeeklyXP
		}
		if users[i].Stats.XP != users[j].Stats.XP {
			return users[i].Stats.XP > users[j].Stats.XP
		}
		return users[i].DisplayName < users[j].DisplayName
	})

	if len(users) > 100 {
		users = users[:100]
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Papan skor mingguan dimuat",
		Data: map[string]any{
			"week_key": activeWeekKey,
			"users":    users,
		},
	})
}

func handleFriendsList(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	if userID == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id wajib diisi"})
		return
	}
	nowMs := time.Now().UnixMilli()

	friendsStore.RLock()
	defer friendsStore.RUnlock()

	friends := make([]FriendProfile, 0)
	incoming := make([]map[string]any, 0)
	outgoing := make([]map[string]any, 0)

	for _, rec := range friendsStore.friendships {
		if rec.FromUserID != userID && rec.ToUserID != userID {
			continue
		}
		peerID := rec.ToUserID
		if rec.FromUserID != userID {
			peerID = rec.FromUserID
		}
		peer, ok := friendsStore.directory[peerID]
		if !ok {
			continue
		}
		livePeer := computeLiveStatus(peer, nowMs)
		if rec.Status == "accepted" {
			friends = append(friends, livePeer)
		} else if rec.ToUserID == userID {
			incoming = append(incoming, map[string]any{
				"pair_id":    rec.ID,
				"created_at": rec.CreatedAt,
				"user":       livePeer,
			})
		} else {
			outgoing = append(outgoing, map[string]any{
				"pair_id":    rec.ID,
				"created_at": rec.CreatedAt,
				"user":       livePeer,
			})
		}
	}

	sort.Slice(friends, func(i, j int) bool {
		if friends[i].Status != friends[j].Status {
			return friends[i].Status == "online"
		}
		return friends[i].Stats.XP > friends[j].Stats.XP
	})

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Daftar teman berhasil dimuat",
		Data: map[string]any{
			"friends":           friends,
			"incoming_requests": incoming,
			"outgoing_requests": outgoing,
		},
	})
}

func handleFriendsSearch(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}

	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	q := strings.ToLower(strings.TrimPrefix(strings.TrimSpace(r.URL.Query().Get("q")), "@"))
	nowMs := time.Now().UnixMilli()

	friendsStore.RLock()
	defer friendsStore.RUnlock()

	results := make([]FriendProfile, 0)
	for _, p := range friendsStore.directory {
		if p.ID == userID {
			continue
		}
		if q != "" {
			matchUser := strings.Contains(strings.ToLower(p.Username), q)
			matchName := strings.Contains(strings.ToLower(p.DisplayName), q)
			matchEmail := strings.Contains(strings.ToLower(p.Email), q)
			if !matchUser && !matchName && !matchEmail {
				continue
			}
		}
		results = append(results, computeLiveStatus(p, nowMs))
	}

	sort.Slice(results, func(i, j int) bool {
		if results[i].Status != results[j].Status {
			return results[i].Status == "online"
		}
		return results[i].DisplayName < results[j].DisplayName
	})
	if len(results) > 30 {
		results = results[:30]
	}

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Hasil pencarian pengguna",
		Data: map[string]any{
			"users": results,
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
	bio := strings.TrimSpace(req.Bio)
	if bio == "" {
		bio = "Aktif belajar di ExCode."
	}

	status := "online"
	if req.Offline {
		status = "offline"
	}

	nowMs := time.Now().UnixMilli()
	profile := FriendProfile{
		ID:                userID,
		Username:          username,
		DisplayName:       displayName,
		Email:             strings.TrimSpace(req.Email),
		AvatarURL:         strings.TrimSpace(req.AvatarURL),
		GithubLogin:       strings.TrimSpace(req.GithubLogin),
		SelectedLanguages: req.SelectedLanguages,
		Status:            status,
		LastActiveAt:      nowMs,
		Bio:               bio,
		Badges:            []string{"Pembelajar ExCode"},
		ProfileTheme:      req.ProfileTheme,
		Stats:             req.Stats,
	}
	friendsStore.Lock()
	friendsStore.directory[userID] = profile
	friendsStore.Unlock()
	go dbUpsertUser(profile)

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Status pengguna diperbarui",
		Data: map[string]any{
			"status":         status,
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
	targetID := strings.TrimSpace(req.TargetUserID)
	targetUsername := strings.ToLower(strings.TrimPrefix(strings.TrimSpace(req.FriendUsername), "@"))
	if userID == "" || (targetID == "" && targetUsername == "") {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id dan target teman wajib diisi"})
		return
	}

	nowMs := time.Now().UnixMilli()
	friendsStore.Lock()
	defer friendsStore.Unlock()

	if req.FromProfile != nil && strings.TrimSpace(req.FromProfile.ID) != "" {
		friendsStore.directory[req.FromProfile.ID] = *req.FromProfile
		go dbUpsertUser(*req.FromProfile)
	}
	if req.TargetProfile != nil && strings.TrimSpace(req.TargetProfile.ID) != "" {
		friendsStore.directory[req.TargetProfile.ID] = *req.TargetProfile
		go dbUpsertUser(*req.TargetProfile)
	}

	var matched *FriendProfile
	if targetID != "" {
		if p, ok := friendsStore.directory[targetID]; ok && p.ID != userID {
			cp := computeLiveStatus(p, nowMs)
			matched = &cp
		}
	}
	if matched == nil && targetUsername != "" {
		for _, p := range friendsStore.directory {
			if p.ID != userID && (strings.ToLower(p.Username) == targetUsername || strings.ToLower(p.Email) == targetUsername || strings.ToLower(p.ID) == targetUsername) {
				cp := computeLiveStatus(p, nowMs)
				matched = &cp
				break
			}
		}
	}

	if matched == nil {
		sendJSON(w, http.StatusNotFound, Response{
			Success: false,
			Message: "Pengguna tidak ditemukan. Pastikan teman sudah terdaftar dan pernah login di ExCode.",
		})
		return
	}

	pairID := conversationKey(userID, matched.ID)
	if existing, ok := friendsStore.friendships[pairID]; ok {
		if existing.Status == "pending" && existing.ToUserID == userID {
			existing.Status = "accepted"
			existing.UpdatedAt = nowMs
			friendsStore.friendships[pairID] = existing
			go dbUpsertFriendship(existing)
		}
		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Status pertemanan diperbarui",
			Data: map[string]any{
				"friend":     matched,
				"friendship": existing,
			},
		})
		return
	}

	rec := FriendshipRecord{
		ID:         pairID,
		FromUserID: userID,
		ToUserID:   matched.ID,
		Status:     "pending",
		CreatedAt:  nowMs,
		UpdatedAt:  nowMs,
	}
	friendsStore.friendships[pairID] = rec
	go dbUpsertFriendship(rec)

	var senderProfile *FriendProfile
	if sp, ok := friendsStore.directory[userID]; ok {
		live := computeLiveStatus(sp, nowMs)
		senderProfile = &live
	}

	go pushFriendsSSE(matched.ID, map[string]any{
		"type":         "friend_request",
		"pair_id":      pairID,
		"from_user_id": userID,
		"created_at":   nowMs,
		"from_profile": senderProfile,
	})
	go pushFriendsSSE(userID, map[string]any{"type": "friends_update", "pair_id": pairID})

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: "Permintaan pertemanan terkirim",
		Data: map[string]any{
			"friend":     matched,
			"friendship": rec,
		},
	})
}

func handleFriendsRespond(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}

	var req RespondFriendRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
		return
	}

	userID := strings.TrimSpace(req.UserID)
	pairID := strings.TrimSpace(req.PairID)
	action := strings.ToLower(strings.TrimSpace(req.Action))
	if userID == "" || pairID == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id dan pair_id wajib diisi"})
		return
	}

	friendsStore.Lock()
	defer friendsStore.Unlock()

	resolvedKey := pairID
	rec, ok := friendsStore.friendships[resolvedKey]
	if !ok {
		if a, b, parsed := resolvePairParticipants(pairID); parsed {
			altKey := conversationKey(a, b)
			if altRec, altOk := friendsStore.friendships[altKey]; altOk {
				resolvedKey = altKey
				rec = altRec
				ok = true
			} else if action == "accept" && (a == userID || b == userID) {
				otherID := a
				if a == userID {
					otherID = b
				}
				rec = FriendshipRecord{
					ID:         altKey,
					FromUserID: otherID,
					ToUserID:   userID,
					Status:     "pending",
					CreatedAt:  time.Now().UnixMilli(),
					UpdatedAt:  time.Now().UnixMilli(),
				}
				resolvedKey = altKey
				ok = true
			}
		}
	}
	if !ok || (rec.FromUserID != userID && rec.ToUserID != userID) {
		if action == "reject" || action == "remove" {
			sendJSON(w, http.StatusOK, Response{Success: true, Message: "Pertemanan dihapus"})
			return
		}
		sendJSON(w, http.StatusNotFound, Response{Success: false, Message: "Permintaan pertemanan tidak ditemukan"})
		return
	}

	switch action {
	case "accept":
		if rec.ToUserID != userID {
			sendJSON(w, http.StatusForbidden, Response{Success: false, Message: "Hanya penerima yang dapat menerima permintaan ini"})
			return
		}
		rec.Status = "accepted"
		rec.UpdatedAt = time.Now().UnixMilli()
		friendsStore.friendships[resolvedKey] = rec
		go dbUpsertFriendship(rec)
		go pushFriendsSSE(rec.FromUserID, map[string]any{"type": "friends_update", "action": "accept", "pair_id": resolvedKey})
		go pushFriendsSSE(rec.ToUserID, map[string]any{"type": "friends_update", "action": "accept", "pair_id": resolvedKey})
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Permintaan pertemanan diterima", Data: map[string]any{"friendship": rec}})
	case "reject", "remove":
		delete(friendsStore.friendships, resolvedKey)
		go dbDeleteFriendship(resolvedKey)
		go pushFriendsSSE(rec.FromUserID, map[string]any{"type": "friends_update", "action": action, "pair_id": resolvedKey})
		go pushFriendsSSE(rec.ToUserID, map[string]any{"type": "friends_update", "action": action, "pair_id": resolvedKey})
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Pertemanan dihapus"})
	default:
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Aksi tidak valid"})
	}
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
		msgID := strings.TrimSpace(req.ID)
		if msgID == "" || len(msgID) > 120 {
			msgID = fmt.Sprintf("msg-%d-%d", nowMs, time.Now().UnixNano()%10000)
		}
		msg := PrivateMessage{
			ID:         msgID,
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
		go dbInsertMessage(key, msg)

		go pushFriendsSSE(receiverID, map[string]any{"type": "private_message", "sender_id": senderID, "message": msg})
		go pushFriendsSSE(senderID, map[string]any{"type": "private_message", "sender_id": senderID, "message": msg})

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
