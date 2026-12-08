// Uygulama durumu (tek state ağacı), localStorage kalıcılığı ve tüm YZ akışları.
// Veri şeması prototiple aynıdır: localStorage anahtarı `pcx_workbook_v1`.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_KEY, STEPS, stepsFor, blankCase, exampleCase, exampleCase2, defaultPrinciples } from './defaults.js';
import { mkT } from './i18n.js';
import { num } from './derive.js';
import { REPORT_STEP, FLOW_VERSION, migrateStep, migrateCaseFlow, ensureCaseFields } from './flow.js';
import {
  complete, buildSystem, buildCoachTask, coachItems, parseJsonReply, migrateThinkSetting, THINK_DEFAULT,
  COACH_JSON_RULE, COACH_TEACH_TASK, COACH_FAST_SUFFIX, COACH_DEPTH_SUFFIX, ACTION_COACH_TASK,
  DECISION_COACH_TASK, AUDIT_TASK, BIAS_SCAN_TASK, PREMORTEM_TASK, RED_TEAM_TASK, REPORT_SUMMARY_TASK, REF_SUMMARY_SYSTEM,
  SPEC_COACH_TASK, CONTAINMENT_COACH_TASK, SIMILAR_CASES_TASK, FMEA_TASK, FORCE_FIELD_TASK, MATRIX_COACH_TASK, TRACKING_COACH_TASK, TRACKING_PLAN_TASK, RETRO_COACH_TASK, EN_REPLY_RULE, buildHelpSystem, extractObjects, stripThinking
} from './ai.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

/** Ayarlardaki analiz derinliğinin token bütçesi çarpanı. */
const DEPTH_MULT = { standart: 1, genis: 1.6, derin: 2.5 };
// Düşünen modellerde (M4, M3 "adaptive") düşünme tokenları da bu bütçeden
// harcanır; yanıtın kesilmemesi için bütçe ayrıca çarpılır.
const THINK_MULT = { disabled: 1, adaptive: 1.8 };

/**
 * Tek bir vakayı güncel şemaya getirir: eksik alanları varsayılanla tamamlar ve adım
 * numarasına bağlı veriyi (sohbet, rehber) 8 adımlı akışa taşır. Tarayıcı kaydı
 * yüklenirken ve JSON yedeği içe aktarılırken çağrılır; eski kayıtlar kayıpsız açılır.
 */
export function normalizeCase(cc, k) {
  const wasOld = cc.flowV !== FLOW_VERSION;
  if (!cc.name) cc.name = k === 'ornek' ? 'Örnek Çalışma' : (k === 'ornek2' ? 'Örnek Çalışma 2 — GDA Stok Uyumu' : (k === 'benim' ? 'Benim Çalışmam' : 'Çalışma'));
  if (!Array.isArray(cc.actions)) cc.actions = [];
  if (!Array.isArray(cc.tracking)) cc.tracking = [];
  if (!Array.isArray(cc.references)) cc.references = [];
  if (!cc.retro) cc.retro = { valid: '', worked: '', process: '', lessons: '' };
  if (!cc.thinking) cc.thinking = { assume: '', alt: '', cost: '' };
  if (!cc.spec) cc.spec = { nerede: { v: '', y: '' }, zaman: { v: '', y: '' }, kirilim: { v: '', y: '' }, buyukluk: { v: '', y: '' }, degisiklik: '' };
  if (!cc.containment) cc.containment = { action: '', owner: '', until: '', removed: false };
  // Karar öncesi zihin kontrolü işaretleri — eski kayıtlar kayıpsız açılır.
  if (!cc.precheck) cc.precheck = { p1: false, p2: false, p3: false };
  // Triyaj, karar zamanlaması ve hızlı çözüm modu — eski kayıtlar kayıpsız açılır.
  if (cc.mode !== 'quick') cc.mode = 'full';
  if (!cc.triage) cc.triage = { cost: '', benefit: '', urgency: '' };
  if (!cc.timing) cc.timing = { reversal: '', window: '', stopSignal: '' };
  // İkinci basamak düşünme, dış görünüm ve tetik çizgileri — eski kayıtlar kayıpsız açılır.
  if (cc.decision && cc.decision.secondOrder === undefined) cc.decision.secondOrder = '';
  if (cc.decision && cc.decision.outsideView === undefined) cc.decision.outsideView = '';
  if (cc.decision && cc.decision.redTeam === undefined) cc.decision.redTeam = '';
  if (cc.decision && cc.decision.redTeamReply === undefined) cc.decision.redTeamReply = '';
  if (!Array.isArray(cc.tripwires)) cc.tripwires = [];
  // FMEA ve kuvvet alanı — eski kayıtlar kayıpsız açılır.
  if (!Array.isArray(cc.fmea)) cc.fmea = [];
  if (!cc.forcefield) cc.forcefield = { driving: [], restraining: [] };
  // Yeni veri modeli (KPI yönü, kök neden doğrulama, izlenebilirlik) — eski kayıtlar kayıpsız taşınır.
  if (!cc.problem) cc.problem = { statement: '', geo: '', time: '', brand: '', kpiName: '', target: '', actual: '' };
  if (cc.problem.direction === undefined) cc.problem.direction = '';
  if (cc.problem.unit === undefined) cc.problem.unit = '';
  if (cc.problem.targetHigh === undefined) cc.problem.targetHigh = '';
  if (!Array.isArray(cc.whyChains)) cc.whyChains = [];
  (cc.criteria || []).forEach(cr => {
    if (cr.yon !== 'dusuk' && cr.yon !== 'yuksek') cr.yon = 'yuksek';
    ['d1', 'd3', 'd5', 'source'].forEach(k => { if (cr[k] === undefined) cr[k] = ''; });
  });
  (cc.rootCauses || []).forEach(rc => {
    if (!rc.status) rc.status = 'hipotez';
    if (!Array.isArray(rc.findings)) rc.findings = [];
    ['evidence', 'explainsSpec', 'testPlan', 'testResult', 'kpiExpected'].forEach(k => { if (rc[k] === undefined) rc[k] = ''; });
  });
  (cc.actions || []).forEach(a => {
    ['startDate', 'dueDate', 'rcIdx', 'findingIdx', 'successCriteria', 'evidence', 'delayReason', 'priority'].forEach(k => { if (a[k] === undefined) a[k] = ''; });
  });
  migrateCaseFlow(cc);
  ensureCaseFields(cc);
  // Hazır örnek vakalar: akış değişikliğiyle gelen alanlar (önem, test önerisi, kök neden bağı)
  // kullanıcı dokunmadıysa güncel örnekten doldurulur.
  if (wasOld && (k === 'ornek' || k === 'ornek2')) backfillExample(cc, k);
  return cc;
}

function backfillExample(cc, k) {
  const fresh = k === 'ornek2' ? [exampleCase2()] : [exampleCase('tr'), exampleCase('en')];
  fresh.forEach(f => {
    if (f.problem.statement !== cc.problem.statement) return;
    if (!cc.problem.importance) cc.problem.importance = f.problem.importance;
    const sameRcs = (cc.rootCauses || []).length === f.rootCauses.length;
    (cc.alternatives || []).forEach(a => {
      const src = f.alternatives.find(x => x.name === a.name);
      if (!src) return;
      if (!a.test) a.test = src.test;
      if (sameRcs && !a.rcs.length) a.rcs = src.rcs.slice();
    });
  });
}

