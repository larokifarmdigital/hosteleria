// Agenda (eventos) en el backoffice (build de producción), sobre «pruebas».
// Api: alta, validación al publicar, editar, quitar de la web y borrar. Pantalla: crear un
// evento desde el diálogo, verlo en la lista con su estado, publicarlo desde «⋯» y borrarlo.
// Borra al acabar todo lo que crea y comprueba que «pruebas» queda como estaba.
const { chromium } = require(process.env.PW);
const S = process.env.S, BASE = process.env.BASE;
const api = require('./api.cjs')(S + '/admin.json');
const state = require('./pruebas-state.cjs')(api);
const pause = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`); };
const AXE = { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } };
const PATH = '/restaurants/pruebas/events';

const day = (offset) => {
  const d = new Date(Date.now() + offset * 86400000);
  return d.toISOString().slice(0, 10);
};
const MARK = 'zz-e2e';

const cleanup = async () => {
  for (let i = 0; i < 6; i++) {
    const r = await api('GET', PATH);
    if (r.status === 200) {
      for (const e of r.body.events) if (Object.values(e.title ?? {}).some(v => String(v).includes(MARK))) await api('DELETE', `${PATH}/${e.id}`);
      return;
    }
    await pause(15000);
  }
  throw new Error('no se pudo leer la agenda de «pruebas»');
};

(async () => {
  const before = await state.read();
  const listBefore = (await api('GET', PATH)).body.events?.map(e => e.id).sort() ?? [];
  const browser = await chromium.launch();
  const audit = async (p, name, root = 'main') => {
    await p.waitForTimeout(400);
    if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js' });
    const res = await p.evaluate(async ({ AXE, root }) => {
      const r = await axe.run(document, AXE);
      const scope = [...document.querySelectorAll(root)].pop() ?? document.body;
      const visible = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const controls = [...scope.querySelectorAll('button, a[href], input, select, textarea')].filter(visible);
      const small = controls.filter(e => { if (e.matches('input[type=checkbox]')) e = e.closest('label') ?? e; const b = e.getBoundingClientRect(); return b.height < 24 || b.width < 24; }).map(e => (e.getAttribute('aria-label') || e.id || e.textContent || e.tagName).trim().slice(0, 40));
      const noPointer = controls.filter(e => e.matches('button:not(:disabled), a[href], select, input[type=checkbox]') && getComputedStyle(e).cursor !== 'pointer').map(e => (e.getAttribute('aria-label') || e.id || e.textContent).trim().slice(0, 40));
      return { v: r.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' ; ')), small, noPointer, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    }, { AXE, root });
    const n = res.v.length + res.small.length + res.noPointer.length + (res.overflow ? 1 : 0);
    check(`auditoría: ${name}`, n === 0, res);
  };

  try {
    await cleanup();

    // ── Api ──────────────────────────────────────────────────────────────
    console.log('— api');
    const bad = await api('POST', PATH, { title: { es: `${MARK} sin fecha` }, state: 'published' });
    check('publicar sin fecha no se deja y dice qué falta', bad.status === 400 && bad.body.error?.code === 'EVENT_NOT_PUBLISHABLE'
      && (bad.body.error?.details ?? []).some(d => d.field === 'startDate'), bad.body);

    const past = await api('POST', PATH, { title: { es: `${MARK} pasado` }, startDate: day(-3), endDate: day(-3), allDay: true, state: 'published' });
    check('publicar uno ya pasado no se deja', past.status === 400 && (past.body.error?.details ?? []).some(d => d.field === 'ended'), past.body);

    const http = await api('POST', PATH, { title: { es: `${MARK} enlace` }, buttonKind: 'info', buttonUrl: 'http://inseguro.example' });
    check('el enlace del botón tiene que ser https', http.status === 400, http.status);

    const draft = await api('POST', PATH, { title: { es: `${MARK} borrador` } });
    check('un borrador se guarda solo con el título', draft.status === 201 || draft.status === 200, draft.body);
    const draftId = draft.body.event?.id;

    const pub = await api('POST', PATH, {
      title: { es: `${MARK} Jazz`, en: `${MARK} Jazz night` }, description: { es: 'Trío en directo.' },
      startDate: day(20), startTime: '22:00', endDate: day(21), endTime: '01:30', spaceId: state.SPACE,
      buttonKind: 'info', buttonUrl: 'https://agenda.example/jazz', state: 'published'
    });
    const pubEvent = pub.body.event;
    check('un evento completo se publica', [200, 201].includes(pub.status) && pubEvent?.state === 'published' && !!pubEvent.publishedAt, pub.body);
    check('acaba de madrugada: no se marca como terminado', pubEvent && !pubEvent.ended && !pubEvent.ongoing, pubEvent);

    const allDay = await api('PATCH', `${PATH}/${pubEvent.id}`, { allDay: true, buttonKind: 'call', buttonUrl: 'https://x.example' });
    check('todo el día quita las horas y «Llamar» quita el enlace', allDay.status === 200 && allDay.body.event.startTime === null
      && allDay.body.event.endTime === null && allDay.body.event.buttonUrl === null, allDay.body);

    const unpub = await api('PATCH', `${PATH}/${pubEvent.id}`, { state: 'draft' });
    check('quitar de la web lo deja en borrador', unpub.status === 200 && unpub.body.event.state === 'draft' && !unpub.body.event.publishedAt, unpub.body);

    const other = await api('PATCH', `${PATH}/zzzzzzzzzzzzzzzzzzzzzzzz`, { state: 'draft' });
    check('un evento que no existe da 404', other.status === 404, other.status);

    const list = (await api('GET', PATH)).body.events;
    check('la lista trae los dos', [draftId, pubEvent.id].every(id => list.some(e => e.id === id)), list.length);

    for (const id of [draftId, pubEvent.id]) await api('DELETE', `${PATH}/${id}`);
    check('borrar los quita', !(await api('GET', PATH)).body.events.some(e => [draftId, pubEvent.id].includes(e.id)));

    // ── Pantalla ─────────────────────────────────────────────────────────
    for (const [vpName, vp] of [['escritorio', { width: 1440, height: 900 }], ['móvil', { width: 390, height: 844 }]]) {
      console.log(`— ${vpName}`);
      await pause(20000);
      const ctx = await browser.newContext({ storageState: S + '/admin.json', viewport: vp, isMobile: vpName === 'móvil', hasTouch: vpName === 'móvil' });
      const p = await ctx.newPage();
      await p.goto(`${BASE}/restaurants/pruebas?s=events`);
      await p.getByRole('heading', { name: 'Agenda', level: 1 }).first().waitFor();
      await p.getByRole('button', { name: 'Añadir evento' }).waitFor();
      await audit(p, 'agenda vacía o con lo de antes');

      await p.getByRole('button', { name: 'Añadir evento' }).click();
      const dialog = p.getByRole('dialog');
      await dialog.getByRole('heading', { name: 'Nuevo evento' }).waitFor();
      await audit(p, 'diálogo de evento nuevo', '[role=dialog]');

      await dialog.getByRole('button', { name: 'Publicar en la web' }).click();
      await dialog.locator('#title-es[aria-invalid="true"], [aria-invalid="true"]').first().waitFor({ timeout: 5000 }).catch(() => {});
      check('publicar vacío marca los campos que faltan', (await dialog.locator('[aria-invalid="true"]').count()) > 0);
      check('y no lo crea', !(await api('GET', PATH)).body.events.some(e => String(e.title?.es ?? '').includes(MARK)));

      const title = `${MARK} Calçotada ${vpName}`;
      await dialog.locator('#title-es').fill(title);
      await dialog.locator('#ev-date').fill(day(30));
      await dialog.getByLabel('Todo el día').check();
      await dialog.getByRole('button', { name: 'Publicar en la web' }).click();
      await p.getByText(/Sale en tu web/).first().waitFor({ timeout: 10000 });
      const created = (await api('GET', PATH)).body.events.find(e => e.title?.es === title);
      check('el evento queda publicado, de todo el día', created?.state === 'published' && created.allDay && created.startDate === day(30) && created.endDate === day(30), created);

      const row = p.getByText(title, { exact: true }).first();
      await row.waitFor();
      check('sale en «Próximos» con «En la web»', await p.getByText('En la web', { exact: true }).first().isVisible());
      await audit(p, 'agenda con un evento');

      // Quitar de la web y volver a publicar desde «⋯».
      await p.getByRole('button', { name: `Más acciones: ${title}`, exact: true }).locator('visible=true').first().click();
      await p.getByRole('menuitem', { name: 'Quitar de la web' }).click();
      await pause(1500);
      check('«Quitar de la web» lo pasa a borrador', (await api('GET', PATH)).body.events.find(e => e.id === created.id)?.state === 'draft');
      await p.getByText('Borrador', { exact: true }).first().waitFor();

      await p.getByRole('button', { name: `Más acciones: ${title}`, exact: true }).locator('visible=true').first().click();
      await p.getByRole('menuitem', { name: 'Eliminar' }).click();
      await p.waitForTimeout(350);
      await audit(p, 'confirmar eliminar', '[role=alertdialog], [role=dialog]');
      await p.getByRole('button', { name: /^Sí, eliminar/ }).click();
      await pause(1500);
      check('«Eliminar» lo borra', !(await api('GET', PATH)).body.events.some(e => e.id === created.id));
      await ctx.close();
    }
  } catch (e) {
    fail++;
    console.log('FAIL excepción —', e.message);
  } finally {
    await cleanup().catch(e => { fail++; console.log('FAIL limpieza —', e.message); });
    await browser.close();
    const after = await state.read();
    const diff = Object.keys(before).filter(k => state.j(before[k]) !== state.j(after[k]));
    const listAfter = (await api('GET', PATH)).body.events?.map(e => e.id).sort() ?? [];
    console.log('«pruebas» restaurado; diferencias:', JSON.stringify(diff), '· agenda igual:', state.j(listBefore) === state.j(listAfter));
    if (diff.length || state.j(listBefore) !== state.j(listAfter)) fail++;
    await state.pool.end();
    console.log(`\n${pass} correctas, ${fail} fallidas`);
    process.exit(fail ? 1 : 0);
  }
})();
