-- Receiving Telnyx number on each inbound text / missed call, so the Buyer Lead Manager
-- can tell which Highlander line the person reached. Historical rows stay NULL; readers
-- infer missed-call lines from the note body.

ALTER TABLE "hub_buyer_replies" ADD COLUMN IF NOT EXISTS "line" TEXT;
ALTER TABLE "hub_buyer_calls" ADD COLUMN IF NOT EXISTS "line" TEXT;

CREATE INDEX IF NOT EXISTS "hub_buyer_replies_line_at_idx" ON "hub_buyer_replies"("line", "at" DESC);
CREATE INDEX IF NOT EXISTS "hub_buyer_calls_line_at_idx" ON "hub_buyer_calls"("line", "at" DESC);
