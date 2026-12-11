package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"math/rand"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

type AdminRewardItem struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	RewardType  string `json:"reward_type"` // "xp" | "energy" | "hearts" | "streak"
	Amount      int    `json:"amount"`
	Weight      int    `json:"weight"`
	IsActive    bool   `json:"is_active"`
	CreatedBy   string `json:"created_by,omitempty"`
	UpdatedAt   int64  `json:"updated_at"`
}

type UserRewardGrant struct {
	ID          string `json:"id"`
	UserID      string `json:"user_id"`
	RewardID    string `json:"reward_id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	RewardType  string `json:"reward_type"`
	Amount      int    `json:"amount"`
	GrantedBy   string `json:"granted_by"`
	Claimed     bool   `json:"claimed"`
	CreatedAt   int64  `json:"created_at"`
	ClaimedAt   int64  `json:"claimed_at,omitempty"`
}

type AdminAwardRecord struct {
	ID        string   `json:"id"`
	Title     string   `json:"title"`
	Summary   string   `json:"summary"`
	Steps     []string `json:"steps"`
	Icon      string   `json:"icon"`
	Category  string   `json:"category"`
	Metric    string   `json:"metric"`
	Target    int      `json:"target"`
	CreatedBy string   `json:"createdBy"`
	IsActive  bool     `json:"isActive"`
	UpdatedAt int64    `json:"updatedAt,omitempty"`
}

var rewardsAwardsStore = struct {
	sync.RWMutex
	hydrated   bool
	rewardPool map[string]AdminRewardItem
	userGrants map[string][]UserRewardGrant // userID -> grants
	awards     map[string]AdminAwardRecord
}{
	rewardPool: make(map[string]AdminRewardItem),
	userGrants: make(map[string][]UserRewardGrant),
	awards:     make(map[string]AdminAwardRecord),
}

func hydrateRewardsAndAwardsFromMySQL() {
	if mysqlDB == nil {
		return
	}
	rewardsAwardsStore.Lock()
	defer rewardsAwardsStore.Unlock()
	if rewardsAwardsStore.hydrated {
		return
	}
	rewardsAwardsStore.hydrated = true

	if rows, err := mysqlDB.Query(`SELECT id, title, description, reward_type, amount, weight, is_active, created_by, updated_at FROM excode_reward_pool`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var item AdminRewardItem
			var desc, createdBy sql.NullString
			if rows.Scan(&item.ID, &item.Title, &desc, &item.RewardType, &item.Amount, &item.Weight, &item.IsActive, &createdBy, &item.UpdatedAt) == nil {
				item.Description = desc.String
				item.CreatedBy = createdBy.String
				rewardsAwardsStore.rewardPool[item.ID] = item
			}
		}
	}

	if rows, err := mysqlDB.Query(`SELECT id, user_id, reward_id, title, description, reward_type, amount, granted_by, claimed, created_at, claimed_at FROM excode_user_rewards ORDER BY created_at DESC`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var g UserRewardGrant
			var desc sql.NullString
			if rows.Scan(&g.ID, &g.UserID, &g.RewardID, &g.Title, &desc, &g.RewardType, &g.Amount, &g.GrantedBy, &g.Claimed, &g.CreatedAt, &g.ClaimedAt) == nil {
				g.Description = desc.String
				rewardsAwardsStore.userGrants[g.UserID] = append(rewardsAwardsStore.userGrants[g.UserID], g)
			}
		}
	}

	if rows, err := mysqlDB.Query(`SELECT id, title, summary, steps_json, icon, category, metric, target, is_active, created_by, updated_at FROM excode_awards_catalog`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var a AdminAwardRecord
			var stepsRaw, createdBy sql.NullString
			if rows.Scan(&a.ID, &a.Title, &a.Summary, &stepsRaw, &a.Icon, &a.Category, &a.Metric, &a.Target, &a.IsActive, &createdBy, &a.UpdatedAt) == nil {
				a.CreatedBy = createdBy.String
				if stepsRaw.Valid && stepsRaw.String != "" {
					_ = json.Unmarshal([]byte(stepsRaw.String), &a.Steps)
				}
				rewardsAwardsStore.awards[a.ID] = a
			}
		}
	}
}

func registerRewardsAndAwardsRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/admin/rewards", enableCORS(handleAdminRewardsPool))
	mux.HandleFunc("/api/admin/rewards/grant-random", enableCORS(handleAdminGrantRandomReward))
	mux.HandleFunc("/api/rewards/pending", enableCORS(handleUserPendingRewards))
	mux.HandleFunc("/api/rewards/claim", enableCORS(handleUserClaimReward))
	mux.HandleFunc("/api/awards", enableCORS(handlePublicAwards))
	mux.HandleFunc("/api/admin/awards", enableCORS(handleAdminAwardsCatalog))
}

func handleAdminRewardsPool(w http.ResponseWriter, r *http.Request) {
	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{Success: false, Message: "Akses ditolak: khusus admin."})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	switch r.Method {
	case http.MethodGet:
		rewardsAwardsStore.RLock()
		list := make([]AdminRewardItem, 0, len(rewardsAwardsStore.rewardPool))
		for _, item := range rewardsAwardsStore.rewardPool {
			list = append(list, item)
		}
		rewardsAwardsStore.RUnlock()
		sort.Slice(list, func(i, j int) bool { return list[i].UpdatedAt > list[j].UpdatedAt })
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Daftar reward dimuat", Data: list})

	case http.MethodPost:
		var req AdminRewardItem
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload JSON tidak valid"})
			return
		}
		req.Title = strings.TrimSpace(req.Title)
		req.Description = strings.TrimSpace(req.Description)
		req.RewardType = strings.ToLower(strings.TrimSpace(req.RewardType))
		if req.Title == "" || req.Amount <= 0 {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Nama reward dan jumlah (> 0) wajib diisi"})
			return
		}
		if req.RewardType != "xp" && req.RewardType != "energy" && req.RewardType != "hearts" && req.RewardType != "streak" {
			req.RewardType = "xp"
		}
		if req.Weight <= 0 {
			req.Weight = 1
		}
		if strings.TrimSpace(req.ID) == "" {
			req.ID = fmt.Sprintf("rwd-%d", time.Now().UnixNano()%1000000000)
		}
		if req.CreatedBy == "" {
			if email != "" {
				req.CreatedBy = email
			} else {
				req.CreatedBy = ghLogin
			}
		}
		req.UpdatedAt = time.Now().UnixMilli()

		rewardsAwardsStore.Lock()
		rewardsAwardsStore.rewardPool[req.ID] = req
		rewardsAwardsStore.Unlock()

		if mysqlDB != nil {
			_, _ = mysqlDB.Exec(`
				INSERT INTO excode_reward_pool (id, title, description, reward_type, amount, weight, is_active, created_by, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON DUPLICATE KEY UPDATE
					title = VALUES(title),
					description = VALUES(description),
					reward_type = VALUES(reward_type),
					amount = VALUES(amount),
					weight = VALUES(weight),
					is_active = VALUES(is_active),
					updated_at = VALUES(updated_at)
			`, req.ID, req.Title, req.Description, req.RewardType, req.Amount, req.Weight, req.IsActive, req.CreatedBy, req.UpdatedAt)
		}

		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Reward berhasil disimpan", Data: req})

	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if id == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "ID reward wajib diisi"})
			return
		}
		rewardsAwardsStore.Lock()
		delete(rewardsAwardsStore.rewardPool, id)
		rewardsAwardsStore.Unlock()
		if mysqlDB != nil {
			_, _ = mysqlDB.Exec(`DELETE FROM excode_reward_pool WHERE id = ?`, id)
		}
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Reward dihapus"})

	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode tidak didukung"})
	}
}

func pickWeightedReward(active []AdminRewardItem) AdminRewardItem {
	totalWeight := 0
	for _, item := range active {
		w := item.Weight
		if w <= 0 {
			w = 1
		}
		totalWeight += w
	}
	r := rand.Intn(totalWeight)
	acc := 0
	for _, item := range active {
		w := item.Weight
		if w <= 0 {
			w = 1
		}
		acc += w
		if r < acc {
			return item
		}
	}
	return active[0]
}

func handleAdminGrantRandomReward(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}
	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{Success: false, Message: "Akses ditolak: khusus admin."})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	var req struct {
		TargetUserID string `json:"target_user_id"` // specific user ID or "all"
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload tidak valid"})
		return
	}

	rewardsAwardsStore.RLock()
	activeRewards := make([]AdminRewardItem, 0)
	for _, item := range rewardsAwardsStore.rewardPool {
		if item.IsActive {
			activeRewards = append(activeRewards, item)
		}
	}
	rewardsAwardsStore.RUnlock()

	if len(activeRewards) == 0 {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Belum ada reward aktif di pool. Buat minimal 1 reward dulu!",
		})
		return
	}

	targetID := strings.TrimSpace(req.TargetUserID)
	var targetUserIDs []string
	if targetID == "" || strings.EqualFold(targetID, "all") {
		friendsStore.RLock()
		for id := range friendsStore.directory {
			targetUserIDs = append(targetUserIDs, id)
		}
		friendsStore.RUnlock()
	} else {
		targetUserIDs = []string{targetID}
	}

	if len(targetUserIDs) == 0 {
		sendJSON(w, http.StatusBadRequest, Response{
			Success: false,
			Message: "Belum ada user terdaftar untuk dikirimi reward.",
		})
		return
	}

	grantedBy := email
	if grantedBy == "" {
		grantedBy = ghLogin
	}
	now := time.Now().UnixMilli()
	granted := make([]UserRewardGrant, 0, len(targetUserIDs))

	rewardsAwardsStore.Lock()
	for i, uid := range targetUserIDs {
		chosen := pickWeightedReward(activeRewards)
		g := UserRewardGrant{
			ID:          fmt.Sprintf("grant-%d-%d", now, i),
			UserID:      uid,
			RewardID:    chosen.ID,
			Title:       chosen.Title,
			Description: chosen.Description,
			RewardType:  chosen.RewardType,
			Amount:      chosen.Amount,
			GrantedBy:   grantedBy,
			Claimed:     false,
			CreatedAt:   now,
		}
		rewardsAwardsStore.userGrants[uid] = append([]UserRewardGrant{g}, rewardsAwardsStore.userGrants[uid]...)
		granted = append(granted, g)

		if mysqlDB != nil {
			_, _ = mysqlDB.Exec(`
				INSERT INTO excode_user_rewards (id, user_id, reward_id, title, description, reward_type, amount, granted_by, claimed, created_at, claimed_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, 0)
			`, g.ID, g.UserID, g.RewardID, g.Title, g.Description, g.RewardType, g.Amount, g.GrantedBy, g.CreatedAt)
		}
	}
	rewardsAwardsStore.Unlock()

	sendJSON(w, http.StatusOK, Response{
		Success: true,
		Message: fmt.Sprintf("Berhasil mengacak & mengirim reward ke %d user!", len(granted)),
		Data:    granted,
	})
}

func handleUserPendingRewards(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}
	userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
	if userID == "" || userID == "guest" {
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "OK", Data: []UserRewardGrant{}})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	rewardsAwardsStore.RLock()
	grants := rewardsAwardsStore.userGrants[userID]
	pending := make([]UserRewardGrant, 0)
	for _, g := range grants {
		if !g.Claimed {
			pending = append(pending, g)
		}
	}
	rewardsAwardsStore.RUnlock()

	sendJSON(w, http.StatusOK, Response{Success: true, Message: "Reward pending dimuat", Data: pending})
}

func handleUserClaimReward(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus POST"})
		return
	}
	var req struct {
		UserID   string `json:"user_id"`
		RewardID string `json:"grant_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload tidak valid"})
		return
	}
	userID := strings.TrimSpace(req.UserID)
	grantID := strings.TrimSpace(req.RewardID)
	if userID == "" || grantID == "" {
		sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id dan grant_id wajib diisi"})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	now := time.Now().UnixMilli()
	var claimed *UserRewardGrant
	rewardsAwardsStore.Lock()
	list := rewardsAwardsStore.userGrants[userID]
	for i := range list {
		if list[i].ID == grantID && !list[i].Claimed {
			list[i].Claimed = true
			list[i].ClaimedAt = now
			copyGrant := list[i]
			claimed = &copyGrant
			break
		}
	}
	rewardsAwardsStore.userGrants[userID] = list
	rewardsAwardsStore.Unlock()

	if claimed != nil && mysqlDB != nil {
		_, _ = mysqlDB.Exec(`UPDATE excode_user_rewards SET claimed = TRUE, claimed_at = ? WHERE id = ? AND user_id = ?`, now, grantID, userID)
	}

	sendJSON(w, http.StatusOK, Response{Success: true, Message: "Reward diklaim", Data: claimed})
}

