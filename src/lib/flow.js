// Akış tanımı: 8 adımlı problem çözme sırası ve eski kayıtların bu sıraya taşınması.
//
// Sıra (v2):
//   1 Problem tanımı            5 Karar kriterleri
//   2 İş sürücüleri             6 Çözüm seçenekleri
//   3 Alt problemler (bulgular) 7 Karar
//   4 Kök neden                 8 Uygulama, doğrulama, kalıcılaştırma
// Rapor bir adım değil, ayrı bir görünümdür; state.step içinde 9 olarak tutulur.
//
// v1 sırası (bu sürümden önce kaydedilmiş veriler):
//   1 Problem · 2 Sürücü haritası · 3 Sürücü analizi · 4 Bulgular · 5 Kök neden ·
//   6 Karşı önlemler ve karar · 7 İzleme · 8 Rapor

export const STEP_COUNT = 8;
export const REPORT_STEP = 9;
export const FLOW_VERSION = 2;

/** Çalışma adımları (rapor hariç) — döngülerde [1..8]. */
export const STEP_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

// v1 → v2. Eski Adım 6 üç adıma bölündü; kullanıcı ilkine (seçenekler) düşer.
const STEP_V1_TO_V2 = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 4, 6: 6, 7: 8, 8: 9 };
// Sohbet geçmişi adım uzmanına aittir: eski "Karar Analizi Uzmanı" (6) yeni Karar adımıdır (7).
const CHAT_V1_TO_V2 = { ...STEP_V1_TO_V2, 6: 7 };
// Rehber (öneri kartları) yalnız 1-6'da vardı; eski 6'nın kartları seçenek adımında kalır.
const COACH_V1_TO_V2 = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 4, 6: 6 };

/** Eski (v1) adım numarasını yeni sıraya çevirir; tanınmayan değer 1'e düşer. */
export function migrateStep(oldStep) {
  return STEP_V1_TO_V2[oldStep] || 1;
}

/** Bu sürümle gelen alanları eksikse varsayılanla ekler (her yüklemede güvenle çağrılır). */
export function ensureCaseFields(cc) {
  if (!cc.problem) cc.problem = {};
  if (cc.problem.importance === undefined) cc.problem.importance = '';
  (cc.alternatives || []).forEach(a => {
    if (a.test === undefined) a.test = '';
    if (!Array.isArray(a.rcs)) a.rcs = [];
  });
  cc.standard = Object.assign({ what: '', owner: '', date: '', spread: '', check: '' }, cc.standard || {});
  return cc;
}

/**
 * Vakanın adım numarasına bağlı verisini (sohbet geçmişi, rehber kartları) v2 sırasına taşır.
 * Vaka zaten v2 ise dokunmaz. İçe aktarılan yedekler ve eski tarayıcı kayıtları için.
 */
export function migrateCaseFlow(cc) {
  if (cc.flowV === FLOW_VERSION) return cc;

  if (cc.ai && typeof cc.ai === 'object') {
    const next = {};
    Object.keys(cc.ai).map(Number).sort((a, b) => a - b).forEach(old => {
      const msgs = cc.ai[old];
      const to = CHAT_V1_TO_V2[old];
      if (!to || !Array.isArray(msgs) || !msgs.length) return;
      next[to] = (next[to] || []).concat(msgs);
    });
    cc.ai = next;
  }

  if (cc.coach && typeof cc.coach === 'object') {
    const next = {};
    Object.keys(cc.coach).map(Number).sort((a, b) => a - b).forEach(old => {
      const ck = cc.coach[old];
      const to = COACH_V1_TO_V2[old];
      // Yalnız tamamlanmış öneriler taşınır; yarıda kalan/hatalı çağrı yeniden üretilir.
      if (!to || !ck || ck.status !== 'done') return;
      if (!next[to]) { next[to] = { ...ck, items: (ck.items || []).slice(), questions: (ck.questions || []).slice() }; return; }
      next[to].items = next[to].items.concat(ck.items || []);
      next[to].questions = next[to].questions.concat(ck.questions || []);
    });
    cc.coach = next;
  }

  cc.flowV = FLOW_VERSION;
  return cc;
}
