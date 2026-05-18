package dto

type DeleteQueueEntryRequest struct {
}

type DeleteQueueEntryResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}
