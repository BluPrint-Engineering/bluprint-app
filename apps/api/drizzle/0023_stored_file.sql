CREATE TYPE "public"."file_content_type" AS ENUM('image/png', 'image/jpeg');--> statement-breakpoint
CREATE TYPE "public"."file_purpose" AS ENUM('plan', 'pin_photo', 'thumbnail');--> statement-breakpoint
CREATE TYPE "public"."file_state" AS ENUM('pending', 'ready');--> statement-breakpoint
CREATE TABLE "stored_file" (
	"id" uuid PRIMARY KEY NOT NULL,
	"project_id" uuid NOT NULL,
	"purpose" "file_purpose" NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" "file_content_type" NOT NULL,
	"size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"state" "file_state" DEFAULT 'pending' NOT NULL,
	"uploaded_by" text,
	"link_issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"uploaded_at" timestamp with time zone,
	CONSTRAINT "stored_file_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "stored_file_id_project_id_unique" UNIQUE("id","project_id"),
	CONSTRAINT "stored_file_size" CHECK ("stored_file"."size" between 1 and 20971520),
	CONSTRAINT "stored_file_dimensions_positive" CHECK ("stored_file"."width" > 0 and "stored_file"."height" > 0),
	CONSTRAINT "stored_file_ready_is_measured" CHECK (case when "stored_file"."state" = 'ready' then "stored_file"."width" is not null and "stored_file"."height" is not null and "stored_file"."uploaded_at" is not null else "stored_file"."width" is null and "stored_file"."height" is null and "stored_file"."uploaded_at" is null end)
);
--> statement-breakpoint
ALTER TABLE "stored_file" ADD CONSTRAINT "stored_file_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stored_file" ADD CONSTRAINT "stored_file_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stored_file_pending_idx" ON "stored_file" USING btree ("project_id","link_issued_at") WHERE "stored_file"."state" = 'pending';