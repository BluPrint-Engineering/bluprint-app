CREATE TABLE "pin_number" (
	"project_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"last_number" integer NOT NULL,
	CONSTRAINT "pin_number_pk" PRIMARY KEY("project_id","location_id"),
	CONSTRAINT "pin_last_number_positive" CHECK ("pin_number"."last_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "pin_photo" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"pin_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"thumbnail_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "pin_photo_position_unique" UNIQUE("pin_id","position"),
	CONSTRAINT "pin_photo_position_range" CHECK ("pin_photo"."position" >= 0 and "pin_photo"."position" < 3)
);
--> statement-breakpoint
CREATE TABLE "pin" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"discipline_id" uuid NOT NULL,
	"room_id" uuid,
	"contractor_id" uuid,
	"number" integer NOT NULL,
	"x" numeric(8, 6) NOT NULL,
	"y" numeric(8, 6) NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_by" text,
	"completed_by" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "pin_id_project_id_unique" UNIQUE("id","project_id"),
	CONSTRAINT "pin_location_number_unique" UNIQUE("location_id","number"),
	CONSTRAINT "pin_coordinates_normalized" CHECK ("pin"."x" between 0 and 1 and "pin"."y" between 0 and 1),
	CONSTRAINT "pin_title_length" CHECK (char_length(btrim("pin"."title")) between 1 and 60),
	CONSTRAINT "pin_number_positive" CHECK ("pin"."number" > 0),
	CONSTRAINT "pin_completion" CHECK (("pin"."status" = 'pending' and "pin"."completed_at" is null and "pin"."completed_by" is null) or ("pin"."status" = 'completed' and "pin"."completed_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "pin_number" ADD CONSTRAINT "pin_number_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_photo" ADD CONSTRAINT "pin_photo_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_photo" ADD CONSTRAINT "pin_photo_pin_project_fk" FOREIGN KEY ("pin_id","project_id") REFERENCES "public"."pin"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_photo" ADD CONSTRAINT "pin_photo_file_project_fk" FOREIGN KEY ("file_id","project_id") REFERENCES "public"."stored_file"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin_photo" ADD CONSTRAINT "pin_photo_thumbnail_project_fk" FOREIGN KEY ("thumbnail_id","project_id") REFERENCES "public"."stored_file"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_room_id_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."room"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_completed_by_user_id_fk" FOREIGN KEY ("completed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_plan_location_fk" FOREIGN KEY ("plan_id","location_id") REFERENCES "public"."plan"("id","location_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_location_project_fk" FOREIGN KEY ("location_id","project_id") REFERENCES "public"."location"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_discipline_project_fk" FOREIGN KEY ("discipline_id","project_id") REFERENCES "public"."discipline"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pin" ADD CONSTRAINT "pin_contractor_project_fk" FOREIGN KEY ("contractor_id","project_id") REFERENCES "public"."contractor"("id","project_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pin_photo_file_id_idx" ON "pin_photo" USING btree ("file_id");--> statement-breakpoint
CREATE INDEX "pin_photo_thumbnail_id_idx" ON "pin_photo" USING btree ("thumbnail_id");--> statement-breakpoint
CREATE INDEX "pin_project_plan_idx" ON "pin" USING btree ("project_id","plan_id");--> statement-breakpoint
CREATE INDEX "pin_room_id_idx" ON "pin" USING btree ("room_id");