func handlePublicAwards(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode harus GET"})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	rewardsAwardsStore.RLock()
	list := make([]AdminAwardRecord, 0, len(rewardsAwardsStore.awards))
	for _, a := range rewardsAwardsStore.awards {
		list = append(list, a)
	}
	rewardsAwardsStore.RUnlock()

	sort.Slice(list, func(i, j int) bool { return list[i].UpdatedAt > list[j].UpdatedAt })
	sendJSON(w, http.StatusOK, Response{Success: true, Message: "Daftar achievement dimuat", Data: list})
}

func handleAdminAwardsCatalog(w http.ResponseWriter, r *http.Request) {
	email, ghLogin := resolveRequestIdentity(r)
	if !isAdminIdentity(email, ghLogin) {
		sendJSON(w, http.StatusForbidden, Response{Success: false, Message: "Akses ditolak: khusus admin."})
		return
	}
	hydrateRewardsAndAwardsFromMySQL()

	switch r.Method {
	case http.MethodPost:
		var req AdminAwardRecord
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Payload JSON tidak valid"})
			return
		}
		req.Title = strings.TrimSpace(req.Title)
		req.Summary = strings.TrimSpace(req.Summary)
		if req.Title == "" || req.Summary == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Judul dan deskripsi achievement wajib diisi"})
			return
		}
		if req.Target <= 0 {
			req.Target = 1
		}
		if req.Icon == "" {
			req.Icon = "trophy"
		}
		if req.Category == "" {
			req.Category = "Pembelajaran"
		}
		if req.Metric == "" {
			req.Metric = "completedLessons"
		}
		if strings.TrimSpace(req.ID) == "" {
			req.ID = fmt.Sprintf("awd-%d", time.Now().UnixNano()%1000000000)
		}
		if req.CreatedBy == "" {
			if email != "" {
				req.CreatedBy = email
			} else {
				req.CreatedBy = ghLogin
			}
		}
		req.UpdatedAt = time.Now().UnixMilli()

		rewardsAwardsStore.Lock()
		rewardsAwardsStore.awards[req.ID] = req
		rewardsAwardsStore.Unlock()

		if mysqlDB != nil {
			stepsJSON, _ := json.Marshal(req.Steps)
			_, _ = mysqlDB.Exec(`
				INSERT INTO excode_awards_catalog (id, title, summary, steps_json, icon, category, metric, target, is_active, created_by, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON DUPLICATE KEY UPDATE
					title = VALUES(title),
					summary = VALUES(summary),
					steps_json = VALUES(steps_json),
					icon = VALUES(icon),
					category = VALUES(category),
					metric = VALUES(metric),
					target = VALUES(target),
					is_active = VALUES(is_active),
					updated_at = VALUES(updated_at)
			`, req.ID, req.Title, req.Summary, string(stepsJSON), req.Icon, req.Category, req.Metric, req.Target, req.IsActive, req.CreatedBy, req.UpdatedAt)
		}

		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Achievement berhasil disimpan", Data: req})

	case http.MethodDelete:
		id := strings.TrimSpace(r.URL.Query().Get("id"))
		if id == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "ID achievement wajib diisi"})
			return
		}
		rewardsAwardsStore.Lock()
		delete(rewardsAwardsStore.awards, id)
		rewardsAwardsStore.Unlock()
		if mysqlDB != nil {
			_, _ = mysqlDB.Exec(`DELETE FROM excode_awards_catalog WHERE id = ?`, id)
		}
		sendJSON(w, http.StatusOK, Response{Success: true, Message: "Achievement dihapus"})

	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode tidak didukung"})
	}
}
