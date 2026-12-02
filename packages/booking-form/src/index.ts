import { addDays, isBookable, isoDate, nextBookableDate, nowInMadrid, parseISO, slotsForDate, type HoursByDay, type Now } from './slots.ts';

export { bookingStrings } from './i18n.ts';
export * from './slots.ts';

export type BookingStrings = {
  pickDate: string;
  pickTime: string;
  prev: string;
  next: string;
  closed: string;
  closedDay: string;
  selectDateFirst: string;
  noSlots: string;
  nextOpen: string;
  afterMidnight: string;
  monthNames: string[];
  dayShort: string[];
  errName: string;
  errContact: string;
  errPhone: string;
  errEmail: string;
  errGuests: string;
  errDate: string;
  errTime: string;
  errSummary: string;
  guestOne: string;
  guestMany: string;
  sending: string;
  sent: string;
  sendFailed: string;
  callUs: string;
  mailSubject: string;
};

export type BookingConfig = {
  /** Índice = getDay() (0=Dom … 6=Sáb). Cada valor es una lista de turnos [open,close] en decimal. */
  hoursByDay: HoursByDay;
  strings: BookingStrings;
  bookingEmail: string;
  restaurantName: string;
  /** Sin clave, la reserva abre el programa de correo. */
  web3formsKey?: string;
  spaceName?: string;
  phone?: string;
  locale?: string;
  /** Si falta, `strings.sent`. */
  successText?: string;
  /** Clases utility (Tailwind) que la app quiera aplicar al día seleccionado. */
  classSelectedDay?: string;
  /** Clases utility para el slot de hora seleccionado. */
  classSelectedSlot?: string;
};

const DEFAULT_SELECTED_DAY = 'bg-accent text-bg font-semibold';
const DEFAULT_SELECTED_SLOT = 'bg-accent text-bg border-accent font-semibold';
const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

export const validSpanishPhone = (raw: string) =>
  /^(\+34)?[6789]\d{8}$/.test((raw || '').replace(/\s/g, ''));

/** 9-15 cifras, prefijo opcional. */
export const validPhone = (raw: string) => {
  const v = (raw || '').replace(/[\s().-]/g, '');
  return /^\+?\d{9,15}$/.test(v);
};

export const validEmail = (raw: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((raw || '').trim());

export const validGuests = (raw: string) => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 && n <= 20;
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);

