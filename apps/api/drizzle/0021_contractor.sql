CREATE TABLE "contractor" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"deactivated_by" text,
	"deactivated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contractor_id_project_id_unique" UNIQUE("id","project_id"),
	CONSTRAINT "contractor_name_length" CHECK (char_length(btrim("contractor"."name")) between 1 and 60),
	CONSTRAINT "contractor_deactivated_by_only_when_deactivated" CHECK ("contractor"."deactivated_at" is not null or "contractor"."deactivated_by" is null)
);
--> statement-breakpoint
CREATE TABLE "contractor_discipline" (
	"contractor_id" uuid NOT NULL,
	"discipline_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	CONSTRAINT "contractor_discipline_pk" PRIMARY KEY("contractor_id","discipline_id")
);
--> statement-breakpoint
ALTER TABLE "contractor" ADD CONSTRAINT "contractor_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contractor" ADD CONSTRAINT "contractor_deactivated_by_user_id_fk" FOREIGN KEY ("deactivated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contractor_discipline" ADD CONSTRAINT "contractor_discipline_contractor_fk" FOREIGN KEY ("contractor_id","project_id") REFERENCES "public"."contractor"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contractor_discipline" ADD CONSTRAINT "contractor_discipline_discipline_fk" FOREIGN KEY ("discipline_id","project_id") REFERENCES "public"."discipline"("id","project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contractor_name_unique" ON "contractor" USING btree ("project_id",lower(regexp_replace(btrim(immutable_unaccent("name")), '\s+', ' ', 'g')));