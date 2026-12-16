CREATE TABLE "plan" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"discipline_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"name" text NOT NULL,
	"uploaded_by" text,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"superseded_at" timestamp with time zone,
	CONSTRAINT "plan_id_location_id_unique" UNIQUE("id","location_id"),
	CONSTRAINT "plan_name_length" CHECK (char_length(btrim("plan"."name")) between 1 and 120),
	CONSTRAINT "plan_dimensions_positive" CHECK ("plan"."width" > 0 and "plan"."height" > 0)
);
--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_location_fk" FOREIGN KEY ("location_id","project_id") REFERENCES "public"."location"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_discipline_fk" FOREIGN KEY ("discipline_id","project_id") REFERENCES "public"."discipline"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan" ADD CONSTRAINT "plan_file_fk" FOREIGN KEY ("file_id","project_id") REFERENCES "public"."stored_file"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plan_current_unique" ON "plan" USING btree ("location_id","discipline_id") WHERE "plan"."superseded_at" is null;--> statement-breakpoint
CREATE INDEX "plan_location_id_idx" ON "plan" USING btree ("location_id");--> statement-breakpoint
CREATE INDEX "plan_file_id_idx" ON "plan" USING btree ("file_id");