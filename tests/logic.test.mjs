// Tests for the pure logic inside index.html. Run: node --test tests/
// The block between the LOGIC markers is extracted and run in a sandbox, so the app stays a single file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

export function loadLogic() {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const m = html.match(/\/\* ===== LOGIC START ===== \*\/([\s\S]*?)\/\* ===== LOGIC END ===== \*\//);
  if (!m) throw new Error('LOGIC markers not found in index.html');
  const ctx = vm.createContext({});
  vm.runInContext(m[1], ctx);
  return ctx;
}

const L = loadLogic();
const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

// ---- Task 1: backup compatibility ----
test('parseBackup reads a comma CSV', () => {
  const r = L.parseBackup('date,time,type,minutes,ml\n2026-12-01,14:05,left,18,0\n2026-12-01,15:00,water,0,250\n');
  assert.equal(r.length, 2);
  assert.equal(r[0].type, 'left');
  assert.equal(r[0].start, at(2026, 12, 1, 14, 5));
  assert.equal(r[0].min, '18');
  assert.equal(r[0].ml, '0');
  assert.equal(r[1].type, 'water');
});

test('parseBackup reads a semicolon CSV with BOM', () => {
  const r = L.parseBackup('﻿date;time;type;minutes;ml\n2026-12-01;14:05;left;18;0\n');
  assert.equal(r.length, 1);
  assert.equal(r[0].start, at(2026, 12, 1, 14, 5));
});

test('parseBackup reads the old JSON backup', () => {
  const r = L.parseBackup(JSON.stringify({ entries: [{ type: 'water', start: 1, ml: 250 }] }));
  assert.equal(r.length, 1);
  assert.equal(r[0].ml, 250);
});

test('parseBackup rejects a CSV without a type column', () => {
  assert.throws(() => L.parseBackup('date,time,minutes\n2026-12-01,14:05,18\n'));
});

// ---- Task 2: theme by clock ----
test('autoTheme switches at 7:00 and 20:00', () => {
  assert.equal(L.autoTheme(at(2026, 12, 13, 6, 59)), 'dark');
  assert.equal(L.autoTheme(at(2026, 12, 13, 7, 0)), 'light');
  assert.equal(L.autoTheme(at(2026, 12, 13, 19, 59)), 'light');
  assert.equal(L.autoTheme(at(2026, 12, 13, 20, 0)), 'dark');
});

test('nextSwitch returns the next 7:00 or 20:00 strictly after now', () => {
  assert.equal(L.nextSwitch(at(2026, 12, 13, 14, 0)), at(2026, 12, 13, 20, 0));
  assert.equal(L.nextSwitch(at(2026, 12, 13, 21, 0)), at(2026, 12, 14, 7, 0));
  assert.equal(L.nextSwitch(at(2026, 12, 13, 7, 0)), at(2026, 12, 13, 20, 0));
  assert.equal(L.nextSwitch(at(2026, 12, 13, 3, 0)), at(2026, 12, 13, 7, 0));
});

test('activeTheme keeps a manual choice only until the next switch', () => {
  const ov = { theme: 'light', until: L.nextSwitch(at(2026, 12, 13, 6, 58)) };
  assert.equal(L.activeTheme(ov, at(2026, 12, 13, 6, 59)), 'light');
  assert.equal(L.activeTheme({ theme: 'dark', until: ov.until }, at(2026, 12, 13, 7, 1)), 'light');
  assert.equal(L.activeTheme(null, at(2026, 12, 13, 22, 0)), 'dark');
});

// ---- Task 3: top of the page ----
test('lastFeed is null with no nursing entries', () => {
  assert.equal(L.lastFeed([], at(2026, 12, 13, 14, 0)), null);
  assert.equal(L.lastFeed([{ type: 'water', start: at(2026, 12, 13, 13), ml: 250 }], at(2026, 12, 13, 14)), null);
});

test('lastFeed counts from the end of the last feed and suggests the other side', () => {
  const entries = [
    { type: 'right', start: at(2026, 12, 13, 9, 0), min: 10 },
    { type: 'left', start: at(2026, 12, 13, 12, 0), min: 18 },
    { type: 'water', start: at(2026, 12, 13, 13, 0), ml: 250 },
  ];
  assert.deepEqual({ ...L.lastFeed(entries, at(2026, 12, 13, 14, 28)) }, { side: 'left', ago: 130, next: 'right', prev: null });
});

test('lastFeed: both breasts in a row suggests starting with the last one', () => {
  const entries = [
    { type: 'left', start: at(2026, 12, 13, 10, 0), min: 15 },
    { type: 'right', start: at(2026, 12, 13, 10, 17), min: 12 },
  ];
  assert.deepEqual({ ...L.lastFeed(entries, at(2026, 12, 13, 11, 0)) }, { side: 'right', ago: 31, next: 'right', prev: 'left' });
});

test('lastFeed: the other breast more than 30 min later is a new feed', () => {
  const entries = [
    { type: 'left', start: at(2026, 12, 13, 10, 0), min: 15 },
    { type: 'right', start: at(2026, 12, 13, 10, 46), min: 12 },
  ];
  assert.equal(L.lastFeed(entries, at(2026, 12, 13, 12, 0)).next, 'left');
  assert.equal(L.lastFeed(entries, at(2026, 12, 13, 12, 0)).prev, null);
});

test('lastFeed: exactly 30 min gap still counts as the same feed', () => {
  const entries = [
    { type: 'left', start: at(2026, 12, 13, 10, 0), min: 15 },
    { type: 'right', start: at(2026, 12, 13, 10, 45), min: 12 },
  ];
  assert.equal(L.lastFeed(entries, at(2026, 12, 13, 12, 0)).next, 'right');
});

test('lastFeed: the same breast twice in a row still suggests the other one', () => {
  const entries = [
    { type: 'left', start: at(2026, 12, 13, 10, 0), min: 10 },
    { type: 'left', start: at(2026, 12, 13, 10, 12), min: 8 },
  ];
  assert.equal(L.lastFeed(entries, at(2026, 12, 13, 11, 0)).next, 'right');
});

test('todayTotals sums only the given day', () => {
  const entries = [
    { type: 'left', start: at(2026, 12, 13, 8), min: 20 },
    { type: 'right', start: at(2026, 12, 13, 11), min: 15 },
    { type: 'pump', start: at(2026, 12, 13, 10), min: 10, ml: 90 },
    { type: 'water', start: at(2026, 12, 13, 9), ml: 250 },
    { type: 'left', start: at(2026, 12, 12, 23), min: 30 },
  ];
  assert.deepEqual({ ...L.todayTotals(entries, at(2026, 12, 13, 15)) }, { min: 35, pump: 90, water: 250 });
});

test('fmtAgo shows minutes or hours', () => {
  assert.equal(L.fmtAgo(5), '5 min');
  assert.equal(L.fmtAgo(130), '2h10');
  assert.equal(L.fmtAgo(60), '1h00');
});

// ---- Task 4: edit / add sheet ----
test('normalizeEntry zeroes fields that do not apply to the type', () => {
  const a = L.normalizeEntry({ type: 'left', start: 1, min: '20', ml: 90 });
  assert.equal(a.min, 20); assert.equal(a.ml, 0);
  const w = L.normalizeEntry({ type: 'water', start: 1, min: 12, ml: '250' });
  assert.equal(w.min, 0); assert.equal(w.ml, 250);
  const p = L.normalizeEntry({ type: 'pump', start: 1, min: '', ml: '90' });
  assert.equal(p.min, 0); assert.equal(p.ml, 90);
});

test('validateEntry checks minutes for feeds and ml for pump and water', () => {
  assert.equal(typeof L.validateEntry({ type: 'left', start: 1, min: 0, ml: 0 }), 'string');
  assert.equal(typeof L.validateEntry({ type: 'right', start: 1, min: 301, ml: 0 }), 'string');
  assert.equal(L.validateEntry({ type: 'right', start: 1, min: 300, ml: 0 }), null);
  assert.equal(typeof L.validateEntry({ type: 'water', start: 1, min: 0, ml: 0 }), 'string');
  assert.equal(L.validateEntry({ type: 'pump', start: 1, min: 0, ml: 90 }), null);
  assert.equal(typeof L.validateEntry({ type: 'pump', start: NaN, min: 0, ml: 90 }), 'string');
});

// ---- Task 5: charts ----
test('dayStarts lists local midnights, oldest first, ending today', () => {
  const now = at(2026, 12, 13, 15, 30);
  const d = L.dayStarts(5, now);
  assert.equal(d.length, 5);
  assert.equal(d[4], at(2026, 12, 13));
  assert.equal(d[0], at(2026, 12, 9));
});

test('sumByDay counts a feed on the day it started', () => {
  const now = at(2026, 12, 13, 10);
  const s = L.sumByDay([{ type: 'left', start: at(2026, 12, 12, 23, 50), min: 30 }], ['left', 'right'], 'min', 2, now);
  assert.deepEqual(Array.from(s, r => Array.from(r)), [[30, 0], [0, 0]]);
});

test('sumByDay with no entries gives zeros', () => {
  const s = L.sumByDay([], ['water'], 'ml', 3, at(2026, 12, 13, 10));
  assert.deepEqual(Array.from(s, r => Array.from(r)), [[0], [0], [0]]);
});

test('feedPoints keeps only nursing feeds with a fractional hour', () => {
  const now = at(2026, 12, 13, 20);
  const p = L.feedPoints([
    { type: 'right', start: at(2026, 12, 13, 14, 30), min: 10 },
    { type: 'pump', start: at(2026, 12, 13, 9), ml: 90 },
    { type: 'left', start: at(2026, 12, 1, 9), min: 10 },
  ], 3, now);
  assert.equal(p.length, 1);
  assert.deepEqual({ ...p[0] }, { day: 2, hour: 14.5, type: 'right' });
});

// ---- Final review fixes ----
test('updateEntry changes only the chosen object even when ids repeat', () => {
  const a = { id: 7, type: 'left', start: 1, min: 10, ml: 0 }, b = { id: 7, type: 'left', start: 2, min: 12, ml: 0 };
  const list = [a, b];
  L.updateEntry(list, b, { type: 'right', start: 3, min: 20, ml: 0 });
  assert.deepEqual({ ...a }, { id: 7, type: 'left', start: 1, min: 10, ml: 0 });
  assert.deepEqual({ ...b }, { id: 7, type: 'right', start: 3, min: 20, ml: 0 });
});

test('removeEntry deletes only the chosen object even when ids repeat', () => {
  const a = { id: 7, type: 'left', start: 1, min: 10 }, b = { id: 7, type: 'left', start: 2, min: 12 };
  const list = [a, b];
  L.removeEntry(list, b);
  assert.equal(list.length, 1);
  assert.equal(list[0], a);
});

// ---- Full-screen timer: ring until the average ----
test('avgFeed is null with fewer than 3 feeds on that side', () => {
  const e = [{ type: 'left', start: 1, min: 10 }, { type: 'left', start: 2, min: 12 }, { type: 'right', start: 3, min: 30 }];
  assert.equal(L.avgFeed(e, 'left'), null);
});

test('avgFeed averages the last 10 feeds of that side only', () => {
  const e = [];
  for (let i = 0; i < 12; i++) e.push({ type: 'left', start: i * 1000, min: i < 2 ? 99 : (i % 2 ? 10 : 20) });
  e.push({ type: 'right', start: 50000, min: 60 }, { type: 'pump', start: 60000, min: 40, ml: 90 });
  assert.equal(L.avgFeed(e, 'left'), 15);
});

test('ringFraction fills toward the average and never passes full', () => {
  assert.equal(L.ringFraction(7.5 * 60000, 15), 0.5);
  assert.equal(L.ringFraction(20 * 60000, 15), 1);
  assert.equal(L.ringFraction(7.5 * 60000, null), 0.5);
  assert.equal(L.ringFraction(-1000, 15), 0);
});