function normalize(state) {
  const s = state;
  s.aiBusy = false;
  s.aiInput = '';
  s.showSettings = false;
  s.dashOpen = false;
  if (s.lang !== 'en') s.lang = 'tr';
  // Zihin Kontrolü paneli aç/kapa tercihi — adım değişince korunur, varsayılan kapalı.
  if (typeof s.mindOpen !== 'boolean') s.mindOpen = false;
  s.refForm = null;
  s.undoToast = null;
  s.saveError = '';
  if (typeof s.lastSaved !== 'string') s.lastSaved = '';
  if (typeof s.lastBackup !== 'string') s.lastBackup = '';
  // Serbest sohbet (Yöntem Danışmanı): geçmiş kalıcıdır, açık/meşgul durumu değildir.
  if (!Array.isArray(s.helpChat)) s.helpChat = [];
  s.helpChat.forEach(m => { delete m.live; });
  s.helpOpen = false;
  s.helpBusy = false;
  s.reportCfg = Object.assign({ company: '', sections: {}, view: 'full' }, s.reportCfg || {});
  if (!['a3', 'map'].includes(s.reportCfg.view)) s.reportCfg.view = 'full';
  s.reportCfg.sections = Object.assign({ tanim: true, driver: true, analiz: true, bulgu: true, kok: true, karar: true, izleme: true, dusunme: true, referans: true, benzer: false }, s.reportCfg.sections);
  s.aiSettings = Object.assign({
    provider: 'auto', apiKey: '', model: '', baseUrl: '',
    level: 'dengeli', auto: true, context: '',
    length: 'kisa', tone: 'resmi', critic: 'nazik',
    temperature: 0.6, topP: '', depth: 'standart', thinking: THINK_DEFAULT,
    headerName: '', headerPrefix: 'Bearer ', extraHeaders: ''
  }, s.aiSettings || {});
  // Varsayılan düşünme eforu düşük oldu; eski kayıtlar bir kez taşınır, geçersiz değer ('enabled') varsayılana düşer.
  migrateThinkSetting(s.aiSettings);
  if (s.theme !== 'light' && s.theme !== 'dark') {
    const prefersDark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    s.theme = prefersDark ? 'dark' : 'light';
  }
  if (!Array.isArray(s.principles) || !s.principles.length) s.principles = defaultPrinciples(s.lang);
  // İkinci örnek vaka (GDA stok uyumu) — mevcut kayıtlara migrasyonla eklenir.
  if (!s.cases.ornek2) s.cases.ornek2 = exampleCase2();
  // Adım sırası değişti (8 adımlı akış): kaldığı adım yeni numaraya çevrilir.
  if (s.flowV !== FLOW_VERSION) { s.step = migrateStep(s.step); s.flowV = FLOW_VERSION; }
  if (!(s.step >= 1 && s.step <= REPORT_STEP)) s.step = 1;
  Object.keys(s.cases).forEach(k => normalizeCase(s.cases[k], k));
  return s;
}

function loadState() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { /* bozuk kayıt */ }
  const base = (saved && saved.cases && saved.cases.ornek && saved.cases.benim)
    ? saved
    : { activeCase: 'ornek', step: 1, flowV: FLOW_VERSION, cases: { ornek: exampleCase(), benim: blankCase() } };
  return normalize(base);
}

function persist(state) {
  try {
    state.lastSaved = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    state.saveError = '';
  } catch (e) {
    // Kota dolduğunda sessizce veri kaybetmeyelim — kullanıcıya söylenir.
    state.saveError = (e && e.name === 'QuotaExceededError')
      ? mkT(state.lang)('Tarayıcı depolama alanı dolu — değişiklikler kaydedilemiyor. Ayarlar\'dan yedek alıp gereksiz çalışmaları silin.', 'Browser storage is full — changes cannot be saved. Download a JSON backup from Settings and delete unneeded cases.')
      : mkT(state.lang)('Değişiklikler bu tarayıcıya kaydedilemedi (', 'Changes could not be saved to this browser (') + ((e && e.message) || mkT(state.lang)('bilinmeyen hata', 'unknown error')) + ').';
  }
}

/** Öncelik rozeti — kullanıcı elle seçtiyse o geçerli, yoksa etki/efor puanlarından türetilir. */
export function prioMeta(a, lang) {
  const T = mkT(lang);
  const MANUAL = {
    yuksek: { label: T('Yüksek öncelik', 'High priority'), bg: 'var(--alert-soft)', color: 'var(--alert)', border: 'var(--alert-border)', score: 100 },
    orta: { label: T('Orta öncelik', 'Medium priority'), bg: 'var(--pri-soft)', color: 'var(--pri)', border: 'var(--pri-border-2)', score: 50 },
    dusuk: { label: T('Düşük öncelik', 'Low priority'), bg: 'var(--surface-4)', color: 'var(--ink-4)', border: 'var(--line-strong)', score: 10 }
  };
  if (a.priority && MANUAL[a.priority]) return MANUAL[a.priority];
  const e = parseInt(a.etki, 10) || 0, f = parseInt(a.efor, 10) || 0;
  if (!e || !f) return { label: T('Puanlayın', 'Score it'), bg: 'var(--surface-4)', color: 'var(--muted)', border: 'var(--line-strong)', score: -100 };
  if (e >= 4 && f <= 2) return { label: T('Hızlı kazanım', 'Quick win'), bg: 'var(--ok-soft)', color: 'var(--ok-ink)', border: 'var(--ok-border)', score: e * 2 - f + 20 };
  if (e >= 4) return { label: T('Stratejik', 'Strategic'), bg: 'var(--pri-soft)', color: 'var(--pri)', border: 'var(--pri-border-2)', score: e * 2 - f + 10 };
  if (f <= 2) return { label: T('Ara kazanım', 'Minor win'), bg: 'var(--warn-soft)', color: 'var(--warn-ink)', border: 'var(--warn-border)', score: e * 2 - f };
  return { label: T('Sorgulanmalı', 'Question it'), bg: 'var(--alert-soft)', color: 'var(--alert)', border: 'var(--alert-border)', score: e * 2 - f - 10 };
}

