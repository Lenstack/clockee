package agents

import (
	"encore.app/server/agents/entities"
	"encore.app/server/shared"
	"encore.dev/pubsub"
	"encore.dev/storage/sqldb"
)

var (
	clockeeDB  = sqldb.Named("clockee")
	hub        = shared.NewHub(shared.DefaultConfig)
	agentTopic = pubsub.NewTopic[*entities.AgentEvent]("agent-events", pubsub.TopicConfig{
		DeliveryGuarantee: pubsub.AtLeastOnce,
	})
)
