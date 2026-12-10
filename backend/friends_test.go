package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestFriendsListAndHeartbeat(t *testing.T) {
	mux := http.NewServeMux()
	registerFriendsRoutes(mux)

	hbBody, _ := json.Marshal(HeartbeatRequest{
		UserID:      "uid:tester-1",
		Username:    "tester1",
		DisplayName: "Tester Satu",
		Stats: FriendStats{
			XP:               250,
			Streak:           4,
			Energy:           6,
			Hearts:           5,
			CompletedLessons: 5,
			CorrectQuizzes:   12,
			AccuracyPercent:  88,
			FavoriteLanguage: "python",
		},
	})
	reqHB := httptest.NewRequest(http.MethodPost, "/api/friends/heartbeat", bytes.NewReader(hbBody))
	recHB := httptest.NewRecorder()
	mux.ServeHTTP(recHB, reqHB)
	if recHB.Code != http.StatusOK {
		t.Fatalf("expected 200 from heartbeat, got %d", recHB.Code)
	}

	reqList := httptest.NewRequest(http.MethodGet, "/api/friends/list?user_id=uid:tester-1", nil)
	recList := httptest.NewRecorder()
	mux.ServeHTTP(recList, reqList)
	if recList.Code != http.StatusOK {
		t.Fatalf("expected 200 from list, got %d", recList.Code)
	}

	var listResp struct {
		Success bool `json:"success"`
		Data    struct {
			Friends []FriendProfile `json:"friends"`
		} `json:"data"`
	}
	if err := json.Unmarshal(recList.Body.Bytes(), &listResp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if !listResp.Success || len(listResp.Data.Friends) == 0 {
		t.Fatalf("expected seeded friends list, got %+v", listResp)
	}
}

func TestFriendsMessagesRoundTrip(t *testing.T) {
	mux := http.NewServeMux()
	registerFriendsRoutes(mux)

	msgBody, _ := json.Marshal(SendMessageRequest{
		SenderID:   "uid:tester-1",
		ReceiverID: "friend:raka",
		Text:       "Halo Raka, lagi bedah kode apa?",
	})
	reqPost := httptest.NewRequest(http.MethodPost, "/api/friends/messages", bytes.NewReader(msgBody))
	recPost := httptest.NewRecorder()
	mux.ServeHTTP(recPost, reqPost)
	if recPost.Code != http.StatusOK {
		t.Fatalf("expected 200 from post message, got %d", recPost.Code)
	}

	reqGet := httptest.NewRequest(http.MethodGet, "/api/friends/messages?user_id=uid:tester-1&peer_id=friend:raka", nil)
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
	if len(getResp.Data.Messages) == 0 || getResp.Data.Messages[len(getResp.Data.Messages)-1].Text != "Halo Raka, lagi bedah kode apa?" {
		t.Fatalf("expected sent message in thread, got %+v", getResp.Data.Messages)
	}
}
