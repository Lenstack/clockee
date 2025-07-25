package scheduling

import (
	"net/http"

	"encore.app/server/scheduling/entities"
	"encore.app/server/shared"
	"encore.dev/beta/auth"
	"encore.dev/pubsub"
	"encore.dev/rlog"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB        = sqldb.Named("clockee")
	hub              = shared.NewHub(shared.DefaultConfig)
	appointmentTopic = pubsub.NewTopic[*entities.AppointmentEvent]("appointment-events", pubsub.TopicConfig{
		DeliveryGuarantee: pubsub.AtLeastOnce,
	})
)

// encore:api auth raw method=GET path=/appointment_stream
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	hub.ServeWS(w, r)
}
