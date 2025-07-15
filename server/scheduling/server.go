package scheduling

import (
	"net/http"

	"encore.app/server/scheduling/utils"
	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

var broker = utils.NewWSBroker()

//encore:api public raw method=GET path=/ws/appointments
func GetAppointments(w http.ResponseWriter, r *http.Request) {
	upgrader := websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool {
			//origin := r.Header.Get("Origin")
			//return origin == "https://tudominio.com"
			return true
		},
	}
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("upgrade failed:", err)
		return
	}
	broker.Register(conn)
}
