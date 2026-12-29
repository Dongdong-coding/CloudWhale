CREATE TABLE `attempts` (
	`tag` text PRIMARY KEY NOT NULL,
	`n` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pilots` (
	`uid` text PRIMARY KEY NOT NULL,
	`login` text NOT NULL,
	`pass` text NOT NULL,
	`nick` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pilots_login_unique` ON `pilots` (`login`);--> statement-breakpoint
CREATE UNIQUE INDEX `pilots_nick_unique` ON `pilots` (`nick`);--> statement-breakpoint
CREATE TABLE `runs` (
	`uid` text NOT NULL,
	`race` text PRIMARY KEY NOT NULL,
	`hero` text NOT NULL,
	`mode` text NOT NULL,
	`since` integer NOT NULL,
	`meters` integer,
	`points` integer,
	`stars` integer,
	`place` integer,
	`xp` integer,
	FOREIGN KEY (`uid`) REFERENCES `pilots`(`uid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `recent_runs` ON `runs` (`uid`,`since`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`digest` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `pilots`(`uid`) ON UPDATE no action ON DELETE cascade
);
