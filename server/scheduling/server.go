package scheduling

import (
	"net/http"

	"encore.app/server/shared"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.Named("clockee")
	wsHub           = shared.NewWSHub(shared.WSDefaultConfig)
	cacheManager    = cache.NewCluster("cache-scheduling", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

//encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	wsHub.ServeWS(w, r)
}
