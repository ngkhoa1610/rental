-- Additive: feedback the Admin posts, with its photos. No existing table or row changes.
-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "visibility" "Visibility" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackPhoto" (
    "id" TEXT NOT NULL,
    "feedbackId" TEXT,
    "kind" VARCHAR(10) NOT NULL DEFAULT 'outfit',
    "position" INTEGER NOT NULL DEFAULT 0,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Feedback_visibility_createdAt_idx" ON "Feedback"("visibility", "createdAt");

-- CreateIndex
CREATE INDEX "FeedbackPhoto_feedbackId_position_idx" ON "FeedbackPhoto"("feedbackId", "position");

-- AddForeignKey
ALTER TABLE "FeedbackPhoto" ADD CONSTRAINT "FeedbackPhoto_feedbackId_fkey" FOREIGN KEY ("feedbackId") REFERENCES "Feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules the server checks as well
ALTER TABLE "Feedback" ADD CONSTRAINT "feedback_values" CHECK (btrim("label") <> '' AND "version" > 0);
ALTER TABLE "FeedbackPhoto" ADD CONSTRAINT "feedback_photo_values" CHECK ("kind" IN ('chat','outfit') AND "position" >= 0 AND octet_length("data") BETWEEN 1 AND 2097152);