const formatHumanDate = (iso: string) => {
  const d = parseISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const formatLongDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(parseISO(iso));

/**
 * Hidrata el form de reserva. Busca `#reservaForm` en el DOM y lee su config
 * desde `<script type="application/json" id="bookingConfig">` inyectado por
 * la app en el mismo scope.
 */
export function initBookingForm(): void {
  const form = document.getElementById('reservaForm') as HTMLFormElement | null;
  if (!form) return;
  const configEl = document.getElementById('bookingConfig');
  if (!configEl) return;
  const config = JSON.parse(configEl.textContent || '{}') as BookingConfig;
  const { hoursByDay, strings: tt, bookingEmail, restaurantName } = config;
  const locale = config.locale || document.documentElement.lang || 'es';
  const classSelectedDay = config.classSelectedDay ?? DEFAULT_SELECTED_DAY;
  const classSelectedSlot = config.classSelectedSlot ?? DEFAULT_SELECTED_SLOT;
  const now = (): Now => nowInMadrid();

  const msgEl = document.getElementById('reservaMsg');
  const summaryEl = form.querySelector<HTMLElement>('[data-booking-summary]');
  const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');

  // Honeypot de Web3Forms: un bot lo rellena, una persona no lo ve.
  if (!form.querySelector('[name="botcheck"]')) {
    const trap = document.createElement('input');
    Object.assign(trap, { type: 'checkbox', name: 'botcheck', tabIndex: -1, autocomplete: 'off' });
    trap.setAttribute('aria-hidden', 'true');
    trap.style.display = 'none';
    form.appendChild(trap);
  }

  const nameEl = form.querySelector<HTMLInputElement>('input[name="nombre"]');
  const phoneEl = form.querySelector<HTMLInputElement>('[data-input-phone]');
  const emailEl = form.querySelector<HTMLInputElement>('[data-input-email]');
  const guestsEl = form.querySelector<HTMLInputElement>('[data-input-guests]');
  const moreGuestsEl = form.querySelector<HTMLInputElement>('[data-input-guests-more]');
  const guestChipEls = form.querySelectorAll<HTMLButtonElement>('[data-guest-chip]');
  const dateBtn = form.querySelector<HTMLButtonElement>('[data-datepicker-btn]');
  const dateLabel = form.querySelector<HTMLElement>('[data-datepicker-label]');
  const dateInput = form.querySelector<HTMLInputElement>('[data-datepicker-input]');
  const datePop = form.querySelector<HTMLElement>('[data-datepicker-pop]');
  const timeBtn = form.querySelector<HTMLButtonElement>('[data-timepicker-btn]');
  const timeLabel = form.querySelector<HTMLElement>('[data-timepicker-label]');
  const timeInput = form.querySelector<HTMLInputElement>('[data-timepicker-input]');
  const timePop = form.querySelector<HTMLElement>('[data-timepicker-pop]');

  /** El control que recibe el foco y el aviso de cada campo (los selectores no son inputs). */
  const controlFor: Record<string, HTMLElement | null> = {
    nombre: nameEl,
    telefono: phoneEl,
    email: emailEl,
    personas: moreGuestsEl ?? (guestsEl?.type === 'hidden' ? guestChipEls[0] ?? null : guestsEl),
    fecha: dateBtn,
    hora: timeBtn
  };

  form.querySelectorAll<HTMLElement>('[data-error-for]').forEach(errEl => {
    const name = errEl.getAttribute('data-error-for') || '';
    errEl.id ||= `reserva-err-${name}`;
    const control = controlFor[name];
    if (control) {
      const described = new Set((control.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
      described.add(errEl.id);
      control.setAttribute('aria-describedby', [...described].join(' '));
    }
  });

  const showError = (name: string, msg: string) => {
    const errEl = form.querySelector<HTMLElement>(`[data-error-for="${name}"]`);
    const control = controlFor[name];
    if (control) {
      if (msg) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    }
    if (errEl) {
      errEl.textContent = msg;
      if (msg) errEl.setAttribute('data-error', '');
      else errEl.removeAttribute('data-error');
    }
    if (!msg && msgEl?.dataset.tone === 'error' && !form.querySelector('[aria-invalid="true"]')) {
      msgEl.textContent = '';
      delete msgEl.dataset.tone;
    }
  };

  let dpSelected: string | null = null;
  let tpSelected: { time: string; nextDay: boolean } | null = null;
  const today = now().iso;
  let dpMonth = parseISO(today).getMonth();
  let dpYear = parseISO(today).getFullYear();

  const timeText = () => (tpSelected ? `${tpSelected.time}${tpSelected.nextDay ? ` (${tt.afterMidnight})` : ''}` : '');
  const guestsText = () => {
    const n = parseInt(guestsEl?.value || '', 10);
    return Number.isFinite(n) && n > 0 ? (n === 1 ? tt.guestOne : tt.guestMany.replace('{n}', String(n))) : '';
  };

  const renderSummary = () => {
    if (!summaryEl) return;
    const parts = [guestsText(), dpSelected ? formatLongDate(dpSelected, locale) : '', timeText(), config.spaceName ?? ''].filter(Boolean);
    summaryEl.textContent = parts.join(' · ');
    summaryEl.toggleAttribute('hidden', !dpSelected && !tpSelected);
  };

  const setLabel = (el: HTMLElement | null, text: string, placeholder: boolean) => {
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('text-dim', placeholder);
    el.classList.toggle('italic', placeholder);
    el.classList.toggle('text-ink', !placeholder);
  };

  const clearTime = () => {
    tpSelected = null;
    if (timeInput) timeInput.value = '';
    setLabel(timeLabel, tt.pickTime, true);
  };

  const selectDate = (iso: string) => {
    dpSelected = iso;
    if (dateInput) dateInput.value = iso;
    setLabel(dateLabel, formatHumanDate(iso), false);
    showError('fecha', '');
    clearTime();
    renderSummary();
  };

  phoneEl?.addEventListener('input', () => {
    phoneEl.value = phoneEl.value.replace(/[^\d+ ()-]/g, '').replace(/(?!^)\+/g, '');
    if (validPhone(phoneEl.value)) showError('telefono', '');
  });
  phoneEl?.addEventListener('blur', () => {
    const v = phoneEl.value.trim();
    showError('telefono', v && !validPhone(v) ? tt.errPhone : '');
  });
  emailEl?.addEventListener('blur', () => {
    const v = emailEl.value.trim();
    showError('email', v && !validEmail(v) ? tt.errEmail : '');
  });
  emailEl?.addEventListener('input', () => {
    if (validEmail(emailEl.value)) showError('email', '');
  });
  nameEl?.addEventListener('input', () => {
    if (nameEl.value.trim()) showError('nombre', '');
  });

  const syncChips = () =>
    guestChipEls.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.guestChip === guestsEl?.value)));
  guestChipEls.forEach(chip =>
    chip.addEventListener('click', () => {
      if (!guestsEl) return;
      guestsEl.value = chip.dataset.guestChip || '';
      if (moreGuestsEl) moreGuestsEl.value = '';
      showError('personas', '');
      syncChips();
      renderSummary();
    })
  );
  moreGuestsEl?.addEventListener('input', () => {
    let v = moreGuestsEl.value.replace(/\D/g, '').slice(0, 2);
    if (parseInt(v, 10) > 20) v = '20';
    moreGuestsEl.value = v;
    if (guestsEl) guestsEl.value = v;
    if (validGuests(v)) showError('personas', '');
    syncChips();
    renderSummary();
  });
  moreGuestsEl?.addEventListener('blur', () => {
    showError('personas', moreGuestsEl.value && !validGuests(moreGuestsEl.value) ? tt.errGuests : '');
  });
  guestsEl?.addEventListener('input', () => {
    let v = guestsEl.value.replace(/\D/g, '').slice(0, 2);
    if (parseInt(v, 10) > 20) v = '20';
    guestsEl.value = v;
    if (validGuests(v)) showError('personas', '');
    syncChips();
    renderSummary();
  });
  guestsEl?.addEventListener('blur', () => {
    showError('personas', guestsEl.value && !validGuests(guestsEl.value) ? tt.errGuests : '');
  });
  syncChips();

  const popovers: Array<[HTMLButtonElement | null, HTMLElement | null]> = [[dateBtn, datePop], [timeBtn, timePop]];
  const closeAll = (returnFocus?: HTMLElement | null) => {
    popovers.forEach(([btn, pop]) => {
      pop?.classList.add('hidden');
      btn?.setAttribute('aria-expanded', 'false');
    });
    returnFocus?.focus();
  };
  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    if (!target.closest('[data-datepicker-btn], [data-datepicker-pop], [data-timepicker-btn], [data-timepicker-pop]')) closeAll();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = popovers.find(([, pop]) => pop && !pop.classList.contains('hidden'));
    if (open) closeAll(open[0]);
  });

  const navBtnCls = 'w-11 h-11 flex items-center justify-center rounded text-[18px] leading-none text-muted hover:text-accent hover:bg-line/40 cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent';

  const renderCalendar = () => {
    if (!datePop) return;
    const nowNow = now();
    const first = new Date(dpYear, dpMonth, 1);
    const daysInMonth = new Date(dpYear, dpMonth + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7;
    const todayDate = parseISO(nowNow.iso);
    const atCurrentMonth = dpYear === todayDate.getFullYear() && dpMonth === todayDate.getMonth();
    const monthName = tt.monthNames[dpMonth];

    const weekHead = tt.dayShort
      .map(d => `<div aria-hidden="true" class="text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-dim py-1.5">${d}</div>`)
      .join('');

    let cells = '';
    for (let i = 0; i < startOffset; i++) cells += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = isoDate(new Date(dpYear, dpMonth, d));
      const isPast = iso < nowNow.iso;
      const isDisabled = isPast || !isBookable(hoursByDay, iso, nowNow);
      const isSelected = dpSelected === iso;
      const isToday = iso === nowNow.iso;
      const label = `${d} ${monthName}${!isPast && isDisabled ? `, ${tt.closedDay}` : ''}`;
      const classes = [
        'w-full h-11 flex items-center justify-center text-[14px] font-sans tabular-nums rounded transition-colors',
        isDisabled ? 'text-dim/50 cursor-not-allowed line-through decoration-line/60' : 'text-ink hover:bg-accent hover:text-bg cursor-pointer',
        isSelected && !isDisabled ? classSelectedDay : '',
        isToday && !isSelected ? 'ring-1 ring-accent/60' : ''
      ].filter(Boolean).join(' ');
      cells += `<button type="button" class="${classes}" aria-label="${escapeHtml(label)}"${isSelected ? ' aria-pressed="true"' : ''}${isDisabled ? ' disabled' : ` data-day="${iso}"`}>${d}</button>`;
    }

    datePop.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <button type="button" data-dp-prev aria-label="${escapeHtml(tt.prev)}" class="${navBtnCls}"${atCurrentMonth ? ' disabled' : ''}><span aria-hidden="true">‹</span></button>
        <div class="font-serif text-[15px] font-medium tracking-tight text-ink" aria-live="polite">${monthName} ${dpYear}</div>
        <button type="button" data-dp-next aria-label="${escapeHtml(tt.next)}" class="${navBtnCls}"><span aria-hidden="true">›</span></button>
      </div>
      <div class="grid grid-cols-7 gap-1 mb-1">${weekHead}</div>
      <div class="grid grid-cols-7 gap-1">${cells}</div>
    `;

    datePop.querySelector('[data-dp-prev]')?.addEventListener('click', () => {
      dpMonth--;
      if (dpMonth < 0) { dpMonth = 11; dpYear--; }
      renderCalendar();
      datePop.querySelector<HTMLElement>('[data-dp-prev]:not([disabled])')?.focus();
    });
    datePop.querySelector('[data-dp-next]')?.addEventListener('click', () => {
      dpMonth++;
      if (dpMonth > 11) { dpMonth = 0; dpYear++; }
      renderCalendar();
      datePop.querySelector<HTMLElement>('[data-dp-next]')?.focus();
    });
    datePop.querySelectorAll<HTMLButtonElement>('[data-day]').forEach(btn =>
      btn.addEventListener('click', () => {
        selectDate(btn.getAttribute('data-day') || '');
        closeAll(timeBtn ?? dateBtn);
      })
    );
  };

  const slotBtn = (slot: { time: string; nextDay: boolean }) => {
    const isSel = tpSelected?.time === slot.time && tpSelected.nextDay === slot.nextDay;
    const cls = [
      'min-h-11 py-2 px-2 text-[14px] font-sans tabular-nums rounded border transition-colors',
      isSel ? classSelectedSlot : 'text-ink border-line hover:border-accent hover:bg-accent hover:text-bg cursor-pointer'
    ].join(' ');
    const label = slot.nextDay ? `${slot.time}, ${tt.afterMidnight}` : slot.time;
    return `<button type="button" class="${cls}" data-slot="${slot.time}" data-next-day="${slot.nextDay}" aria-label="${escapeHtml(label)}"${isSel ? ' aria-pressed="true"' : ''}>${slot.time}</button>`;
  };

  const renderTimeSlots = () => {
    if (!timePop) return;
    const note = (text: string) => `<p class="text-center text-muted italic text-[13px] py-5 px-2">${escapeHtml(text)}</p>`;
    if (!dpSelected) {
      timePop.innerHTML = note(tt.selectDateFirst);
      return;
    }
    const nowNow = now();
    const groups = slotsForDate(hoursByDay, dpSelected, nowNow);
    if (!groups.length) {
      const next = nextBookableDate(hoursByDay, addDays(dpSelected, 1), nowNow);
      timePop.innerHTML = note(tt.noSlots) + (next
        ? `<div class="text-center pb-2"><span class="block text-[12px] text-muted mb-2">${escapeHtml(tt.nextOpen)}</span><button type="button" data-goto-day="${next}" class="py-2 px-3 text-[13px] rounded border border-accent text-accent hover:bg-accent hover:text-bg cursor-pointer transition-colors">${escapeHtml(formatLongDate(next, locale))}</button></div>`
        : '');
      timePop.querySelector<HTMLButtonElement>('[data-goto-day]')?.addEventListener('click', e => {
        selectDate((e.currentTarget as HTMLElement).getAttribute('data-goto-day') || '');
        renderTimeSlots();
        timePop.querySelector<HTMLElement>('[data-slot]')?.focus();
      });
      return;
    }
    timePop.innerHTML = groups
      .map(group => {
        const sameDay = group.slots.filter(s => !s.nextDay);
        const late = group.slots.filter(s => s.nextDay);
        const grid = (slots: typeof group.slots) => `<div class="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5">${slots.map(slotBtn).join('')}</div>`;
        return `
          <div role="group" aria-label="${escapeHtml(group.range)}" class="mb-3 last:mb-0">
            <div class="text-[10px] uppercase tracking-[0.18em] text-dim font-semibold mb-2">${group.range}</div>
            ${sameDay.length ? grid(sameDay) : ''}
            ${late.length ? `<div class="text-[10px] uppercase tracking-[0.18em] text-dim font-semibold mt-3 mb-2">${escapeHtml(tt.afterMidnight)}</div>${grid(late)}` : ''}
          </div>`;
      })
      .join('');
    timePop.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(btn =>
      btn.addEventListener('click', () => {
        tpSelected = { time: btn.getAttribute('data-slot') || '', nextDay: btn.getAttribute('data-next-day') === 'true' };
        if (timeInput) timeInput.value = tpSelected.time;
        setLabel(timeLabel, timeText(), false);
        showError('hora', '');
        renderSummary();
        closeAll(timeBtn);
      })
    );
  };

  const toggle = (btn: HTMLButtonElement | null, pop: HTMLElement | null, render: () => void) => {
    btn?.setAttribute('aria-expanded', 'false');
    btn?.addEventListener('click', e => {
      e.stopPropagation();
      if (!pop) return;
      const isOpen = !pop.classList.contains('hidden');
      closeAll();
      if (isOpen) return;
      render();
      pop.classList.remove('hidden');
      btn.setAttribute('aria-expanded', 'true');
      pop.querySelector<HTMLElement>('[aria-pressed="true"], [data-day], [data-slot], [data-goto-day]')?.focus();
    });
  };
  toggle(dateBtn, datePop, () => {
    if (dpSelected) {
      dpMonth = parseISO(dpSelected).getMonth();
      dpYear = parseISO(dpSelected).getFullYear();
    }
    renderCalendar();
  });
  toggle(timeBtn, timePop, renderTimeSlots);

  const setMessage = (html: string, tone: 'info' | 'error' | 'ok') => {
    if (!msgEl) return;
    msgEl.innerHTML = html;
    msgEl.dataset.tone = tone;
  };

  const validate = () => {
    const errors: string[] = [];
    const fail = (name: string, msg: string) => { showError(name, msg); errors.push(name); };
    if (nameEl && !nameEl.value.trim()) fail('nombre', tt.errName);
    else showError('nombre', '');
    const phone = phoneEl?.value.trim() ?? '';
    const email = emailEl?.value.trim() ?? '';
    if (phone && !validPhone(phone)) fail('telefono', tt.errPhone);
    if (email && !validEmail(email)) fail('email', tt.errEmail);
    if (!phone && !email) fail(phoneEl ? 'telefono' : 'email', tt.errContact);
    if (guestsEl && !validGuests(guestsEl.value)) fail('personas', tt.errGuests);
    if (dateInput && !dateInput.value) fail('fecha', tt.errDate);
    if (timeInput && !timeInput.value) fail('hora', tt.errTime);
    return errors;
  };

  const phoneLink = () =>
    config.phone ? ` ${escapeHtml(tt.callUs)} <a class="underline" href="tel:${escapeHtml(config.phone.replace(/\s/g, ''))}">${escapeHtml(config.phone)}</a>.` : '';

  const showSent = () => {
    form.dataset.state = 'sent';
    // Si el aviso está dentro de un bloque que se oculta, se saca para que siga visible.
    if (msgEl && form.contains(msgEl) && msgEl.parentElement !== form) form.appendChild(msgEl);
    if (msgEl) msgEl.style.gridColumn = '1 / -1';
    Array.from(form.children).forEach(child => {
      if (child !== msgEl && child !== summaryEl && (child as HTMLElement).getAttribute('name') !== 'botcheck') child.classList.add('hidden');
    });
    setMessage(escapeHtml(config.successText || tt.sent), 'ok');
    msgEl?.setAttribute('tabindex', '-1');
    msgEl?.focus();
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const errors = validate();
    if (errors.length) {
      setMessage(escapeHtml(tt.errSummary), 'error');
      controlFor[errors[0]]?.focus();
      return;
    }
    const d = new FormData(form);
    if (d.get('botcheck')) return;
    const fecha = formatHumanDate(String(d.get('fecha') || ''));
    const hora = timeText();
    const fields: Record<string, string> = {
      Nombre: String(d.get('nombre') || ''),
      Teléfono: String(d.get('telefono') || '') || '—',
      Email: String(d.get('email') || '') || '—',
      Personas: String(d.get('personas') || ''),
      Fecha: fecha,
      Hora: hora,
      ...(config.spaceName ? { Espacio: config.spaceName } : {}),
      Comentarios: String(d.get('notas') || '') || '—',
      Idioma: locale
    };
    const subject = `${tt.mailSubject} · ${restaurantName} · ${fecha} ${hora}`;

    if (!config.web3formsKey) {
      const body = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
      window.location.href = `mailto:${bookingEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return;
    }

    const original = submitBtn?.innerHTML ?? '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = tt.sending;
    }
    form.setAttribute('aria-busy', 'true');
    setMessage(escapeHtml(tt.sending), 'info');
    let ok = false;
    try {
      const res = await fetch(WEB3FORMS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: config.web3formsKey,
          subject,
          from_name: fields.Nombre,
          ...(fields.Email !== '—' ? { replyto: fields.Email } : {}),
          botcheck: '',
          ...fields
        }),
        signal: AbortSignal.timeout(15_000)
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean } | null;
      ok = res.ok && json?.success === true;
    } catch {
      ok = false;
    }
    form.removeAttribute('aria-busy');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = original;
    }
    if (ok) showSent();
    else setMessage(escapeHtml(tt.sendFailed) + phoneLink(), 'error');
  });

  renderSummary();
}
