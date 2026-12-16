CREATE TABLE "spent_location" (
	"location_id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"parent_id" uuid,
	"type" "location_type" NOT NULL,
	"content_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "location" ADD COLUMN "content_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "spent_location" ADD CONSTRAINT "spent_location_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spent_location_project_id_idx" ON "spent_location" USING btree ("project_id");