package entities

type PollVote struct {
	Id        string `json:"id"`
	PollId    string `json:"poll_id"`
	UserId    string `json:"user_id"`
	Vote      string `json:"vote"`
	CreatedAt string `json:"created_at"`
	UpdatedAt string `json:"updated_at"`
}
