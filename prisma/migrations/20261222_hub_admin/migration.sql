-- Hub admin tables (copied from the THC admin; see lib/hub/). Additive only: this
-- database is shared with a separate app. Plain CREATE TABLE on purpose: if a table
-- with one of these names already exists, this migration stops instead of reusing it.

-- CreateTable
CREATE TABLE "hub_kv" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_kv_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "hub_buyers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "last_in" BIGINT,
    "replies_synced" BIGINT,
    "kind" TEXT NOT NULL DEFAULT 'buyer',
    "lead_status" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "areas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "last_touch" BIGINT,
    "thread_synced" BIGINT,
    "email" TEXT,
    "owners" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "deals_count" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'ghl',
    "ghl_conv" TEXT,
    "dnd" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "hub_buyers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_buyer_replies" (
    "activity_id" TEXT NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "at" BIGINT NOT NULL,
    "outgoing" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT,
    "media" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "hub_buyer_replies_pkey" PRIMARY KEY ("activity_id")
);

-- CreateTable
CREATE TABLE "hub_buyer_marks" (
    "buyer_id" TEXT NOT NULL,
    "label" TEXT,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "read_at" BIGINT,
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT,

    CONSTRAINT "hub_buyer_marks_pkey" PRIMARY KEY ("buyer_id")
);

-- CreateTable
CREATE TABLE "hub_buyer_profiles" (
    "buyer_id" TEXT NOT NULL,
    "company" TEXT,
    "contact" TEXT,
    "funding" TEXT,
    "close_time" TEXT,
    "title_company" TEXT,
    "min_beds" DECIMAL,
    "min_baths" DECIMAL,
    "min_sqft" INTEGER,
    "max_sqft" INTEGER,
    "min_year" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "vip" BOOLEAN,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_buyer_profiles_pkey" PRIMARY KEY ("buyer_id")
);

-- CreateTable
CREATE TABLE "hub_buyer_deals" (
    "id" UUID NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "closed_on" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_buyer_deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_ghl_sellers" (
    "contact_id" TEXT NOT NULL,
    "opp" JSONB,
    "contact" JSONB,
    "contact_at" BIGINT,
    "updated_at" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "hub_ghl_sellers_pkey" PRIMARY KEY ("contact_id")
);

-- CreateTable
CREATE TABLE "hub_ghl_buyers" (
    "contact_id" TEXT NOT NULL,
    "opp" JSONB,
    "contact" JSONB,
    "contact_at" BIGINT,
    "updated_at" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "hub_ghl_buyers_pkey" PRIMARY KEY ("contact_id")
);

-- CreateTable
CREATE TABLE "hub_ghl_agents" (
    "contact_id" TEXT NOT NULL,
    "opp" JSONB,
    "contact" JSONB,
    "contact_at" BIGINT,
    "updated_at" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "hub_ghl_agents_pkey" PRIMARY KEY ("contact_id")
);

-- CreateTable
CREATE TABLE "hub_ghl_investors" (
    "contact_id" TEXT NOT NULL,
    "opp" JSONB,
    "contact" JSONB,
    "contact_at" BIGINT,
    "updated_at" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "hub_ghl_investors_pkey" PRIMARY KEY ("contact_id")
);

-- CreateTable
CREATE TABLE "hub_tasks" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "assignee_id" TEXT NOT NULL,
    "assignee_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by_id" TEXT NOT NULL DEFAULT '',
    "due" DATE NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "lead_id" TEXT,
    "lead_name" TEXT,
    "lead_address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "scope" TEXT NOT NULL DEFAULT 'sellers',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "hub_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_revenue_deals" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "amount" DECIMAL(12,2) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_revenue_deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_signups" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "phone" TEXT,
    "source" TEXT NOT NULL DEFAULT '',
    "ghl_contact_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_signups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_cold_emails" (
    "id" UUID NOT NULL,
    "board" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "error" TEXT,
    "sent_by" TEXT NOT NULL DEFAULT '',
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hub_cold_emails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hub_buyer_replies_buyer_idx" ON "hub_buyer_replies"("buyer_id");

-- CreateIndex
CREATE INDEX "hub_buyer_deals_buyer_idx" ON "hub_buyer_deals"("buyer_id");

-- CreateIndex
CREATE INDEX "hub_tasks_status_idx" ON "hub_tasks"("status");

-- CreateIndex
CREATE INDEX "hub_revenue_deals_date_idx" ON "hub_revenue_deals"("date");

-- CreateIndex
CREATE UNIQUE INDEX "hub_signups_email_key" ON "hub_signups"("email");

-- CreateIndex
CREATE INDEX "hub_signups_created_at_idx" ON "hub_signups"("created_at");

-- CreateIndex
CREATE INDEX "hub_cold_emails_sent_at_idx" ON "hub_cold_emails"("sent_at");


-- Pipeline buyer dialer: call log and extra people per contact.
-- CreateTable
CREATE TABLE "hub_buyer_calls" (
    "id" TEXT NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "contact_id" TEXT,
    "outcome" TEXT NOT NULL,
    "phone_status" TEXT,
    "note" TEXT,
    "by_name" TEXT,
    "at" BIGINT NOT NULL,

    CONSTRAINT "hub_buyer_calls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hub_buyer_contacts" (
    "buyer_id" TEXT NOT NULL,
    "contact_id" TEXT NOT NULL,
    "at" BIGINT NOT NULL,

    CONSTRAINT "hub_buyer_contacts_pkey" PRIMARY KEY ("buyer_id","contact_id")
);

-- CreateIndex
CREATE INDEX "hub_buyer_calls_buyer_idx" ON "hub_buyer_calls"("buyer_id", "at" DESC);

