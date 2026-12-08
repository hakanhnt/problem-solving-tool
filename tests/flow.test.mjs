// 8 adımlı akış hizalaması: adım sabitleri, eski (v1) kayıtların yeni sıraya
// taşınması ve yeni sıradaki adım ölçütleri / rehber görevleri.
//
// Yeni akış: 1 Problem · 2 İş sürücüleri (harita + analiz) · 3 Alt problemler ·
// 4 Kök neden · 5 Karar kriterleri · 6 Çözüm seçenekleri · 7 Karar ·
// 8 Uygulama, doğrulama, kalıcılaştırma · (9 = rapor görünümü, adım sayılmaz)
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP_COUNT, REPORT_STEP, FLOW_VERSION, migrateStep, migrateCaseFlow, ensureCaseFields } from '../src/lib/flow.js';
import { stepsFor, agentTitlesFor, agentIntrosFor, blankCase, exampleCase, exampleCase2 } from '../src/lib/defaults.js';
import { stepChecklist, removeRootCause } from '../src/lib/derive.js';
import { buildCoachTask, coachItems, buildSystem, buildHelpSystem } from '../src/lib/ai.js';

test('akış sabitleri: 8 adım + ayrı rapor görünümü', () => {
  assert.equal(STEP_COUNT, 8);
  assert.equal(REPORT_STEP, 9);
  assert.equal(FLOW_VERSION, 2);
  for (const lang of ['tr', 'en']) {
    assert.equal(stepsFor(lang).length, 9, 'başlıklar: 8 adım + rapor');
    assert.equal(agentTitlesFor(lang).length, 9);
    assert.equal(agentIntrosFor(lang).length, 9);
  }
});

test('adım başlıkları CEO sırasını izler', () => {
  const t = stepsFor('tr').map(s => s.title);
  assert.match(t[0], /Problem/);
  assert.match(t[1], /Sürücü/);
  assert.match(t[2], /Alt Problem/);
  assert.match(t[3], /Kök Neden/);
  assert.match(t[4], /Kriter/);
  assert.match(t[5], /Seçenek/);
  assert.match(t[6], /Karar/);
  assert.match(t[7], /Uygulama/);
  assert.match(t[8], /Rapor/);
});

test('migrateStep: eski adım numarası yeni sıraya çevrilir', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(migrateStep), [1, 2, 2, 3, 4, 6, 8, 9]);
  assert.equal(migrateStep(undefined), 1);
  assert.equal(migrateStep(42), 1);
});

test('migrateCaseFlow: adım anahtarlı sohbet ve rehber verisi kayıpsız taşınır', () => {
  const c = blankCase();
  delete c.flowV;
  c.ai = { 1: [{ role: 'user', content: 'p' }], 2: [{ role: 'user', content: 'd' }], 3: [{ role: 'user', content: 'a' }], 4: [{ role: 'user', content: 'b' }], 5: [{ role: 'user', content: 'k' }], 6: [{ role: 'user', content: 'karar' }], 7: [{ role: 'user', content: 'izleme' }], 8: [{ role: 'user', content: 'rapor' }] };
  c.coach = {
    2: { status: 'done', intro: 'i2', items: [{ kind: 'driver', title: 'D' }], questions: ['q2'] },
    3: { status: 'done', intro: 'i3', items: [{ kind: 'da', title: 'A' }, { kind: 'sipoc', title: 'S' }], questions: ['q3'] },
    4: { status: 'done', intro: '', items: [{ kind: 'finding', title: 'B' }], questions: [] },
    5: { status: 'done', intro: '', items: [{ kind: 'rootcause', title: 'KN' }], questions: [] },
    6: { status: 'done', intro: '', items: [{ kind: 'alt', title: 'A1' }, { kind: 'criterion', title: 'K' }], questions: [] }
  };
  migrateCaseFlow(c);
  assert.equal(c.flowV, 2);
  // sohbet: 2+3 → 2 (sırayla), 4 → 3, 5 → 4, 6 → 7 (karar uzmanı), 7 → 8, 8 → 9
  assert.deepEqual(c.ai[2].map(m => m.content), ['d', 'a']);
  assert.deepEqual(c.ai[3].map(m => m.content), ['b']);
  assert.deepEqual(c.ai[4].map(m => m.content), ['k']);
  assert.deepEqual(c.ai[7].map(m => m.content), ['karar']);
  assert.deepEqual(c.ai[8].map(m => m.content), ['izleme']);
  assert.deepEqual(c.ai[9].map(m => m.content), ['rapor']);
  assert.equal(c.ai[5], undefined);
  assert.equal(c.ai[6], undefined);
  // rehber: 2+3 birleşir, 4 → 3, 5 → 4, 6 → 6
  assert.deepEqual(c.coach[2].items.map(i => i.kind), ['driver', 'da', 'sipoc']);
  assert.deepEqual(c.coach[2].questions, ['q2', 'q3']);
  assert.equal(c.coach[3].items[0].kind, 'finding');
  assert.equal(c.coach[4].items[0].kind, 'rootcause');
  assert.deepEqual(c.coach[6].items.map(i => i.kind), ['alt', 'criterion']);
  assert.equal(c.coach[5], undefined);
});

