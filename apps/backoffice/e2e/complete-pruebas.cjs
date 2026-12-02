// Deja «pruebas» publicable (publishRequirements) por SQL: textos ca/en/es, 3 fotos ficticias en media_assets (sin R2) y legales.
const all = (t) => ({ es: t, ca: `${t} (ca)`, en: `${t} (en)` });

module.exports = function (state, api) {
  const { pool, SPACE } = state;
  return async function complete({ keepHeroTitle = false } = {}) {
    const r = (await pool.query(`SELECT id, hero FROM restaurants, (SELECT hero FROM spaces WHERE id = $1) s WHERE slug = 'pruebas'`, [SPACE])).rows[0];
    const media = [];
    for (let i = 1; i <= 3; i++) {
      const id = `e2ecomplete${Date.now().toString(36)}${i}`;
      await pool.query(
        `INSERT INTO media_assets (id, name, r2_key, mime_type, size_kb, width, height, usage, has_alt_text, alt_text, restaurant_id, confirmed_at)
         VALUES ($1, $2, $3, 'image/webp', 1, 1600, 1000, 'unused', true, $4::jsonb, $5, now())`,
        [id, `${id}.webp`, `pruebas/e2e/${id}.webp`, JSON.stringify(all(`Foto ${i}`)), r.id]
      );
      media.push(id);
    }
    const [a, b, c] = media;
    const restaurant = {
      address: { street: 'Carrer de Prova 1', postalCode: '08001', city: 'Barcelona', country: 'España' },
      map_url: 'https://www.google.com/maps/embed?pb=pruebas',
      contact: { phone: '+34 930 000 000', email: 'pruebas@example.test' },
      seo: { title: all('Pruebas'), description: all('Web de pruebas'), imageAssetId: a },
      branding: { logoAssetId: b, faviconAssetId: b, appIconAssetId: b },
      business: { paymentMethods: ['cash'], extraServices: ['terraza'] },
      home_blocks: [{ id: 'e2eblock', title: all('Bloque'), text: all('Texto del bloque'), imageAssetId: c, ctaText: all('Ver'), ctaHref: 'section:menu' }],
      about: { eyebrow: all('Historia'), title: all('Sobre pruebas'), body: all('Texto de sobre nosotros'), imageAssetIds: [a] },
      groups: { enabled: false },
      faq: { title: all('Preguntas'), items: [{ id: 'e2eq1', question: all('¿Uno?'), answer: all('Sí') }, { id: 'e2eq2', question: all('¿Dos?'), answer: all('No') }] },
      ui_texts: { form: { title: all('Reserva'), intro: all('Ven a vernos') } }
    };
    const cols = Object.keys(restaurant);
    await pool.query(
      `UPDATE restaurants SET ${cols.map((col, i) => `${col} = $${i + 2}${col === 'map_url' ? '' : '::jsonb'}`).join(', ')} WHERE id = $1`,
      [r.id, ...cols.map(col => (col === 'map_url' ? restaurant[col] : JSON.stringify(restaurant[col])))]
    );
    const hero = {
      ...r.hero,
      ...(keepHeroTitle ? {} : { title: all('Portada') }),
      subtitle: all('Subtítulo'), cta: all('Llamar'), note: all('Texto breve'), imageAssetId: a, imageAlt: all('Foto 1')
    };
    await pool.query(`UPDATE spaces SET hero = $2::jsonb, manifesto = $3::jsonb, gallery = $4::jsonb WHERE id = $1`,
      [SPACE, JSON.stringify(hero), JSON.stringify({ eyebrow: all('Casa'), text: all('Presentación') }), JSON.stringify([a, b, c])]);
    // La carta de «pruebas» está solo en español: sin traducir frena publicar.
    const dishes = (await pool.query(`SELECT id, name, note FROM dishes WHERE space_id = $1`, [SPACE])).rows;
    const categories = (await pool.query(`SELECT id, name FROM dish_categories WHERE space_id = $1`, [SPACE])).rows;
    const fill = (v) => (v && v.es ? { ...v, ca: v.ca || `${v.es} (ca)`, en: v.en || `${v.es} (en)` } : v);
    for (const d of dishes) await pool.query(`UPDATE dishes SET name = $2::jsonb, note = $3::jsonb WHERE id = $1`, [d.id, JSON.stringify(fill(d.name)), JSON.stringify(fill(d.note))]);
    for (const c of categories) await pool.query(`UPDATE dish_categories SET name = $2::jsonb WHERE id = $1`, [c.id, JSON.stringify(fill(c.name))]);
    const undo = async () => {
      for (const d of dishes) await pool.query(`UPDATE dishes SET name = $2::jsonb, note = $3::jsonb WHERE id = $1`, [d.id, JSON.stringify(d.name), JSON.stringify(d.note)]);
      for (const c of categories) await pool.query(`UPDATE dish_categories SET name = $2::jsonb WHERE id = $1`, [c.id, JSON.stringify(c.name)]);
    };

    for (const type of ['legal-notice', 'privacy', 'cookies']) {
      const res = await api('PUT', `/restaurants/pruebas/legal-pages/${type}`, { title: all('Legal'), content: all('## Titular\n\nTexto de prueba') });
      if (res.status !== 200) throw new Error(`no se pudo guardar ${type}: ${res.status}`);
    }
    return { media, undo };
  };
};
