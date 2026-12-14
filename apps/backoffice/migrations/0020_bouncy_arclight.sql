CREATE TABLE IF NOT EXISTS "daily_menus" (
	"space_id" text PRIMARY KEY NOT NULL,
	"restaurant_id" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"name" jsonb DEFAULT '{}'::jsonb,
	"price" numeric(10, 2),
	"includes" jsonb DEFAULT '{}'::jsonb,
	"note" jsonb DEFAULT '{}'::jsonb,
	"serve_from" text,
	"serve_to" text,
	"days" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dishes" ADD COLUMN "allergens" text[];--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "daily_menus" ADD CONSTRAINT "daily_menus_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "daily_menus" ADD CONSTRAINT "daily_menus_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- El menú del día cambia la web: mueve `content_changed_at` de su restaurante (ver 0019).
CREATE TRIGGER daily_menus_content_changed AFTER INSERT OR UPDATE OR DELETE ON daily_menus
  FOR EACH ROW EXECUTE FUNCTION touch_content_by_restaurant();
