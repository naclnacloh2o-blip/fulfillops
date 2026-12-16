BEGIN;

CREATE TABLE user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  alert_id UUID NOT NULL REFERENCES operational_alerts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at TIMESTAMPTZ(3),
  CONSTRAINT user_notifications_user_alert_key UNIQUE (user_id, alert_id)
);

CREATE INDEX user_notifications_user_read_created_idx
  ON user_notifications (user_id, read_at, created_at DESC);

COMMIT;
