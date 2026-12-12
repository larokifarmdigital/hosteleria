ALTER TABLE "restaurants" ADD COLUMN "content_changed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
-- Marca de «algo cambió» por restaurante, para las cachés del servidor (ver `contentStamp`).
-- `now()` es la hora de inicio de la transacción: en una misma transacción (reordenar 40 platos)
-- solo la primera fila escribe en `restaurants`; las demás ya encuentran la marca puesta.
CREATE OR REPLACE FUNCTION touch_restaurant_content(rid text) RETURNS void AS $$
BEGIN
  IF rid IS NOT NULL THEN
    UPDATE restaurants SET content_changed_at = now()
    WHERE id = rid AND content_changed_at IS DISTINCT FROM now();
  END IF;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
-- La propia ficha: cualquier UPDATE de `restaurants` mueve la marca.
CREATE OR REPLACE FUNCTION restaurants_touch_content() RETURNS trigger AS $$
BEGIN
  NEW.content_changed_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
-- Tablas con `restaurant_id`.
CREATE OR REPLACE FUNCTION touch_content_by_restaurant() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM touch_restaurant_content(OLD.restaurant_id); END IF;
  IF TG_OP <> 'DELETE' AND (TG_OP = 'INSERT' OR NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id) THEN
    PERFORM touch_restaurant_content(NEW.restaurant_id);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
-- Tablas con `space_id`: el restaurante sale del espacio. Si el espacio ya no existe (borrado en
-- cascada), su propio trigger ya movió la marca.
CREATE OR REPLACE FUNCTION touch_content_by_space() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM touch_restaurant_content((SELECT restaurant_id FROM spaces WHERE id = OLD.space_id));
  END IF;
  IF TG_OP <> 'DELETE' AND (TG_OP = 'INSERT' OR NEW.space_id IS DISTINCT FROM OLD.space_id) THEN
    PERFORM touch_restaurant_content((SELECT restaurant_id FROM spaces WHERE id = NEW.space_id));
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
-- Los idiomas son comunes: un cambio vale para todos los restaurantes (pasa muy poco).
CREATE OR REPLACE FUNCTION touch_content_all() RETURNS trigger AS $$
BEGIN
  UPDATE restaurants SET content_changed_at = now() WHERE content_changed_at IS DISTINCT FROM now();
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS restaurants_content_changed ON restaurants;
--> statement-breakpoint
CREATE TRIGGER restaurants_content_changed BEFORE UPDATE ON restaurants
  FOR EACH ROW EXECUTE FUNCTION restaurants_touch_content();
--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['spaces', 'restaurant_locales', 'legal_pages', 'media_assets', 'published_sites', 'events'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_content_changed', t);
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION touch_content_by_restaurant()', t || '_content_changed', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['space_schedule', 'menu_parts', 'dish_categories', 'dishes', 'wine_categories', 'wines'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', t || '_content_changed', t);
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION touch_content_by_space()', t || '_content_changed', t);
  END LOOP;
END $$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS languages_content_changed ON languages;
--> statement-breakpoint
CREATE TRIGGER languages_content_changed AFTER INSERT OR UPDATE OR DELETE ON languages
  FOR EACH STATEMENT EXECUTE FUNCTION touch_content_all();
