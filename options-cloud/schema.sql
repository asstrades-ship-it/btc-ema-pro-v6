PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS strategies (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), updated_at INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS strategy_limit BEFORE INSERT ON strategies
WHEN (SELECT count(*) FROM strategies)>=50 AND NOT EXISTS(SELECT 1 FROM strategies WHERE id=NEW.id)
BEGIN SELECT RAISE(ABORT,'Maximum 50 strategies'); END;
CREATE TABLE IF NOT EXISTS paper_sessions (
 id TEXT PRIMARY KEY, strategy_id TEXT, status TEXT NOT NULL CHECK(status IN ('RUNNING','PAUSED','CLOSED')), payload TEXT NOT NULL CHECK(json_valid(payload)), revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notification_outbox (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES paper_sessions(id), channel TEXT NOT NULL CHECK(channel IN ('telegram','push')), payload TEXT NOT NULL CHECK(json_valid(payload)), status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENT','FAILED')), attempts INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS paper_status ON paper_sessions(status);
CREATE INDEX IF NOT EXISTS outbox_pending ON notification_outbox(status,created_at);

CREATE TABLE IF NOT EXISTS market_history (asset TEXT NOT NULL, bucket INTEGER NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(asset,bucket));
CREATE INDEX IF NOT EXISTS market_history_bucket ON market_history(bucket);

CREATE TABLE IF NOT EXISTS movement_alerts(id TEXT PRIMARY KEY,session_id TEXT NOT NULL REFERENCES paper_sessions(id),payload TEXT NOT NULL CHECK(json_valid(payload)),created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS movement_alerts_time ON movement_alerts(created_at);
CREATE INDEX IF NOT EXISTS movement_alerts_session ON movement_alerts(session_id,created_at);

CREATE TABLE IF NOT EXISTS push_device(id INTEGER PRIMARY KEY CHECK(id=1),endpoint TEXT NOT NULL);
