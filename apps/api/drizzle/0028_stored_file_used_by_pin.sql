ALTER TABLE "stored_file" ADD COLUMN "used_by_pin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "stored_file" SET "used_by_pin" = true WHERE "id" IN (SELECT "file_id" FROM "pin_photo" UNION SELECT "thumbnail_id" FROM "pin_photo");--> statement-breakpoint
CREATE INDEX "stored_file_unused_pin_file_idx" ON "stored_file" USING btree ("project_id","uploaded_at") WHERE "stored_file"."state" = 'ready' and "stored_file"."purpose" in ('pin_photo', 'thumbnail') and not "stored_file"."used_by_pin";
