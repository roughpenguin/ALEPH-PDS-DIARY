CREATE TABLE `completions` (
	`task` text PRIMARY KEY NOT NULL,
	`finished` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `logs` (
	`id` text PRIMARY KEY NOT NULL,
	`task` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`minutes` integer NOT NULL,
	`block` text NOT NULL,
	`note` text NOT NULL,
	FOREIGN KEY (`task`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`priority` text NOT NULL,
	`goal` text NOT NULL,
	`minutes` integer NOT NULL,
	`revision` integer NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`next` text NOT NULL,
	`improvement` text NOT NULL,
	`summary` text NOT NULL,
	`saved` text NOT NULL,
	FOREIGN KEY (`plan`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`next`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_next_unique` ON `reviews` (`next`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`title` text NOT NULL,
	`due` text NOT NULL,
	`priority` text NOT NULL,
	`tag` text NOT NULL,
	`minutes` integer NOT NULL,
	`created` text NOT NULL,
	`deleted` text,
	FOREIGN KEY (`plan`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `versions` (
	`id` text PRIMARY KEY NOT NULL,
	`plan` text NOT NULL,
	`title` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`priority` text NOT NULL,
	`goal` text NOT NULL,
	`minutes` integer NOT NULL,
	`revision` integer NOT NULL,
	`saved` text NOT NULL,
	FOREIGN KEY (`plan`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action
);
