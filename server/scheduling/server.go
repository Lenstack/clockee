package scheduling

import (
	"net/http"

	"encore.app/server/shared"
	"encore.dev/beta/auth"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.NewDatabase("scheduling", sqldb.DatabaseConfig{Migrations: "./migrations"})
	sseHub          = shared.NewSSEHub(shared.SSEDefaultConfig)
)

// ============================================================================
// SSE
// ============================================================================

// encore:api auth raw method=GET path=/sse/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	sseHub.ServeSSEForUser(w, r, string(userID))
}
