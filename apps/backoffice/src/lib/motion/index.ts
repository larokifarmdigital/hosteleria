'use client';

import { gsap } from 'gsap';
import { useLayoutEffect, type RefObject } from 'react';

export { gsap };

/** «Calmado» o «reducir movimiento» del sistema: todo pasa al instante. */
let calmPref = false;
export function setCalm(calm: boolean) { calmPref = calm; }
export function isCalm(): boolean {
  if (calmPref) return true;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export const w = (d: number) => (isCalm() ? 0 : d);

type Edges = { t: number; r: number; b: number; l: number };
type Clip = { box: HTMLElement; layer: HTMLElement; s: Edges; round: number; ready: boolean; line: boolean };

function edgesOf(box: HTMLElement, el: HTMLElement): Edges {
  return { t: el.offsetTop, l: el.offsetLeft, r: box.clientWidth - el.offsetLeft - el.offsetWidth, b: box.clientHeight - el.offsetTop - el.offsetHeight };
}
function paint(c: Clip) {
  c.layer.style.clipPath = `inset(${c.s.t}px ${c.s.r}px ${c.s.b}px ${c.s.l}px round ${c.round}px)`;
}
/** El borde de delante se mueve primero y el de detrás le sigue 0,1 s después. */
function moveTo(c: Clip, el: HTMLElement, animate: boolean) {
  const to = edgesOf(c.box, el);
  if (c.line) { to.t = 0; to.b = 0; }
  gsap.killTweensOf(c.s);
  if (!c.ready || !animate || isCalm()) { Object.assign(c.s, to); c.ready = true; paint(c); return; }
  const horiz = Math.abs(to.l - c.s.l) >= Math.abs(to.t - c.s.t);
  const fwd = horiz ? to.l > c.s.l : to.t > c.s.t;
  const lead: keyof Edges = horiz ? (fwd ? 'r' : 'l') : (fwd ? 'b' : 't');
  const trail: keyof Edges = horiz ? (fwd ? 'l' : 'r') : (fwd ? 't' : 'b');
  const rest = (['t', 'r', 'b', 'l'] as (keyof Edges)[]).filter(k => k !== lead && k !== trail);
  const onUpdate = () => paint(c);
  gsap.to(c.s, { [lead]: to[lead], duration: 0.42, ease: 'power3.out', onUpdate });
  gsap.to(c.s, { [trail]: to[trail], duration: 0.46, delay: 0.1, ease: 'power3.inOut', onUpdate });
  gsap.to(c.s, { ...Object.fromEntries(rest.map(k => [k, to[k]])), duration: 0.45, ease: 'power3.inOut', onUpdate });
}

/** Copia del contenedor con el estado «elegido»: al pasar la marca, el texto cambia de color debajo. */
function makeLayer(box: HTMLElement, clone: boolean, className: string): HTMLElement {
  const layer = clone ? (box.cloneNode(true) as HTMLElement) : document.createElement('span');
  for (const el of [layer, ...Array.from(layer.querySelectorAll<HTMLElement>('*'))]) {
    for (const p of ['transform', 'opacity', 'translate', 'rotate', 'scale', 'visibility']) el.style.removeProperty(p);
    if (el === layer) continue;
    for (const at of Array.from(el.attributes)) if (at.name === 'id' || at.name.startsWith('aria-') || at.name.startsWith('data-') || at.name === 'name' || at.name === 'for') el.removeAttribute(at.name);
    if (el.matches('a,button,input,select,textarea,[tabindex]')) el.setAttribute('tabindex', '-1');
  }
  for (const at of Array.from(layer.attributes)) if (at.name !== 'class') layer.removeAttribute(at.name);
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('inert', '');
  layer.className = `${clone ? layer.className + ' ' : ''}clip-layer ${className}`.trim();
  return layer;
}

/** `activeSelector` encuentra la opción elegida dentro de `ref`; `key` cambia con la elección o el contenido. */
export function useClipIndicator(
  ref: RefObject<HTMLElement | null>,
  activeSelector: string,
  key: unknown,
  opts: { clone?: boolean; round?: number; className?: string; line?: boolean } = {}
) {
  const { clone = true, round = 999, className = '', line = false } = opts;
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const stored = (box as HTMLElement & { __clip?: Clip }).__clip;
    // La copia se rehace siempre: los textos o los contadores pueden haber cambiado.
    stored?.layer.remove();
    const layer = makeLayer(box, clone, className);
    box.appendChild(layer);
    const c: Clip = stored ? { ...stored, layer } : { box, layer, s: { t: 0, r: 0, b: 0, l: 0 }, round, ready: false, line };
    (box as HTMLElement & { __clip?: Clip }).__clip = c;
    paint(c);
    const active = box.querySelector<HTMLElement>(`:scope ${activeSelector}:not(.clip-layer *)`);
    layer.style.opacity = active ? '1' : '0';
    if (active) moveTo(c, active, Boolean(stored));
    const ro = new ResizeObserver(() => { const a = box.querySelector<HTMLElement>(`:scope ${activeSelector}:not(.clip-layer *)`); if (a) moveTo(c, a, false); });
    ro.observe(box);
    return () => { ro.disconnect(); };
  }, [ref, activeSelector, key, clone, round, className, line]);
  useLayoutEffect(() => () => {
    const box = ref.current as (HTMLElement & { __clip?: Clip }) | null;
    if (box?.__clip) { gsap.killTweensOf(box.__clip.s); box.__clip.layer.remove(); delete box.__clip; }
  }, [ref]);
}