/** YZ önerisiyle eklenen kayıtların doğrulama rozeti. */
export function verMeta(x) {
  if (!x || x.src !== 'yz') return { hasVer: false, verLabel: '', verBg: '', verColor: '', verBorder: '' };
  return x.verified
    ? { hasVer: true, verLabel: '✓ Doğrulandı', verBg: 'var(--ok-soft)', verColor: 'var(--ok-ink)', verBorder: 'var(--ok-border)' }
    : { hasVer: true, verLabel: '⚠ YZ önerisi — doğrulanmadı · doğruladıysanız tıklayın', verBg: 'var(--warn-soft)', verColor: 'var(--warn-ink)', verBorder: 'var(--warn-border)' };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadState);
  const stateRef = useRef(state);
  stateRef.current = state;
  const mainRef = useRef(null);

  // Güncellemeler stateRef üzerinden zincirlenir: aynı tick içindeki ardışık upd()
  // çağrıları birbirinin üzerine yazmaz, setState güncelleyicisi de yan etkisiz kalır.
  const upd = useCallback(fn => {
    const n = structuredClone(stateRef.current);
    fn(n);
    stateRef.current = n;
    persist(n);
    setState(n);
  }, []);

  const effCase = useCallback(s => {
    const keys = Object.keys(s.cases);
    let k = s.activeCase;
    if (!s.cases[k]) k = keys.find(x => x !== 'ornek' && x !== 'ornek2') || keys[0];
    return k;
  }, []);

  const updC = useCallback(fn => upd(n => fn(n.cases[effCase(n)])), [upd, effCase]);

  const setC = useCallback((path, val) => {
    updC(c => {
      let o = c;
      for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
      o[path[path.length - 1]] = val;
    });
  }, [updC]);

  const inp = useCallback((...path) => e => setC(path, e.target.value), [setC]);

  // ---- Geri al (undo) -------------------------------------------------------
  // Yıkıcı işlemler (silme, üzerine yazma) öncesinde vakanın anlık görüntüsü alınır.
  // Yığın oturuma özgüdür (kalıcı değildir); Ctrl+Z ya da alttaki bildirim geri alır.

  const undoRef = useRef([]);
  const toastTimer = useRef(null);

  const removeC = useCallback((label, fn) => {
    const s = stateRef.current;
    const eff = effCase(s);
    undoRef.current.push({ eff, label, snap: structuredClone(s.cases[eff]) });
    if (undoRef.current.length > 15) undoRef.current.shift();
    upd(n => { fn(n.cases[effCase(n)]); n.undoToast = { label, id: Date.now() }; });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      upd(n => { n.undoToast = null; });
    }, 6000);
  }, [upd, effCase]);

  const undoLast = useCallback(() => {
    const entry = undoRef.current.pop();
    if (!entry) return;
    clearTimeout(toastTimer.current);
    upd(n => {
      if (n.cases[entry.eff]) n.cases[entry.eff] = entry.snap;
      n.undoToast = null;
    });
  }, [upd]);

  const canUndo = useCallback(() => undoRef.current.length > 0, []);

  const principlesOf = s => (Array.isArray(s.principles) && s.principles.length) ? s.principles : defaultPrinciples(s.lang);

  // Analiz derinliği token bütçesini ölçekler; üst sınır köprünün kabul ettiği tavandır.
  const callAi = useCallback(opts => {
    const S = stateRef.current.aiSettings || {};
    const mult = (DEPTH_MULT[S.depth] || 1) * (THINK_MULT[S.thinking] || 1);
    const max = Math.min(Math.round((opts.max_tokens || 2000) * mult), 60000);
    return complete(S, { ...opts, max_tokens: max });
  }, []);

  const systemFor = useCallback((step, c) => {
    const s = stateRef.current;
    return buildSystem(step, c, s.aiSettings, principlesOf(s), s.lang);
  }, []);

  // ---- Rehber (coach) -------------------------------------------------------

  const runCoach = useCallback(step => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    upd(n => {
      const cc = n.cases[eff];
      cc.coach = cc.coach || {};
      cc.coach[step] = { status: 'busy', intro: '', items: [], questions: [], startedAt: Date.now() };
    });
    (async () => {
      try {
        const s = stateRef.current;
        const c = s.cases[eff];
        const level = (s.aiSettings || {}).level;
        const task = level === 'ogreten'
          ? COACH_TEACH_TASK
          : buildCoachTask(step, principlesOf(s))
            + (level === 'hizli' ? COACH_FAST_SUFFIX : '')
            + (COACH_DEPTH_SUFFIX[(s.aiSettings || {}).depth] || '');
        let lastTick = 0;
        const reply = await callAi({
          max_tokens: 4600,
          system: systemFor(step, c) + COACH_JSON_RULE + task,
          messages: [{ role: 'user', content: 'Problem tanımıma ve önceki adımlardaki çalışmama göre bu adım için önerilerini JSON olarak üret.' }],
          onDelta: (text, meta) => {
            const now = Date.now();
            // Düşünme aşamasında yalnız geçen süre gösterilir; saniyede bir yenilemek yeter.
            if (now - lastTick < (text ? 400 : 1000)) return;
            lastTick = now;
            upd(n => {
              const ck = n.cases[eff].coach && n.cases[eff].coach[step];
              if (ck && ck.status === 'busy') { ck.chars = text.length; ck.thinking = !text && !!(meta && meta.thinking); }
            });
          }
        });
        const j = parseJsonReply(reply);
        const items = coachItems(step, j, principlesOf(stateRef.current), stateRef.current.lang);
        upd(n => {
          const cc = n.cases[eff];
          cc.coach = cc.coach || {};
          cc.coach[step] = { status: 'done', intro: j.giris || '', items, questions: Array.isArray(j.sorular) ? j.sorular.map(String) : [] };
        });
      } catch (e) {
        upd(n => {
          const cc = n.cases[eff];
          cc.coach = cc.coach || {};
          cc.coach[step] = { status: 'error', intro: '', items: [], questions: [], errMsg: (e && e.message) ? String(e.message).slice(0, 200) : mkT(stateRef.current.lang)('bilinmeyen hata', 'unknown error') };
        });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const stepFormEmpty = (step, c) => {
    if (step === 2) return c.drivers.length === 0 || (c.driverAnalysis.length === 0 && c.sipoc.length === 0);
    if (step === 3) return c.findings.length === 0;
    if (step === 4) return !c.whys.some(w => (w || '').trim()) && c.rootCauses.length === 0;
    if (step === 5) return c.criteria.length === 0; // yeni çalışma hazır kriterlerle başlar
    if (step === 6) return c.alternatives.length === 0;
    return false;
  };

  const ensureCoach = useCallback(force => {
    const st = stateRef.current;
    const step = st.step;
    if (step < 1 || step > 6) return;
    const c = st.cases[effCase(st)];
    if (!((c.problem.statement || '').trim())) return;
    const ck = c.coach && c.coach[step];
    if (ck && (ck.status === 'busy' || ck.status === 'done' || ck.status === 'error')) return;
    if (!force && (st.aiSettings && st.aiSettings.auto === false)) return;
    if (!force && !stepFormEmpty(step, c)) return;
    runCoach(step);
  }, [effCase, runCoach]);

  // override: kullanıcı öneriyi eklemeden önce düzenlediyse onun metni kullanılır.
  const applyCoachItem = useCallback((step, idx, override) => {
    // Üzerine yazan öneriler (ifade / karar) geri alınabilsin
    const s0 = stateRef.current;
    const eff0 = effCase(s0);
    const cur = s0.cases[eff0];
    const it0 = cur.coach && cur.coach[step] && cur.coach[step].items[idx];
    if (it0 && !it0.added) {
      const overwritesStatement = it0.kind === 'statement' && (cur.problem.statement || '').trim();
      const overwritesDecision = it0.kind === 'decision' && ((cur.decision.choice || '').trim() || (cur.decision.rationale || '').trim());
      const overwritesImportance = it0.kind === 'importance' && (cur.problem.importance || '').trim();
      if (overwritesStatement || overwritesDecision || overwritesImportance) {
        undoRef.current.push({ eff: eff0, label: overwritesStatement ? mkT(s0.lang)('önceki problem ifadesi', 'previous problem statement') : overwritesImportance ? mkT(s0.lang)('önceki önem metni', 'previous importance text') : mkT(s0.lang)('önceki karar taslağı', 'previous decision draft'), snap: structuredClone(cur) });
        if (undoRef.current.length > 15) undoRef.current.shift();
      }
    }
    updC(cc => {
      const it = cc.coach && cc.coach[step] && cc.coach[step].items[idx];
      if (!it || it.added) return;
      if (override !== undefined && override !== null) it.payload = override;
      if (it.kind === 'driver' || it.kind === 'da' || it.kind === 'finding' || it.kind === 'rootcause') { it.payload.src = 'yz'; it.payload.verified = false; }
      if (it.kind === 'statement') cc.problem.statement = it.payload;
      else if (it.kind === 'importance') cc.problem.importance = String(it.payload || '');
      else if (it.kind === 'dim') cc.problem[it.payload.key] = it.payload.value;
      else if (it.kind === 'kpi') {
        if (it.payload.kpiName) cc.problem.kpiName = it.payload.kpiName;
        if (it.payload.target) cc.problem.target = it.payload.target;
        if (it.payload.actual) cc.problem.actual = it.payload.actual;
      }
      else if (it.kind === 'driver') cc.drivers.push(it.payload);
      else if (it.kind === 'da') cc.driverAnalysis.push(it.payload);
      else if (it.kind === 'sipoc') cc.sipoc.push(it.payload);
      else if (it.kind === 'finding') cc.findings.push(it.payload);
      else if (it.kind === 'whys') it.payload.forEach((w, i) => { if (i < 5 && !(cc.whys[i] || '').trim()) cc.whys[i] = w; });
      else if (it.kind === 'fishbone') Object.keys(cc.fishbone).forEach(k => { if (!(cc.fishbone[k] || '').trim() && it.payload[k]) cc.fishbone[k] = String(it.payload[k]); });
      else if (it.kind === 'rootcause') cc.rootCauses.push(it.payload);
      else if (it.kind === 'alt') {
        const rcs = (Array.isArray(it.payload.rcs) ? it.payload.rcs : []).filter(i => i < cc.rootCauses.length);
        cc.alternatives.push({ name: '', method: '', note: '', test: '', ...it.payload, rcs });
      }
      else if (it.kind === 'criterion') {
        // Aynı adlı kriter varsa çoğaltılmaz: boş kalan puan tanımları öneriden tamamlanır.
        const p = { name: '', weight: '', yon: 'yuksek', d1: '', d3: '', d5: '', source: '', ...it.payload };
        const key = x => (x || '').trim().toLocaleLowerCase('tr');
        const same = cc.criteria.find(cr => key(cr.name) && key(cr.name) === key(p.name));
        if (same) ['d1', 'd3', 'd5'].forEach(k => { if (!(same[k] || '').trim() && p[k]) same[k] = p[k]; });
        else cc.criteria.push(p);
      }
      else if (it.kind === 'decision') {
        if (!(cc.decision.choice || '').trim()) cc.decision.choice = it.payload.choice;
        if (!(cc.decision.rationale || '').trim()) cc.decision.rationale = it.payload.rationale;
      }
      it.added = true;
    });
  }, [updC]);

  // "Daha fazla öneri": mevcut kartlar korunur, model öncekileri TEKRARLAMADAN
  // yeni adaylar üretir ve liste sonuna eklenir.
  const coachMore = useCallback(step => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    const ck0 = s0.cases[eff].coach && s0.cases[eff].coach[step];
    if (!ck0 || ck0.status !== 'done' || ck0.moreBusy) return;
    upd(n => { const ck = n.cases[eff].coach[step]; ck.moreBusy = true; delete ck.moreErr; });
    (async () => {
      try {
        const s = stateRef.current;
        const c = s.cases[eff];
        const prev = s.cases[eff].coach[step];
        const level = (s.aiSettings || {}).level;
        const task = level === 'ogreten'
          ? COACH_TEACH_TASK
          : buildCoachTask(step, principlesOf(s))
            + (level === 'hizli' ? COACH_FAST_SUFFIX : '')
            + (COACH_DEPTH_SUFFIX[(s.aiSettings || {}).depth] || '');
        // Öncekilerin listesi — başlıklar + sorular; model bunların dışına çıkmalı.
        const seen = (prev.items || []).map(it => it.title).concat(prev.questions || []).filter(Boolean);
        const noRepeat = '\n\nEK TUR — DAHA FAZLA ÖNERİ: Bu görevi daha önce çalıştırdın ve şunları önerdin:\n'
          + seen.map((t, i) => (i + 1) + '. ' + t).join('\n')
          + '\nBunları ve yakın varyasyonlarını TEKRARLAMA. Aynı şemayla, öncekilerden belirgin biçimde FARKLI yeni adaylar üret: farklı açılar, gözden kaçmış alanlar, daha az bariz olasılıklar. Yeni aday bulamıyorsan listeyi kısa tut; kalite tekrar sayısından önemli.';
        const reply = await callAi({
          max_tokens: 4600,
          system: systemFor(step, c) + COACH_JSON_RULE + task + noRepeat,
          messages: [{ role: 'user', content: 'Önceki önerilerinden FARKLI, ek adaylar üret (JSON).' }]
        });
        const j = parseJsonReply(reply);
        const fresh = coachItems(step, j, principlesOf(stateRef.current), stateRef.current.lang);
        const seenKeys = new Set((prev.items || []).map(it => (it.title || '').trim().toLowerCase()));
        const newItems = fresh.filter(it => !seenKeys.has((it.title || '').trim().toLowerCase()));
        const seenQ = new Set((prev.questions || []).map(q => q.trim().toLowerCase()));
        const newQ = (Array.isArray(j.sorular) ? j.sorular.map(String) : []).filter(q => !seenQ.has(q.trim().toLowerCase()));
        upd(n => {
          const ck = n.cases[eff].coach && n.cases[eff].coach[step];
          if (!ck || ck.status !== 'done') return;   // kullanıcı bu arada sıfırladıysa dokunma
          ck.items = ck.items.concat(newItems);
          ck.questions = (ck.questions || []).concat(newQ);
          ck.moreBusy = false;
          ck.moreEmpty = newItems.length === 0 && newQ.length === 0;
        });
      } catch (e) {
        upd(n => {
          const ck = n.cases[eff].coach && n.cases[eff].coach[step];
          if (!ck) return;
          ck.moreBusy = false;
          ck.moreErr = (e && e.message) ? String(e.message).slice(0, 200) : mkT(stateRef.current.lang)('bilinmeyen hata', 'unknown error');
        });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const coachRefresh = useCallback(step => {
    updC(cc => { if (cc.coach) delete cc.coach[step]; });
    setTimeout(() => ensureCoach(true), 60);
  }, [updC, ensureCoach]);

  // ---- Karar / aksiyon / denetim / rapor ------------------------------------

  const runDecisionCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].decisionCoach && s0.cases[eff].decisionCoach.status === 'busy') return;
    upd(n => { n.cases[eff].decisionCoach = { status: 'busy', choice: '', rationale: '', secondOrder: '' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 1800,
          system: systemFor(7, c) + DECISION_COACH_TASK,
          messages: [{ role: 'user', content: 'Alternatiflerime, kriterlerime ve matris puanlarıma göre karar önerini JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => { n.cases[eff].decisionCoach = { status: 'done', choice: String(j.oneri || ''), rationale: String(j.gerekce || ''), secondOrder: String(j.ikinciBasamak || '') }; });
      } catch (e) {
        upd(n => { n.cases[eff].decisionCoach = { status: 'error', choice: '', rationale: '', secondOrder: '', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const runActionCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].actionCoach && s0.cases[eff].actionCoach.status === 'busy') return;
    upd(n => { n.cases[eff].actionCoach = { status: 'busy', items: [] }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 2400,
          system: systemFor(8, c) + ACTION_COACH_TASK,
          messages: [{ role: 'user', content: 'Kararıma ve kök nedenlerime göre önceliklendirilmiş aksiyon planı öner.' }]
        });
        const j = parseJsonReply(reply);
        const items = (Array.isArray(j.aksiyonlar) ? j.aksiyonlar : []).map(x => ({
          aksiyon: String(x.aksiyon || ''), sorumluRol: String(x.sorumluRol || ''), sure: String(x.sure || ''),
          etki: String(x.etki || ''), efor: String(x.efor || ''), gerekce: String(x.gerekce || ''), added: false
        })).filter(x => x.aksiyon);
        upd(n => { n.cases[eff].actionCoach = { status: 'done', items }; });
      } catch (e) {
        upd(n => { n.cases[eff].actionCoach = { status: 'error', items: [], errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const runBiasScan = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].biasScan && s0.cases[eff].biasScan.status === 'busy') return;
    upd(n => { n.cases[eff].biasScan = { status: 'busy', ozet: '', items: [] }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 2200,
          system: systemFor(7, c) + BIAS_SCAN_TASK,
          messages: [{ role: 'user', content: 'Çalışmamda hangi düşünme yanılgılarının izi var? Kendi metnimden kanıtlarla göster.' }]
        });
        const j = parseJsonReply(reply);
        const items = (Array.isArray(j.yanilgilar) ? j.yanilgilar : []).map(x => ({
          yanilgi: String(x.yanilgi || ''), kanit: String(x.kanit || ''), risk: String(x.risk || ''),
          yontem: String(x.yontem || ''), soru: String(x.soru || ''), ciddiyet: String(x.ciddiyet || 'orta')
        })).filter(x => x.yanilgi);
        upd(n => { n.cases[eff].biasScan = { status: 'done', ozet: String(j.ozet || ''), items }; });
      } catch (e) {
        upd(n => { n.cases[eff].biasScan = { status: 'error', ozet: '', items: [], errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // KPI izleme desteği (Adım 8) — ölçüm varsa TREND değerlendirmesi (analiz, form
  // doldurmaz), henüz ölçüm yoksa İZLEME PLANI önerisi (dönem satırları eklenebilir).
  const runTrackingCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].trackingCoach && s0.cases[eff].trackingCoach.status === 'busy') return;
    const hasMeasure = (s0.cases[eff].tracking || []).some(x => num(x.value) !== null);
    upd(n => { n.cases[eff].trackingCoach = { status: 'busy' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 1600,
          system: systemFor(8, c) + (hasMeasure ? TRACKING_COACH_TASK : TRACKING_PLAN_TASK),
          messages: [{ role: 'user', content: hasMeasure
            ? 'KPI ölçümlerime ve aksiyon durumlarıma göre izleme değerlendirmesini JSON olarak üret.'
            : 'Henüz ölçüm girmedim; KPI tanımıma ve kök nedenlerime göre izleme planını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        if (hasMeasure) {
          const durum = ['kapaniyor', 'belirsiz', 'kapanmiyor'].includes(j.durum) ? j.durum : 'belirsiz';
          upd(n => {
            n.cases[eff].trackingCoach = {
              status: 'done', mode: 'trend', durum, yorum: String(j.yorum || ''),
              uyarilar: Array.isArray(j.uyarilar) ? j.uyarilar.map(String) : [],
              oneriler: Array.isArray(j.oneriler) ? j.oneriler.map(String) : [],
              sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : []
            };
          });
        } else {
          upd(n => {
            n.cases[eff].trackingCoach = {
              status: 'done', mode: 'plan', giris: String(j.giris || ''),
              siklik: String(j.siklik || ''),
              donemler: (Array.isArray(j.donemler) ? j.donemler.map(String) : []).filter(Boolean).slice(0, 12),
              araMetrikler: Array.isArray(j.araMetrikler) ? j.araMetrikler.map(String) : [],
              sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [], applied: false
            };
          });
        }
      } catch (e) {
        upd(n => { n.cases[eff].trackingCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Plan modundaki dönem etiketlerini boş ölçüm satırları olarak ekler (değerleri kullanıcı ölçer).
  const applyTrackingPlan = useCallback(() => {
    updC(cc => {
      const tc = cc.trackingCoach;
      if (!tc || tc.status !== 'done' || tc.mode !== 'plan') return;
      cc.tracking = cc.tracking || [];
      const existing = new Set(cc.tracking.map(x => (x.label || '').trim().toLowerCase()));
      (tc.donemler || []).forEach(lb => {
        if (!existing.has(lb.trim().toLowerCase())) cc.tracking.push({ label: lb, value: '' });
      });
      tc.applied = true;
    });
  }, [updC]);

  // Retrospektif taslağı (Adım 8) — dört alan; yalnız boş alanlara aktarılır.
  const runRetroCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].retroCoach && s0.cases[eff].retroCoach.status === 'busy') return;
    upd(n => { n.cases[eff].retroCoach = { status: 'busy' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 2400,
          system: systemFor(8, c) + RETRO_COACH_TASK,
          messages: [{ role: 'user', content: 'Çalışmamın bütününe göre retrospektif taslağını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => {
          n.cases[eff].retroCoach = {
            status: 'done', giris: String(j.giris || ''),
            draft: { valid: String(j.valid || ''), worked: String(j.worked || ''), process: String(j.process || ''), lessons: String(j.lessons || '') },
            sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [], applied: false
          };
        });
      } catch (e) {
        upd(n => { n.cases[eff].retroCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const applyRetroCoach = useCallback(() => {
    updC(cc => {
      const rc = cc.retroCoach;
      if (!rc || rc.status !== 'done') return;
      cc.retro = cc.retro || {};
      ['valid', 'worked', 'process', 'lessons'].forEach(k => {
        if (!(cc.retro[k] || '').trim() && ((rc.draft || {})[k] || '').trim()) cc.retro[k] = rc.draft[k];
      });
      rc.applied = true;
    });
  }, [updC]);

  // Karar matrisi puan önerileri (Adım 7) — önizlenir; boş hücrelere ya da (onayla) tümüne aktarılır.
  const runMatrixCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].matrixCoach && s0.cases[eff].matrixCoach.status === 'busy') return;
    upd(n => { n.cases[eff].matrixCoach = { status: 'busy' }; });
    (async () => {
      let reply = '';
      const clean = raw => {
        const c = stateRef.current.cases[eff];
        const nA = (c.alternatives || []).length, nK = (c.criteria || []).length;
        return raw.map(x => ({
          ai: parseInt(x.alternatif, 10) - 1, ci: parseInt(x.kriter, 10) - 1,
          puan: Math.max(1, Math.min(5, Math.round(parseFloat(x.puan)))),
          gerekce: String(x.gerekce || '')
        })).filter(x => Number.isInteger(x.ai) && Number.isInteger(x.ci)
          && x.ai >= 0 && x.ai < nA && x.ci >= 0 && x.ci < nK && isFinite(x.puan));
      };
      try {
        const c = stateRef.current.cases[eff];
        reply = await callAi({
          max_tokens: 2400,
          system: systemFor(7, c) + MATRIX_COACH_TASK,
          messages: [{ role: 'user', content: 'Alternatiflerim ve kriterlerime göre matris puan önerilerini JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        const cells = clean(Array.isArray(j.puanlar) ? j.puanlar : []);
        upd(n => {
          n.cases[eff].matrixCoach = {
            status: 'done', giris: String(j.giris || ''), cells,
            sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [], applied: false
          };
        });
      } catch (e) {
        const salvaged = clean(extractObjects(reply, 'puan'));
        if (salvaged.length) {
          upd(n => { n.cases[eff].matrixCoach = { status: 'done', giris: '', cells: salvaged, sorular: [], applied: false, truncated: true }; });
        } else {
          upd(n => { n.cases[eff].matrixCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // mode 'empty': yalnız boş hücreler dolar; mode 'all': önerilen tüm hücreler yazılır (arayüz onay sorar).
  const applyMatrixCoach = useCallback(mode => {
    updC(cc => {
      const mc = cc.matrixCoach;
      if (!mc || mc.status !== 'done') return;
      cc.scores = cc.scores || {};
      (mc.cells || []).forEach(x => {
        const key = x.ai + '_' + x.ci;
        if (mode === 'all' || !String(cc.scores[key] ?? '').trim()) cc.scores[key] = String(x.puan);
      });
      mc.applied = true;
    });
  }, [updC]);

  // Geçici önlem adayları (Adım 6, 8D-D3) — üretir; seçilen aday yalnız boş alanlara aktarılır.
  const runContainmentCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].containmentCoach && s0.cases[eff].containmentCoach.status === 'busy') return;
    upd(n => { n.cases[eff].containmentCoach = { status: 'busy' }; });
    (async () => {
      let reply = '';
      try {
        const c = stateRef.current.cases[eff];
        reply = await callAi({
          max_tokens: 1600,
          system: systemFor(6, c) + CONTAINMENT_COACH_TASK,
          messages: [{ role: 'user', content: 'Problemime göre geçici önlem adaylarını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        const items = (Array.isArray(j.onlemler) ? j.onlemler : []).map(x => ({
          onlem: String(x.onlem || ''), rol: String(x.sorumluRol || ''),
          kosul: String(x.kaldirmaKosulu || ''), dikkat: String(x.dikkat || ''), applied: false
        })).filter(x => x.onlem);
        upd(n => {
          n.cases[eff].containmentCoach = {
            status: 'done', giris: String(j.giris || ''), items,
            sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : []
          };
        });
      } catch (e) {
        // Kesik yanıttan bütün adayları kurtar
        const salvaged = extractObjects(reply, 'onlem').map(x => ({
          onlem: String(x.onlem || ''), rol: String(x.sorumluRol || ''),
          kosul: String(x.kaldirmaKosulu || ''), dikkat: String(x.dikkat || ''), applied: false
        })).filter(x => x.onlem);
        if (salvaged.length) {
          upd(n => { n.cases[eff].containmentCoach = { status: 'done', giris: '', items: salvaged, sorular: [], truncated: true }; });
        } else {
          upd(n => { n.cases[eff].containmentCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Seçilen adayı YALNIZ boş alanlara aktarır — kullanıcının yazdıkları ezilmez.
  const applyContainment = useCallback(idx => {
    updC(cc => {
      const sc = cc.containmentCoach;
      const it = sc && sc.items && sc.items[idx];
      if (!it) return;
      cc.containment = cc.containment || { action: '', owner: '', until: '', removed: false };
      if (!(cc.containment.action || '').trim() && it.onlem) cc.containment.action = it.onlem;
      if (!(cc.containment.owner || '').trim() && it.rol) cc.containment.owner = it.rol;
      if (!(cc.containment.until || '').trim() && it.kosul) cc.containment.until = it.kosul;
      it.applied = true;
    });
  }, [updC]);

  // VAR/YOK belirtim taslağı (Adım 1) — üretir; kullanıcı yalnız boş alanlara aktarır.
  const runSpecCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].specCoach && s0.cases[eff].specCoach.status === 'busy') return;
    upd(n => { n.cases[eff].specCoach = { status: 'busy' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 1600,
          system: systemFor(1, c) + SPEC_COACH_TASK,
          messages: [{ role: 'user', content: 'Problem tanımıma göre VAR/YOK belirtim taslağını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        const B = j.belirtim || {};
        const row = k => ({ v: String((B[k] || {}).v || ''), y: String((B[k] || {}).y || '') });
        upd(n => {
          n.cases[eff].specCoach = {
            status: 'done', giris: String(j.giris || ''),
            belirtim: { nerede: row('nerede'), zaman: row('zaman'), kirilim: row('kirilim'), buyukluk: row('buyukluk') },
            degisiklik: String(j.degisiklik || ''),
            sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [],
            applied: false
          };
        });
      } catch (e) {
        upd(n => { n.cases[eff].specCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Taslağı YALNIZ boş alanlara aktarır — kullanıcının yazdığı hiçbir hücre ezilmez.
  const applySpecCoach = useCallback(() => {
    updC(cc => {
      const sc = cc.specCoach;
      if (!sc || sc.status !== 'done') return;
      ['nerede', 'zaman', 'kirilim', 'buyukluk'].forEach(k => {
        cc.spec[k] = cc.spec[k] || { v: '', y: '' };
        const src = (sc.belirtim || {})[k] || {};
        if (!(cc.spec[k].v || '').trim() && (src.v || '').trim()) cc.spec[k].v = src.v;
        if (!(cc.spec[k].y || '').trim() && (src.y || '').trim()) cc.spec[k].y = src.y;
      });
      if (!(cc.spec.degisiklik || '').trim() && (sc.degisiklik || '').trim()) cc.spec.degisiklik = sc.degisiklik;
      sc.applied = true;
    });
  }, [updC]);

  const runPremortem = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].premortem && s0.cases[eff].premortem.status === 'busy') return;
    upd(n => { n.cases[eff].premortem = { status: 'busy', giris: '', items: [] }; });
    (async () => {
      const mapItems = arr => (Array.isArray(arr) ? arr : []).map(x => ({
        baslik: String(x.baslik || ''), hikaye: String(x.hikaye || ''),
        sinyal: String(x.erkenSinyal || ''), onlem: String(x.onleyiciTedbir || ''), added: false
      })).filter(x => x.baslik || x.hikaye);
      let reply = '';
      try {
        const c = stateRef.current.cases[eff];
        // 4-5 uzun senaryo + düşünme payı: 2600'lük eski bütçe M3'te kesilmeye yol açıyordu.
        reply = await callAi({
          max_tokens: 3600,
          system: systemFor(7, c) + PREMORTEM_TASK,
          messages: [{ role: 'user', content: 'Kararım uygulandı ve 6 ay sonra başarısız oldu. Pre-mortem senaryolarını üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => { n.cases[eff].premortem = { status: 'done', giris: String(j.giris || ''), items: mapItems(j.senaryolar) }; });
      } catch (e) {
        // Dış JSON kesildiyse bütün hâldeki senaryoları kurtar — hepsini kaybetme.
        const salvaged = mapItems(extractObjects(reply, 'baslik'));
        if (salvaged.length) {
          upd(n => { n.cases[eff].premortem = { status: 'done', giris: '', items: salvaged, truncated: true }; });
        } else {
          upd(n => { n.cases[eff].premortem = { status: 'error', giris: '', items: [], errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Şeytanın avukatı (Adım 7): kararı en güçlü itirazlarla sınar; itirazlar karara bağlanıp yanıtlanır.
  const runRedTeam = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].redTeam && s0.cases[eff].redTeam.status === 'busy') return;
    upd(n => { n.cases[eff].redTeam = { status: 'busy', items: [], enKritik: 0 }; });
    (async () => {
      const mapItems = arr => (Array.isArray(arr) ? arr : []).map(x => ({
        baslik: String(x.baslik || ''), dayanak: String(x.dayanak || ''), kanit: String(x.gerekenKanit || '')
      })).filter(x => x.baslik || x.dayanak);
      let reply = '';
      try {
        const c = stateRef.current.cases[eff];
        reply = await callAi({
          max_tokens: 2600,
          system: systemFor(7, c) + RED_TEAM_TASK,
          messages: [{ role: 'user', content: 'Kararımı olabildiğince güçlü biçimde çürüt; itirazlarını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => { n.cases[eff].redTeam = { status: 'done', items: mapItems(j.itirazlar), enKritik: parseInt(j.enKritik, 10) || 0, applied: false }; });
      } catch (e) {
        const salvaged = mapItems(extractObjects(reply, 'baslik'));
        if (salvaged.length) {
          upd(n => { n.cases[eff].redTeam = { status: 'done', items: salvaged, enKritik: 0, truncated: true, applied: false }; });
        } else {
          upd(n => { n.cases[eff].redTeam = { status: 'error', items: [], enKritik: 0, errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const applyRedTeam = useCallback(() => {
    upd(n => {
      const cc = n.cases[effCase(n)];
      const rt = cc.redTeam;
      if (!rt || rt.status !== 'done' || !rt.items.length) return;
      cc.decision.redTeam = rt.items.map((it, i) =>
        (i === rt.enKritik ? '⚑ ' : '') + it.baslik + ': ' + it.dayanak + (it.kanit ? (n.lang === 'en' ? ' Evidence needed: ' : ' Gereken kanıt: ') + it.kanit : '')
      ).join('\n\n');
      rt.applied = true;
    });
  }, [upd, effCase]);

  // Benzer vaka sentezi (Adım 6) — kaynak gösterilmez; her kart 'YZ sentezi' etiketiyle gelir.
  const runSimilarCases = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].similarCases && s0.cases[eff].similarCases.status === 'busy') return;
    upd(n => { n.cases[eff].similarCases = { status: 'busy', giris: '', items: [] }; });
    (async () => {
      const mapItems = arr => (Array.isArray(arr) ? arr : []).map(x => ({
        baslik: String(x.baslik || ''), baglam: String(x.baglam || ''), cozum: String(x.cozum || ''),
        durum: ['basarili', 'basarisiz', 'karisik'].includes(x.sonucDurum) ? x.sonucDurum : 'karisik',
        sonuc: String(x.sonuc || ''), ders: String(x.ders || ''), bag: String(x.bag || ''),
        dogrulama: Array.isArray(x.dogrulama) ? x.dogrulama.map(String) : []
      })).filter(x => x.baslik || x.baglam);
      let reply = '';
      try {
        const c = stateRef.current.cases[eff];
        reply = await callAi({
          max_tokens: 3600,
          system: systemFor(6, c) + SIMILAR_CASES_TASK,
          messages: [{ role: 'user', content: 'Problemime benzer problemi yaşamış kuruluşların yaygın bilinen deneyimlerinden analog vakaları JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => { n.cases[eff].similarCases = { status: 'done', giris: String(j.giris || ''), items: mapItems(j.vakalar) }; });
      } catch (e) {
        // Kesik yanıttan bütün hâldeki vakaları kurtar
        const salvaged = mapItems(extractObjects(reply, 'baslik'));
        if (salvaged.length) {
          upd(n => { n.cases[eff].similarCases = { status: 'done', giris: '', items: salvaged, truncated: true }; });
        } else {
          upd(n => { n.cases[eff].similarCases = { status: 'error', giris: '', items: [], errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // FMEA taslağı (Adım 8) — önizlenir; satırlar tabloya eklenir (mevcutlar korunur).
  const runFmeaCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].fmeaCoach && s0.cases[eff].fmeaCoach.status === 'busy') return;
    upd(n => { n.cases[eff].fmeaCoach = { status: 'busy' }; });
    (async () => {
      const clamp10 = v => Math.max(1, Math.min(10, Math.round(parseFloat(v)))) || '';
      const mapRows = arr => (Array.isArray(arr) ? arr : []).map(x => ({
        mode: String(x.hataTuru || ''), effect: String(x.etki || ''), cause: String(x.neden || ''),
        s: String(clamp10(x.siddet) || ''), o: String(clamp10(x.olasilik) || ''), d: String(clamp10(x.tespit) || ''),
        onlem: String(x.onlem || '')
      })).filter(x => x.mode);
      let reply = '';
      try {
        const c = stateRef.current.cases[eff];
        reply = await callAi({
          max_tokens: 2400,
          system: systemFor(8, c) + FMEA_TASK,
          messages: [{ role: 'user', content: 'Kararım ve aksiyon planım için FMEA taslağını JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => { n.cases[eff].fmeaCoach = { status: 'done', giris: String(j.giris || ''), rows: mapRows(j.satirlar), sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [], applied: false }; });
      } catch (e) {
        const salvaged = mapRows(extractObjects(reply, 'hataTuru'));
        if (salvaged.length) {
          upd(n => { n.cases[eff].fmeaCoach = { status: 'done', giris: '', rows: salvaged, sorular: [], applied: false, truncated: true }; });
        } else {
          upd(n => { n.cases[eff].fmeaCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
        }
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Taslak satırları tabloya ekler; aynı hata türü (küçük harf) varsa atlanır.
  const applyFmeaCoach = useCallback(() => {
    updC(cc => {
      const fc = cc.fmeaCoach;
      if (!fc || fc.status !== 'done') return;
      cc.fmea = cc.fmea || [];
      const seen = new Set(cc.fmea.map(r => (r.mode || '').trim().toLowerCase()));
      (fc.rows || []).forEach(r => { if (!seen.has((r.mode || '').trim().toLowerCase())) cc.fmea.push({ ...r }); });
      fc.applied = true;
    });
  }, [updC]);

  // Kuvvet alanı taslağı (Adım 8) — önizlenir; kuvvetler listelere eklenir.
  const runForceCoach = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].forceCoach && s0.cases[eff].forceCoach.status === 'busy') return;
    upd(n => { n.cases[eff].forceCoach = { status: 'busy' }; });
    (async () => {
      const clamp5 = v => Math.max(1, Math.min(5, Math.round(parseFloat(v)))) || 3;
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 1600,
          system: systemFor(8, c) + FORCE_FIELD_TASK,
          messages: [{ role: 'user', content: 'Kararım için kuvvet alanı analizini JSON olarak üret.' }]
        });
        const j = parseJsonReply(reply);
        upd(n => {
          n.cases[eff].forceCoach = {
            status: 'done', giris: String(j.giris || ''),
            itici: (Array.isArray(j.itici) ? j.itici : []).map(x => ({ text: String(x.kuvvet || ''), strength: String(clamp5(x.guc)) })).filter(x => x.text),
            kisitlayici: (Array.isArray(j.kisitlayici) ? j.kisitlayici : []).map(x => ({ text: String(x.kuvvet || ''), strength: String(clamp5(x.guc)), azaltma: String(x.azaltma || '') })).filter(x => x.text),
            sorular: Array.isArray(j.sorular) ? j.sorular.map(String) : [], applied: false
          };
        });
      } catch (e) {
        upd(n => { n.cases[eff].forceCoach = { status: 'error', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const applyForceCoach = useCallback(() => {
    updC(cc => {
      const fc = cc.forceCoach;
      if (!fc || fc.status !== 'done') return;
      cc.forcefield = cc.forcefield || { driving: [], restraining: [] };
      const seenD = new Set(cc.forcefield.driving.map(x => (x.text || '').trim().toLowerCase()));
      const seenR = new Set(cc.forcefield.restraining.map(x => (x.text || '').trim().toLowerCase()));
      (fc.itici || []).forEach(x => { if (!seenD.has(x.text.trim().toLowerCase())) cc.forcefield.driving.push({ text: x.text, strength: x.strength }); });
      (fc.kisitlayici || []).forEach(x => { if (!seenR.has(x.text.trim().toLowerCase())) cc.forcefield.restraining.push({ text: x.text, strength: x.strength, azaltma: x.azaltma || '' }); });
      fc.applied = true;
    });
  }, [updC]);

  const runAudit = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    if (s0.cases[eff].audit && s0.cases[eff].audit.status === 'busy') return;
    upd(n => { n.cases[eff].audit = { status: 'busy', text: '' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 2200,
          system: systemFor(REPORT_STEP, c) + AUDIT_TASK,
          messages: [{ role: 'user', content: 'Çalışmamın uçtan uca tutarlılık denetimini yap.' }]
        });
        upd(n => { n.cases[eff].audit = { status: 'done', text: stripThinking(String(reply || '')).trim() }; });
      } catch (e) {
        upd(n => { n.cases[eff].audit = { status: 'error', text: '', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  const runReportSummary = useCallback(() => {
    const s0 = stateRef.current;
    const eff = effCase(s0);
    const prev = s0.cases[eff].report;
    if (prev && prev.status === 'busy') return;
    upd(n => { n.cases[eff].report = { status: 'busy', text: (prev && prev.text) || '' }; });
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const reply = await callAi({
          max_tokens: 1200,
          system: systemFor(8, c) + REPORT_SUMMARY_TASK,
          messages: [{ role: 'user', content: 'Çalışmamın yönetici özetini yaz.' }]
        });
        upd(n => { n.cases[eff].report = { status: 'done', text: stripThinking(String(reply || '')).trim() }; });
      } catch (e) {
        upd(n => { n.cases[eff].report = { status: 'error', text: '', errMsg: String((e && e.message) || e) }; });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // ---- Sohbet asistanı ------------------------------------------------------

  const askAi = useCallback(prompt => {
    const text = (prompt || '').trim();
    const s0 = stateRef.current;
    if (!text || s0.aiBusy) return;
    const step = s0.step;
    const eff = effCase(s0);
    upd(n => {
      const cc = n.cases[eff];
      cc.ai = cc.ai || {};
      cc.ai[step] = cc.ai[step] || [];
      cc.ai[step].push({ role: 'user', content: text });
      n.aiBusy = true;
      n.aiInput = '';
    });
    setTimeout(() => { const el = mainRef.current; if (el) el.scrollTop = el.scrollHeight; }, 80);
    (async () => {
      try {
        const c = stateRef.current.cases[eff];
        const messages = ((c.ai && c.ai[step]) || []).map(m => ({ role: m.role, content: m.content }));
        // Akış için yer tutucu mesaj: delta'lar geldikçe son mesajın içine yazılır.
        let placed = false;
        let lastTick = 0;
        const writeLive = (content, done) => {
          upd(n => {
            const cc = n.cases[eff];
            cc.ai = cc.ai || {}; cc.ai[step] = cc.ai[step] || [];
            const arr = cc.ai[step];
            if (!placed) { arr.push({ role: 'assistant', content, live: !done }); placed = true; }
            else {
              const last = arr[arr.length - 1];
              last.content = content;
              if (done) delete last.live; else last.live = true;
            }
            if (done) { n.aiBusy = false; if (cut) arr[arr.length - 1].cut = true; }
          });
        };
        let cut = false;   // yanıt uzunluk sınırında kesildi — arayüz "Devam et" sunar
        const reply = await callAi({
          max_tokens: 2500, system: systemFor(step, c), messages,
          onFinish: m => { cut = !!(m && m.truncated); },
          onDelta: raw => {
            const text = stripThinking(raw);
            const now = Date.now();
            if (now - lastTick < 250 || !text.trim()) return;
            lastTick = now;
            writeLive(text, false);
          }
        });
        writeLive(stripThinking(String(reply)).trim() || mkT(stateRef.current.lang)('(Model yanıt yerine yalnız akıl yürütme üretti — lütfen yeniden deneyin.)', '(The model produced only reasoning instead of an answer — please try again.)'), true);
      } catch (e) {
        upd(n => {
          const cc = n.cases[eff];
          cc.ai = cc.ai || {}; cc.ai[step] = cc.ai[step] || [];
          cc.ai[step].push({ role: 'assistant', content: mkT(n.lang)('Üzgünüm, bir hata oluştu: ', 'Sorry, an error occurred: ') + ((e && e.message) || e) + mkT(n.lang)('\nLütfen tekrar deneyin.', '\nPlease try again.') });
          n.aiBusy = false;
        });
      }
    })();
  }, [upd, effCase, callAi, systemFor]);

  // Serbest sohbet (Yöntem Danışmanı) — vaka verisinden bağımsız, uygulama geneli.
  const askHelp = useCallback(prompt => {
    const text = (prompt || '').trim();
    const s0 = stateRef.current;
    if (!text || s0.helpBusy) return;
    upd(n => {
      n.helpChat.push({ role: 'user', content: text });
      // Geçmiş sınırsız büyümesin: son 40 mesaj kalsın (localStorage bütçesi).
      if (n.helpChat.length > 40) n.helpChat.splice(0, n.helpChat.length - 40);
      n.helpBusy = true;
    });
    (async () => {
      try {
        const s = stateRef.current;
        const messages = s.helpChat.map(m => ({ role: m.role, content: m.content }));
        let placed = false;
        let lastTick = 0;
        const writeLive = (content, done) => {
          upd(n => {
            if (!placed) { n.helpChat.push({ role: 'assistant', content, live: !done }); placed = true; }
            else {
              const last = n.helpChat[n.helpChat.length - 1];
              last.content = content;
              if (done) delete last.live; else last.live = true;
            }
            if (done) { n.helpBusy = false; if (cut) n.helpChat[n.helpChat.length - 1].cut = true; }
          });
        };
        let cut = false;   // yanıt uzunluk sınırında kesildi — arayüz "Devam et" sunar
        // Ayrıntılı Türkçe açıklamalar 1.800 token'a sığmıyordu; yanıt cümle ortasında kesiliyordu.
        const reply = await callAi({
          max_tokens: 4000,
          onFinish: m => { cut = !!(m && m.truncated); },
          system: buildHelpSystem(s.step, stepsFor(s.lang).map(x => x.title), s.lang),
          messages,
          onDelta: raw => {
            const txt = stripThinking(raw);
            const now = Date.now();
            if (now - lastTick < 250 || !txt.trim()) return;
            lastTick = now;
            writeLive(txt, false);
          }
        });
        writeLive(stripThinking(String(reply)).trim() || mkT(stateRef.current.lang)('(Model yanıt yerine yalnız akıl yürütme üretti — lütfen yeniden deneyin.)', '(The model produced only reasoning instead of an answer — please try again.)'), true);
      } catch (e) {
        upd(n => {
          n.helpChat.push({ role: 'assistant', content: mkT(n.lang)('Cevap alınamadı: ', 'No answer received: ') + ((e && e.message) || e) });
          n.helpBusy = false;
        });
      }
    })();
  }, [upd, callAi]);

  const fieldHelp = useCallback((label, value) => {
    const en = stateRef.current.lang === 'en';
    const v = value && String(value).trim() ? '"' + value + '"' : (en ? '(still empty)' : '(henüz boş)');
    askAi(en
      ? 'I need help with the "' + label + '" field. My current content: ' + v + '. To fill this field per the methodology: (1) what should I write and watch out for, (2) what is missing or wrong in my current content, (3) suggest an example draft.'
      : '"' + label + '" alanı için yardım istiyorum. Mevcut içeriğim: ' + v + '. Bu alanı metodolojiye uygun doldurmam için: (1) ne yazmalıyım, nelere dikkat etmeliyim, (2) mevcut içerikte eksik ya da hatalı ne var, (3) örnek bir taslak öner.');
  }, [askAi]);

  // ---- Referanslar ----------------------------------------------------------

  const setRefField = useCallback((eff, id, k, v) => {
    upd(n => { const r = ((n.cases[eff] || {}).references || []).find(x => x.id === id); if (r) r[k] = v; });
  }, [upd]);

  const maybeSummarizeRef = useCallback((eff, id) => {
    const r = ((stateRef.current.cases[eff] || {}).references || []).find(x => x.id === id);
    if (!r || !(r.text || '').trim() || r.text.length <= 4000 || r.summary) return;
    setRefField(eff, id, 'summarizing', true);
    (async () => {
      try {
        const s = await callAi({
          max_tokens: 900,
          system: REF_SUMMARY_SYSTEM + (stateRef.current.lang === 'en' ? ' Write the summary in ENGLISH regardless of the source language.' : ''),
          messages: [{ role: 'user', content: r.text.slice(0, 30000) }]
        });
        setRefField(eff, id, 'summary', stripThinking(String(s)).trim());
      } catch (e) { /* özet başarısız — ham metin kullanılır */ }
      setRefField(eff, id, 'summarizing', false);
    })();
  }, [callAi, setRefField]);

  // Düzenleme sonrası özet yenileme: metin değişip özet silindiyse yeniden üretir.
  const refreshRefSummary = useCallback(id => {
    maybeSummarizeRef(effCase(stateRef.current), id);
  }, [maybeSummarizeRef, effCase]);

  const addReference = useCallback(ref => {
    const eff = effCase(stateRef.current);
    const r = { ...ref, id: 'r' + Date.now(), addedAt: new Date().toISOString() };
    upd(n => { const cc = n.cases[eff]; cc.references = cc.references || []; cc.references.push(r); });
    if (r.type === 'link' && r.url) {
      (async () => {
        try {
          const res = await fetch('/.netlify/functions/fetch-ref', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url: r.url })
          });
          const j = await res.json();
          if (res.ok && j.text) setRefField(eff, r.id, 'text', j.text);
          else throw new Error((j && j.error) || 'içerik yok');
        } catch (e) {
          setRefField(eff, r.id, 'fetchFailed', true);
        }
        maybeSummarizeRef(eff, r.id);
      })();
    } else maybeSummarizeRef(eff, r.id);
  }, [upd, effCase, setRefField, maybeSummarizeRef]);

  // ---- Gezinme --------------------------------------------------------------

  const goStep = useCallback(n => {
    upd(s => { s.step = n; });
    if (mainRef.current) mainRef.current.scrollTop = 0;
    setTimeout(() => ensureCoach(), 60);
  }, [upd, ensureCoach]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
  }, [state.theme]);

  useEffect(() => {
    document.documentElement.lang = state.lang === 'en' ? 'en' : 'tr';
    document.title = state.lang === 'en'
      ? 'ProblemLab · Guided problem solving and decision making'
      : 'ProblemLab · Rehberli problem çözme ve karar verme';
  }, [state.lang]);

  const toggleTheme = useCallback(() => {
    upd(n => { n.theme = n.theme === 'dark' ? 'light' : 'dark'; });
  }, [upd]);

  // Dil değişince kullanıcı verisine dokunulmaz; yalnız hiç değiştirilmemiş
  // tohum içerikler (örnek vaka, boş vaka kriterleri, varsayılan prensipler)
  // yeni dilde yeniden tohumlanır. Karşılaştırma normalize edilmiş kopyalarla
  // yapılır ki yükleme sırasında eklenen varsayılan alanlar fark yaratmasın.
  const setLang = useCallback(l => {
    upd(n => {
      const to = l === 'en' ? 'en' : 'tr';
      const from = n.lang === 'en' ? 'en' : 'tr';
      if (to === from) return;
      // Anahtar sırasından bağımsız karşılaştırma: eski kayıtlara sonradan eklenen alanlar sona yazılır.
      const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x));
      const same = (a, b) => canon(a) === canon(b);
      const seed = build => normalize({ activeCase: 'x', step: 1, cases: { x: build() } }).cases.x;
      if (n.cases.ornek && same(n.cases.ornek, seed(() => exampleCase(from)))) {
        n.cases.ornek = seed(() => exampleCase(to));
      }
      const blankFrom = seed(() => blankCase(undefined, from));
      Object.keys(n.cases).forEach(k => {
        if (k === 'ornek') return;
        const cc = n.cases[k];
        const cmp = structuredClone(cc);
        cmp.name = blankFrom.name;
        if (same(cmp, blankFrom)) {
          const fresh = seed(() => blankCase(undefined, to));
          fresh.name = (cc.name === 'Benim Çalışmam' && to === 'en') ? 'My Case'
            : (cc.name === 'My Case' && to === 'tr') ? 'Benim Çalışmam' : cc.name;
          n.cases[k] = fresh;
        }
      });
      if (same(n.principles, defaultPrinciples(from))) n.principles = defaultPrinciples(to);
      n.lang = to;
    });
  }, [upd]);

  useEffect(() => {
    const t = setTimeout(() => ensureCoach(), 60);
    return () => clearTimeout(t);
    // yalnızca ilk yüklemede
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const eff = effCase(state);
  const lang = state.lang === 'en' ? 'en' : 'tr';
  const t = useMemo(() => mkT(lang), [lang]);
  const value = useMemo(() => ({
    state, eff, c: state.cases[eff], step: state.step,
    lang, t, setLang,
    principles: principlesOf(state),
    mainRef,
    upd, updC, setC, inp, goStep, toggleTheme, removeC, undoLast, canUndo,
    ensureCoach, runCoach, applyCoachItem, coachRefresh, coachMore,
    runDecisionCoach, runActionCoach, runAudit, runBiasScan, runPremortem, runRedTeam, applyRedTeam, runSimilarCases, runFmeaCoach, applyFmeaCoach, runForceCoach, applyForceCoach, runReportSummary, runSpecCoach, applySpecCoach, runContainmentCoach, applyContainment, runMatrixCoach, applyMatrixCoach, runTrackingCoach, applyTrackingPlan, runRetroCoach, applyRetroCoach,
    askAi, askHelp, fieldHelp, addReference, refreshRefSummary
  }), [state, eff, lang, t, setLang, upd, updC, setC, inp, goStep, toggleTheme, removeC, undoLast, canUndo, ensureCoach, runCoach, applyCoachItem, coachRefresh, coachMore, runDecisionCoach, runActionCoach, runAudit, runBiasScan, runPremortem, runRedTeam, applyRedTeam, runSimilarCases, runFmeaCoach, applyFmeaCoach, runForceCoach, applyForceCoach, runReportSummary, runSpecCoach, applySpecCoach, runContainmentCoach, applyContainment, runMatrixCoach, applyMatrixCoach, runTrackingCoach, applyTrackingPlan, runRetroCoach, applyRetroCoach, askAi, askHelp, fieldHelp, addReference, refreshRefSummary]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
