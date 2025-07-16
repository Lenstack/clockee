package scheduling

import (
	"net/http"
	"time"

	"encore.app/server/scheduling/utils"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:   1024,
	WriteBufferSize:  1024,
	HandshakeTimeout: 5 * time.Second,
	CheckOrigin:      func(r *http.Request) bool { return true },
}

//encore:api auth raw method=GET path=/ws/appointments
func GetAppointments(w http.ResponseWriter, r *http.Request) {
	// Get authenticated user
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("failed to upgrade to WebSocket", "err", err)
		http.Error(w, "WebSocket upgrade failed", http.StatusBadRequest)
		return
	}
	_, err = utils.Broker.Register(conn, string(userID))
	if err != nil {
		rlog.Error("failed to register client", "err", err)
		conn.Close()
		http.Error(w, "Failed to register WebSocket client", http.StatusInternalServerError)
		return
	}

	rlog.Info("WebSocket client registered successfully", "remote_addr", r.RemoteAddr)
}
