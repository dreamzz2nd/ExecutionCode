package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"
)

type HyperFamilyMemberPayload struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url,omitempty"`
	AddedAt     int64  `json:"added_at"`
}

type HyperFamilyPayload struct {
	OwnerID       string                     `json:"owner_id"`
	OwnerName     string                     `json:"owner_name"`
	OwnerUsername string                     `json:"owner_username"`
	PlanID        string                     `json:"plan_id"`
	ExpiresAt     int64                      `json:"expires_at"`
	MemberIDs     []string                   `json:"member_ids"`
	Members       []HyperFamilyMemberPayload `json:"members"`
	UpdatedAt     int64                      `json:"updated_at"`
}

var hyperFamilyStore = struct {
	sync.RWMutex
	byOwner map[string]HyperFamilyPayload
}{
	byOwner: make(map[string]HyperFamilyPayload),
}

func registerSubscriptionRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/hyper/family", enableCORS(handleHyperFamily))
}

func handleHyperFamily(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		userID := strings.TrimSpace(r.URL.Query().Get("user_id"))
		if userID == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "user_id wajib diisi"})
			return
		}
		nowMs := time.Now().UnixMilli()

		hyperFamilyStore.RLock()
		var owned *HyperFamilyPayload
		if rec, ok := hyperFamilyStore.byOwner[userID]; ok && rec.ExpiresAt > nowMs {
			cp := rec
			owned = &cp
		}

		var memberOf *HyperFamilyPayload
		for _, rec := range hyperFamilyStore.byOwner {
			if rec.OwnerID == userID || rec.ExpiresAt <= nowMs {
				continue
			}
			for _, mid := range rec.MemberIDs {
				if mid == userID {
					if memberOf == nil || rec.ExpiresAt > memberOf.ExpiresAt {
						cp := rec
						memberOf = &cp
					}
					break
				}
			}
		}
		hyperFamilyStore.RUnlock()

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Status Family Hyper Code dimuat",
			Data: map[string]any{
				"owned":     owned,
				"member_of": memberOf,
			},
		})
	case http.MethodPost:
		var req HyperFamilyPayload
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "Format JSON tidak valid"})
			return
		}
		ownerID := strings.TrimSpace(req.OwnerID)
		if ownerID == "" {
			sendJSON(w, http.StatusBadRequest, Response{Success: false, Message: "owner_id wajib diisi"})
			return
		}
		if len(req.Members) > 3 {
			req.Members = req.Members[:3]
		}
		if len(req.MemberIDs) > 3 {
			req.MemberIDs = req.MemberIDs[:3]
		}
		req.OwnerID = ownerID
		req.UpdatedAt = time.Now().UnixMilli()

		hyperFamilyStore.Lock()
		hyperFamilyStore.byOwner[ownerID] = req
		hyperFamilyStore.Unlock()

		sendJSON(w, http.StatusOK, Response{
			Success: true,
			Message: "Family Hyper Code diperbarui",
			Data: map[string]any{
				"family": req,
			},
		})
	default:
		sendJSON(w, http.StatusMethodNotAllowed, Response{Success: false, Message: "Metode tidak didukung"})
	}
}
