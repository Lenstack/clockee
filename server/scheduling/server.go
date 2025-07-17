package scheduling

import (
	"net/http"

	"encore.app/server/scheduling/utils"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
)

var hub = utils.NewHub(utils.DefaultConfig)

// encore:api auth raw method=GET path=/appointments
func GetAppointments(w http.ResponseWriter, r *http.Request) {
	// Autenticación
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}

// encore:api auth raw method=POST path=/appointments
