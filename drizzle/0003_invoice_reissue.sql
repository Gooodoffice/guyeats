ALTER TABLE `applications` ADD `invoice_issued_at` integer;--> statement-breakpoint
ALTER TABLE `applications` ADD `transfer_invoice_amount` integer;--> statement-breakpoint
UPDATE `applications` SET `transfer_invoice_amount` = `amount` WHERE `status` IN ('reported', 'verified');
