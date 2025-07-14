package scheduling

import (
	"net/http"

	"encore.dev/rlog"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

//encore:api public raw method=GET path=/ws/appointments
func GetAppointments(w http.ResponseWriter, r *http.Request) {

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		rlog.Error("websocket upgrade failed:", err)
		return
	}
	defer conn.Close()

	for {
		msgType, msg, err := conn.ReadMessage()
		if err != nil {
			rlog.Error("client disconnected:", err)
			break
		}

		if err := conn.WriteMessage(msgType, msg); err != nil {
			rlog.Error("write failed:", err)
			break
		}
	}
}
