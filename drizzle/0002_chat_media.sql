CREATE TABLE `message_attachment_chunks` (
	`message_id` text NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`message_id`, `position`),
	FOREIGN KEY (`message_id`) REFERENCES `messages`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `messages` ADD `attachment_name` text;--> statement-breakpoint
ALTER TABLE `messages` ADD `attachment_type` text;