/** Entrada de una pantalla: título letra a letra, tarjetas que suben, barras que se llenan. */
export function enterView(root: HTMLElement | null) {
  if (!root || isCalm()) return;
  const q = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
  const tl = gsap.timeline();
  tl.fromTo(q('[data-split] .ch'), { yPercent: 115, rotation: 6 }, { yPercent: 0, rotation: 0, duration: 0.8, ease: 'expo.out', stagger: 0.02, clearProps: 'transform' }, 0);
  tl.fromTo(q('[data-enter="fade"]'), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, clearProps: 'transform,opacity' }, 0.1);
  tl.fromTo(q('[data-enter="card"]'), { y: 24, scale: 0.97, opacity: 0, transformOrigin: '50% 0%' }, { y: 0, scale: 1, opacity: 1, duration: 1.2, ease: 'expo.out', stagger: 0.07, clearProps: 'transform,opacity' }, 0.05);
  tl.fromTo(q('[data-enter="bar"]'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 1.4, ease: 'expo.out', stagger: 0.06, clearProps: 'transform' }, 0.35);
  tl.fromTo(q('[data-enter="pop"]'), { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.8)', stagger: 0.04, clearProps: 'transform,opacity' }, 0.4);
  tl.fromTo(q('[data-enter="row"]'), { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'power2.out', stagger: 0.03, clearProps: 'opacity' }, 0.3);
  return tl;
}

export function countUp(el: HTMLElement, to: number, format: (n: number) => string, delay = 0.35) {
  if (isCalm()) { el.textContent = format(to); return; }
  const o = { v: 0 };
  gsap.to(o, { v: to, duration: 1.4, ease: 'expo.out', delay, onUpdate: () => { el.textContent = format(o.v); } });
}

export function popIn(el: HTMLElement | null, origin = '50% 0%') {
  if (!el || isCalm()) return;
  gsap.fromTo(el, { opacity: 0, y: -6, scale: 0.93, transformOrigin: origin }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });
}

/** El tema nuevo se abre en un círculo que nace en el botón pulsado. */
export function themeTransition(origin: Element | null, apply: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
  if (!origin || !doc.startViewTransition || isCalm()) { apply(); return; }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const root = document.documentElement;
  root.classList.add('no-transitions');
  const vt = doc.startViewTransition(apply);
  vt.ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 1200, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  vt.finished.finally(() => root.classList.remove('no-transitions'));
}
