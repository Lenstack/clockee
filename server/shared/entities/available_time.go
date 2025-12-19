package entities

type AvailableTime struct {
	Id        string `json:"id"`
	Start     string `json:"start"`
	End       string `json:"end"`
	MeetingId string `json:"meeting_id"`
}
