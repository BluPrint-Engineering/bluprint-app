CREATE TABLE "pin_event" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"pin_id" uuid NOT NULL,
	"type" text NOT NULL,
	"author_id" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"text" text,
	CONSTRAINT "pin_event_type" CHECK ("pin_event"."type" in ('comment', 'completed', 'reopened', 'edited', 'moved', 'contractor_changed')),
	CONSTRAINT "pin_event_text" CHECK (("pin_event"."type" = 'comment' and "pin_event"."text" is not null and char_length("pin_event"."text") between 1 and 500) or ("pin_event"."type" <> 'comment' and "pin_event"."text" is null))
);
--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_event" ADD CONSTRAINT "pin_event_pin_project_fk" FOREIGN KEY ("pin_id","project_id") REFERENCES "public"."pin"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pin_event_pin_idx" ON "pin_event" USING btree ("project_id","pin_id","occurred_at");