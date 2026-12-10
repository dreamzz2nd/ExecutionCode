package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRealFriendsFlowAndRequests(t *testing.T) {
	mux := http.NewServeMux()
	registerFriendsRoutes(mux)

	// Register User A & User B via heartbeat
	for _, u := range []HeartbeatRequest{
		{
			UserID:      "uid:user-a",
			Username:    "andi_dev",
			DisplayName: "Andi Pratama",
			Stats:       FriendStats{XP: 250, Streak: 4, Energy: 6, Hearts: 5, FavoriteLanguage: "python"},
		},
		{
			UserID:      "uid:user-b",
			Username:    "budi_js",
			DisplayName: "Budi Santoso",
			Stats:       FriendStats{XP: 320, Streak: 5, Energy: 7, Hearts: 5, FavoriteLanguage: "javascript"},
		},
	} {
		body, _ := json.Marshal(u)
		req := httptest.NewRequest(http.MethodPost, "/api/friends/heartbeat", bytes.NewReader(body))
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200 from heartbeat, got %d", rec.Code)
		}
	}

	// User A searches for User B
	reqSearch := httptest.NewRequest(http.MethodGet, "/api/friends/search?user_id=uid:user-a&q=budi", nil)
	recSearch := httptest.NewRecorder()
	mux.ServeHTTP(recSearch, reqSearch)
	if recSearch.Code != http.StatusOK {
		t.Fatalf("expected 200 from search, got %d", recSearch.Code)
	}

	// User A sends friend request to User B
	addBody, _ := json.Marshal(AddFriendRequest{UserID: "uid:user-a", FriendUsername: "budi_js"})
	reqAdd := httptest.NewRequest(http.MethodPost, "/api/friends/add", bytes.NewReader(addBody))
	recAdd := httptest.NewRecorder()
	mux.ServeHTTP(recAdd, reqAdd)
	if recAdd.Code != http.StatusOK {
		t.Fatalf("expected 200 from add, got %d", recAdd.Code)
	}

	// User B accepts request from User A
	respBody, _ := json.Marshal(RespondFriendRequest{
		UserID: "uid:user-b",
		PairID: conversationKey("uid:user-a", "uid:user-b"),
		Action: "accept",
	})
	reqResp := httptest.NewRequest(http.MethodPost, "/api/friends/respond", bytes.NewReader(respBody))
	recResp := httptest.NewRecorder()
	mux.ServeHTTP(recResp, reqResp)
	if recResp.Code != http.StatusOK {
		t.Fatalf("expected 200 from respond accept, got %d", recResp.Code)
	}

	// Verify User A now sees User B in friends list
	reqList := httptest.NewRequest(http.MethodGet, "/api/friends/list?user_id=uid:user-a", nil)
	recList := httptest.NewRecorder()
	mux.ServeHTTP(recList, reqList)
	var listResp struct {
		Success bool `json:"success"`
		Data    struct {
			Friends []FriendProfile `json:"friends"`
		} `json:"data"`
	}
	_ = json.Unmarshal(recList.Body.Bytes(), &listResp)
	if !listResp.Success || len(listResp.Data.Friends) != 1 || listResp.Data.Friends[0].ID != "uid:user-b" {
		t.Fatalf("expected User B in User A friends list, got %+v", listResp)
	}
}

func TestFriendsMessagesRoundTrip(t *testing.T) {
	mux := http.NewServeMux()
	registerFriendsRoutes(mux)

	msgBody, _ := json.Marshal(SendMessageRequest{
		SenderID:   "uid:user-a",
		ReceiverID: "uid:user-b",
		Text:       "Halo Budi, ayo belajar bareng!",
	})
	reqPost := httptest.NewRequest(http.MethodPost, "/api/friends/messages", bytes.NewReader(msgBody))
	recPost := httptest.NewRecorder()
	mux.ServeHTTP(recPost, reqPost)
	if recPost.Code != http.StatusOK {
		t.Fatalf("expected 200 from post message, got %d", recPost.Code)
	}

	reqGet := httptest.NewRequest(http.MethodGet, "/api/friends/messages?user_id=uid:user-a&peer_id=uid:user-b", nil)
	recGet := httptest.NewRecorder()
	mux.ServeHTTP(recGet, reqGet)
	if recGet.Code != http.StatusOK {
		t.Fatalf("expected 200 from get messages, got %d", recGet.Code)
	}

	var getResp struct {
		Success bool `json:"success"`
		Data    struct {
			Messages []PrivateMessage `json:"messages"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recGet.Body.Bytes(), &getResp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if len(getResp.Data.Messages) == 0 || getResp.Data.Messages[len(getResp.Data.Messages)-1].Text != "Halo Budi, ayo belajar bareng!" {
		t.Fatalf("expected sent message in thread, got %+v", getResp.Data.Messages)
	}
}
