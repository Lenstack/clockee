package events

import (
	"errors"
	"time"

	"encore.app/server/shared"
	"github.com/google/uuid"
)

const (
	eventSchemaV1 = "1.0"
)

type BaseEvent struct {
	EventId       string     `json:"event_id"`
	UserId        string     `json:"user_id"`
	SchemaVersion string     `json:"schema_version"`
	CorrelationId string     `json:"correlation_id"`
	CausationId   string     `json:"causation_id"`
	CreatedAt     *time.Time `json:"created_at"`
}

func NewBaseEvent(userId, correlationId, causationId string) (BaseEvent, error) {
	if userId == "" {
		return BaseEvent{}, errors.New("userId is required")
	}
	if correlationId == "" {
		return BaseEvent{}, errors.New("correlationId is required")
	}
	return BaseEvent{
		EventId:       uuid.NewString(),
		UserId:        userId,
		SchemaVersion: eventSchemaV1,
		CorrelationId: correlationId,
		CausationId:   causationId,
		CreatedAt:     shared.PtrTime(time.Now()),
	}, nil
}
