CREATE TABLE `email_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`next_attempt_at` integer NOT NULL,
	`sent_at` integer
);
--> statement-breakpoint
CREATE INDEX `email_outbox_pending` ON `email_outbox` (`next_attempt_at`) WHERE "email_outbox"."sent_at" is null;