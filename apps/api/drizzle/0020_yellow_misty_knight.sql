CREATE TABLE "tutorial_seen" (
	"user_id" text NOT NULL,
	"chapter" text NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutorial_seen_user_id_chapter_pk" PRIMARY KEY("user_id","chapter")
);
--> statement-breakpoint
ALTER TABLE "tutorial_seen" ADD CONSTRAINT "tutorial_seen_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;