test('migrateCaseFlow: ikinci kez çalışınca veriyi bozmaz (idempotent)', () => {
  const c = blankCase();
  delete c.flowV;
  c.ai = { 4: [{ role: 'user', content: 'b' }] };
  migrateCaseFlow(c);
  const snap = JSON.stringify(c);
  migrateCaseFlow(c);
  assert.equal(JSON.stringify(c), snap);
});

test('migrateCaseFlow: yarıda kalmış (busy) rehber çağrısı taşınmaz', () => {
  const c = blankCase();
  delete c.flowV;
  c.coach = { 4: { status: 'busy', items: [], questions: [] } };
  migrateCaseFlow(c);
  assert.equal(c.coach[3], undefined);
});

test('ensureCaseFields: yeni alanlar eski kayıtlara varsayılanla eklenir', () => {
  const c = { problem: { statement: 'x' }, alternatives: [{ name: 'A', method: '', note: '' }] };
  ensureCaseFields(c);
  assert.equal(c.problem.importance, '');
  assert.equal(c.alternatives[0].test, '');
  assert.deepEqual(c.alternatives[0].rcs, []);
  assert.deepEqual(c.standard, { what: '', owner: '', date: '', spread: '', check: '' });
});

test('yeni ve örnek vakalar yeni akış sürümüyle doğar', () => {
  for (const c of [blankCase(), blankCase('X', 'en'), exampleCase(), exampleCase('en'), exampleCase2()]) {
    assert.equal(c.flowV, 2);
    assert.equal(typeof c.problem.importance, 'string');
    assert.ok(c.standard && typeof c.standard.what === 'string');
  }
});

test('örnek vakalar yeni alanları örnekler: önem, alternatif testi ve kök neden bağı', () => {
  for (const c of [exampleCase(), exampleCase('en'), exampleCase2()]) {
    assert.ok(c.problem.importance.trim(), 'önem dolu olmalı');
    assert.ok(c.alternatives.every(a => (a.test || '').trim()), 'her alternatifin test önerisi olmalı');
    assert.ok(c.alternatives.every(a => Array.isArray(a.rcs) && a.rcs.length), 'her alternatif kök nedene bağlı olmalı');
  }
});

// ---- Adım ölçütleri (yeni sıra) ----

const labels = (c, step) => stepChecklist(c, step, 'tr').items.map(i => i.label);

test('Adım 1: kapsam, büyüklük ve önem aranır', () => {
  assert.ok(labels({}, 1).some(l => /önem/i.test(l)));
  const c = blankCase();
  c.problem = { ...c.problem, statement: 'Yol süresi 45 yerine 65 gün', target: '45', actual: '65', direction: 'dusuk', importance: 'Stok devir hızı düşüyor' };
  assert.equal(stepChecklist(c, 1).missing, 0);
});

test('Adım 2: sürücü haritası ve alt bileşen analizi tek adımda', () => {
  const l = labels({}, 2);
  assert.ok(l.some(x => /iş sürücüsü/i.test(x)));
  assert.ok(l.some(x => /alt bileşen/i.test(x)));
});

test('Adım 3 alt problemler (bulgular), Adım 4 kök neden', () => {
  assert.ok(labels({}, 3).some(x => /bulgu/i.test(x)));
  assert.ok(labels({}, 3).some(x => /Pareto/i.test(x)));
  assert.ok(labels({}, 4).some(x => /kök neden/i.test(x)));
});

test('Adım 5: ölçülebilir kriterler — ağırlık %100 ve puan tanımları', () => {
  const l = labels({}, 5);
  assert.ok(l.some(x => /%100/.test(x)));
  assert.ok(l.some(x => /puan tanım/i.test(x)));
  // Yeni çalışmanın hazır kriterleri ölçütleri karşılar
  assert.equal(stepChecklist(blankCase(), 5).missing, 0);
  const c = blankCase();
  c.criteria[0].d1 = ''; c.criteria[0].d3 = ''; c.criteria[0].d5 = '';
  assert.equal(stepChecklist(c, 5).missing, 1);
});

test('Adım 6: en az 2 seçenek, kök neden bağı ve test önerisi', () => {
  const l = labels({}, 6);
  assert.ok(l.some(x => /alternatif/i.test(x)));
  assert.ok(l.some(x => /kök neden/i.test(x)));
  assert.ok(l.some(x => /test/i.test(x)));
  assert.equal(stepChecklist(exampleCase(), 6).missing, 0);
});

test('Adım 7: matris puanlandı, karar ve gerekçe yazıldı', () => {
  const l = labels({}, 7);
  assert.ok(l.some(x => /puanland/i.test(x)));
  assert.ok(l.some(x => /karar/i.test(x)));
  assert.equal(stepChecklist(exampleCase(), 7).missing, 0);
});

