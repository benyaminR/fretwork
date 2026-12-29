CREATE TABLE `history_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`account_id` integer NOT NULL,
	`played_at` text NOT NULL,
	`exercise_id` integer,
	`exercise_name` text NOT NULL,
	`kind` text NOT NULL,
	`program_name` text,
	`status` text NOT NULL,
	`result` integer,
	`target` integer,
	`unit` text,
	`hit` integer,
	`bpm` integer NOT NULL,
	`speed_percent` integer,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE set null
);
