CREATE TABLE IF NOT EXISTS "menu_parts" (
	"id" text PRIMARY KEY NOT NULL,
	"space_id" text NOT NULL,
	"name" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dish_categories" ADD COLUMN "part_id" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "menu_parts" ADD CONSTRAINT "menu_parts_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "dish_categories" ADD CONSTRAINT "dish_categories_part_id_menu_parts_id_fk" FOREIGN KEY ("part_id") REFERENCES "public"."menu_parts"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
