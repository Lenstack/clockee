package scheduling

import (
	"net/http"

	"encore.app/server/shared"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
)

var hub = shared.NewHub(shared.DefaultConfig)

//encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}
