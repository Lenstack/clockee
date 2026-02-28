package events

type KnowledgeSourceUploadedPayload struct {
	SourceID      string `json:"source_id"`
	Name          string `json:"name"`
	Type          string `json:"type"` // "text"|"url"|"file"|"faq"|"manual"
	Language      string `json:"language"`
	FileSizeBytes int64  `json:"file_size_bytes,omitempty"`
}

type KnowledgeSourceProcessedPayload struct {
	SourceID        string `json:"source_id"`
	TokenEstimate   int    `json:"token_estimate"`
	ProcessingModel string `json:"processing_model"`
}

type KnowledgeSourceFailedPayload struct {
	SourceID     string `json:"source_id"`
	ErrorMessage string `json:"error_message"`
	RetryCount   int    `json:"retry_count"`
}

type KnowledgeEvent struct {
	BaseEvent

	SourceUploaded  *KnowledgeSourceUploadedPayload  `json:"source_uploaded,omitempty"`
	SourceProcessed *KnowledgeSourceProcessedPayload `json:"source_processed,omitempty"`
	SourceFailed    *KnowledgeSourceFailedPayload    `json:"source_failed,omitempty"`
}