test('Adım 8: kim-ne-ne zaman, doğrulama ve kalıcı standart', () => {
  const l = labels({}, 8);
  assert.ok(l.some(x => /sorumlu/i.test(x)));
  assert.ok(l.some(x => /KPI ölçümü/i.test(x)));
  assert.ok(l.some(x => /retrospektif/i.test(x)));
  assert.ok(l.some(x => /standart/i.test(x)));
});

test('Rapor görünümü (9): raporlanacak içerik ve izlenebilirlik', () => {
  const l = labels({}, REPORT_STEP);
  assert.ok(l.some(x => /içerik/i.test(x)));
  assert.ok(l.some(x => /zlenebilirlik/.test(x)));
});

// ---- Rehber görevleri (yeni sıra) ----

test('rehber görevleri 1-6 için tanımlı; 7-9 için yok', () => {
  for (let s = 1; s <= 6; s++) assert.ok(buildCoachTask(s, []), 'adım ' + s);
  for (const s of [7, 8, 9]) assert.equal(buildCoachTask(s, []), undefined);
  assert.match(buildCoachTask(2, []), /driverlar/);
  assert.match(buildCoachTask(2, []), /altBilesenler/);
  assert.match(buildCoachTask(3, []), /bulgular/);
  assert.match(buildCoachTask(4, []), /kokNedenler/);
  assert.match(buildCoachTask(5, []), /kriterler/);
  assert.match(buildCoachTask(6, []), /alternatifler/);
  assert.match(buildCoachTask(6, []), /test/);
  // Karar taslağı artık Adım 7'nin işi — seçenek adımında istenmez
  assert.doesNotMatch(buildCoachTask(6, []), /"karar"/);
});

test('coachItems: Adım 2 sürücü + alt bileşen + SIPOC kartları üretir', () => {
  const items = coachItems(2, { driverlar: [{ ad: 'D1', not: 'n' }], altBilesenler: [{ driver: 'D1', altBilesen: 'x', tespit: 't' }], sipoc: [{ s: 's', i: 'i', p: 'p', o: 'o', c: 'c' }] }, [], 'tr');
  assert.deepEqual(items.map(i => i.kind), ['driver', 'da', 'sipoc']);
});

test('coachItems: Adım 5 ölçülebilir kriter, Adım 6 testli ve kök nedene bağlı seçenek', () => {
  const k = coachItems(5, { kriterler: [{ ad: 'Etki', agirlik: '40', yon: 'yuksek', puan1: 'az', puan3: 'orta', puan5: 'çok' }] }, [], 'tr');
  assert.equal(k[0].kind, 'criterion');
  assert.deepEqual(k[0].payload, { name: 'Etki', weight: '40', yon: 'yuksek', d1: 'az', d3: 'orta', d5: 'çok', source: '' });
  const a = coachItems(6, { alternatifler: [{ ad: 'Kontrol listesi', yontem: 'Sistem düşüncesi', not: 'n', test: '10 yüklemede pilot', kokNedenler: [1, 3] }] }, [], 'tr');
  assert.equal(a[0].kind, 'alt');
  assert.deepEqual(a[0].payload, { name: 'Kontrol listesi', method: 'Sistem düşüncesi', note: 'n', test: '10 yüklemede pilot', rcs: [0, 2] });
});

test('sistem talimatı 8 adımlı akışı ve doğru adım rolünü anlatır', () => {
  const c = blankCase();
  const s5 = buildSystem(5, c, {}, [], 'tr');
  assert.match(s5, /8 adımlı akışta/);
  assert.match(s5, /Adım 5 üzerinde/);
  assert.match(s5, /kriter/i);
  assert.doesNotMatch(s5, /6 adımlı/);
  const help = buildHelpSystem(3, stepsFor('tr').map(x => x.title), 'tr');
  assert.match(help, /Adım 3 üzerinde/);
  assert.match(help, /Karar kriterleri \(Adım 5\)/);
});

test('removeRootCause: seçeneklerin ve aksiyonların kök neden bağları kayar', () => {
  const c = {
    rootCauses: [{ text: 'KN1' }, { text: 'KN2' }, { text: 'KN3' }],
    alternatives: [{ name: 'A1', rcs: [0, 1] }, { name: 'A2', rcs: [2] }],
    actions: [{ text: 'x', rcIdx: '1' }, { text: 'y', rcIdx: '2' }, { text: 'z', rcIdx: '' }, { text: 'w', rcIdx: 0 }]
  };
  removeRootCause(c, 1);
  assert.deepEqual(c.rootCauses.map(r => r.text), ['KN1', 'KN3']);
  assert.deepEqual(c.alternatives.map(a => a.rcs), [[0], [1]]);
  assert.deepEqual(c.actions.map(a => a.rcIdx), ['', '1', '', 0]);
});
