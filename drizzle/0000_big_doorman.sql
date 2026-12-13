CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`visitor` text NOT NULL,
	`reference` text NOT NULL,
	`plan` text NOT NULL,
	`details` text NOT NULL,
	`status` text NOT NULL,
	`amount` integer,
	`invoice` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `applications_reference_unique` ON `applications` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `applications_invoice_unique` ON `applications` (`invoice`);--> statement-breakpoint
CREATE INDEX `applications_visitor` ON `applications` (`visitor`,`created_at`);--> statement-breakpoint
CREATE TABLE `chats` (
	`id` text PRIMARY KEY NOT NULL,
	`visitor` text NOT NULL,
	`reference` text NOT NULL,
	`agent` text NOT NULL,
	`application_id` text,
	`closed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chats_reference_unique` ON `chats` (`reference`);--> statement-breakpoint
CREATE INDEX `chats_visitor` ON `chats` (`visitor`,`updated_at`);--> statement-breakpoint
CREATE INDEX `chats_agent` ON `chats` (`agent`,`updated_at`);--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`chat_id` text NOT NULL,
	`speaker` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`chat_id`) REFERENCES `chats`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `messages_chat` ON `messages` (`chat_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `waitlist` (
	`email_hash` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `waitlist_created` ON `waitlist` (`created_at`);