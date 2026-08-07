-- ============================================================================
-- MICROSERVICE: scheduling (meeting polls)
-- Version:      003
-- Description:  Meeting poll scheduling — allows collecting availability
--               from multiple participants (Doodle-style).
-- ============================================================================

CREATE TABLE IF NOT EXISTS meeting_polls (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID            NOT NULL,
    title               TEXT            NOT NULL,
    description         TEXT,
    status              TEXT            NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'finalized')),
    created_by          UUID            NOT NULL,
    deadline            TIMESTAMPTZ,
    duration_minutes    INT,
    location            TEXT,
    meeting_link        TEXT,
    finalized_option_id UUID,
    metadata            JSONB           NOT NULL DEFAULT '{}'::JSONB,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ
);

CREATE INDEX idx_mp_org ON meeting_polls (organization_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS meeting_poll_options (
    id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id     UUID            NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    start_time  TIMESTAMPTZ     NOT NULL,
    end_time    TIMESTAMPTZ     NOT NULL,
    votes_count INT             NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mpo_poll ON meeting_poll_options (poll_id);

CREATE TABLE IF NOT EXISTS meeting_poll_participants (
    id      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id UUID        NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    name    TEXT        NOT NULL,
    email   TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (poll_id, email)
);

CREATE INDEX idx_mpp_poll ON meeting_poll_participants (poll_id);

CREATE TABLE IF NOT EXISTS meeting_poll_votes (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    poll_id           UUID        NOT NULL REFERENCES meeting_polls(id) ON DELETE CASCADE,
    option_id         UUID        NOT NULL REFERENCES meeting_poll_options(id) ON DELETE CASCADE,
    participant_email TEXT        NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (option_id, participant_email)
);

CREATE INDEX idx_mpv_poll   ON meeting_poll_votes (poll_id);
CREATE INDEX idx_mpv_option ON meeting_poll_votes (option_id);
