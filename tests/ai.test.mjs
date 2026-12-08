// Düşünen model (reasoning) yanıtlarının güvenli işlenmesi.
// Düşünce bloğu yanıt metnine sızarsa rehber kartları ve rapor üretimi bozulur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripThinking, parseJsonReply, extractObjects, repairJson, THINK_MODES, minimaxThinkParams, complete, friendlyProviderError, migrateThinkSetting, THINK_DEFAULT, MINIMAX_MODELS, MINIMAX_DEFAULT_MODEL, modelChoice } from '../src/lib/ai.js';

test('stripThinking: kapalı <think> bloğu temizlenir', () => {
  const s = '<think>Önce bulguları sayayım... 3 tane var.</think>{"giris":"x"}';
  assert.equal(stripThinking(s), '{"giris":"x"}');
});

test('stripThinking: çok satırlı ve öznitelikli blok temizlenir', () => {
  const s = '<think type="reasoning">\nsatır 1\nsatır 2\n</think>\n\nSonuç metni';
  assert.equal(stripThinking(s), 'Sonuç metni');
});

test('stripThinking: kesilen (kapanmamış) blok da atılır', () => {
  const s = 'Giriş cümlesi.\n<think>yarıda kesilmiş düşünce';
  assert.equal(stripThinking(s), 'Giriş cümlesi.');
});

test('stripThinking: <thinking> etiketi de desteklenir', () => {
  assert.equal(stripThinking('<thinking>abc</thinking>xyz'), 'xyz');
});

test('stripThinking: düşünce yoksa metin değişmez', () => {
  assert.equal(stripThinking('  düz metin  '), 'düz metin');
  assert.equal(stripThinking(''), '');
  assert.equal(stripThinking(null), '');
  assert.equal(stripThinking(undefined), '');
});

test('stripThinking: birden çok blok temizlenir', () => {
  assert.equal(stripThinking('<think>a</think>X<think>b</think>Y'), 'XY');
});

test('parseJsonReply: düşünce bloğu JSON ayrıştırmayı bozmaz', () => {
  const reply = '<think>Kullanıcının 3 bulgusu var, ikisi kanıtsız.</think>\n'
    + '```json\n{"giris":"Öneriler hazır","bulgular":[{"bulgu":"B1","kanitKaynagi":"rapor"}]}\n```';
  const j = parseJsonReply(reply);
  assert.equal(j.giris, 'Öneriler hazır');
  assert.equal(j.bulgular.length, 1);
});

test('parseJsonReply: düşünce içinde süslü parantez olsa da doğru nesne alınır', () => {
  const reply = '<think>Şema {"x":1} gibi olmalı sanırım</think>{"giris":"gerçek yanıt","sorular":[]}';
  const j = parseJsonReply(reply);
  assert.equal(j.giris, 'gerçek yanıt');
});

test('parseJsonReply: JSON sonrası artık metin varsa ilk dengeli nesne alınır', () => {
  const reply = '{"giris":"a","sorular":["s1"]}\n\nUmarım yardımcı olur!';
  const j = parseJsonReply(reply);
  assert.equal(j.giris, 'a');
});

test('THINK_MODES: yalnızca sağlayıcının kabul ettiği değerler (adaptive|disabled)', () => {
  assert.deepEqual(THINK_MODES, ['disabled', 'adaptive']);
  // 'enabled' sağlayıcıda 2013 hatası verir — listede asla yer almamalı.
  assert.ok(!THINK_MODES.includes('enabled'));
});

// ---- Kesilen yanıttan senaryo kurtarma (pre-mortem dayanıklılığı) ----

test('extractObjects: kesilmiş dış JSON içinden bütün senaryolar kurtarılır', () => {
  // Dış nesne kapanmadan yanıt kesildi; ilk iki senaryo bütün, üçüncüsü yarım.
  const reply = '{"giris":"6 ay sonrası...","senaryolar":['
    + '{"baslik":"Checklist unutuldu","hikaye":"Kimse kullanmadı.","erkenSinyal":"Uyum %60 altı","onleyiciTedbir":"Haftalık ölçüm"},'
    + '{"baslik":"Toplantı söndü","hikaye":"İptal edile edile kalktı.","erkenSinyal":"2 iptal üst üste","onleyiciTedbir":"Takvime sabitle"},'
    + '{"baslik":"Yarım kalan sen';
  const objs = extractObjects(reply, 'baslik');
  assert.equal(objs.length, 2);
  assert.equal(objs[0].baslik, 'Checklist unutuldu');
  assert.equal(objs[1].onleyiciTedbir, 'Takvime sabitle');
});

test('extractObjects: düşünce bloğu içindeki sahte nesneler anahtar filtresine takılır', () => {
  const reply = '<think>şema {"x":1} olsun</think>{"senaryolar":[{"baslik":"A","hikaye":"h"}]}';
  const objs = extractObjects(reply, 'baslik');
  assert.equal(objs.length, 1);
  assert.equal(objs[0].baslik, 'A');
});

test('extractObjects: hiç bütün nesne yoksa boş dizi (çökmez)', () => {
  assert.deepEqual(extractObjects('{"baslik":"yarim', 'baslik'), []);
  assert.deepEqual(extractObjects('', 'baslik'), []);
  assert.deepEqual(extractObjects('düz metin', 'baslik'), []);
});

// ---- Bozuk JSON onarımı (repairJson) — sahadaki gerçek hata sınıfları ----

test('repairJson: değer içindeki kaçışsız çift tırnak kaçırılır', () => {
  // Kullanıcının aldığı hata sınıfı: "Expected ',' or '}' after property value"
  const bad = '{"v":"yeni "checklist" süreci devrede","y":"tamam"}';
  const j = JSON.parse(repairJson(bad));
  assert.equal(j.v, 'yeni "checklist" süreci devrede');
  assert.equal(j.y, 'tamam');
});

test('repairJson: dizge içindeki çıplak satır sonu \\n olur', () => {
  const bad = '{"v":"ilk satır\nikinci satır"}';
  const j = JSON.parse(repairJson(bad));
  assert.equal(j.v, 'ilk satır\nikinci satır');
});

test('repairJson: sondaki virgül ve unutulmuş virgül onarılır', () => {
  assert.deepEqual(JSON.parse(repairJson('{"a":"x","b":"y",}')), { a: 'x', b: 'y' });
  assert.deepEqual(JSON.parse(repairJson('{"a":"x" "b":"y"}')), { a: 'x', b: 'y' });
});

test('repairJson: geçerli JSON değişmeden ayrışır (kaçışlı tırnak ve Türkçe korunur)', () => {
  const good = '{"v":"üretici \\"onay\\" bekliyor","n":42,"arr":[1,2],"tr":"ğüşiöç"}';
  const j = JSON.parse(repairJson(good));
  assert.equal(j.v, 'üretici "onay" bekliyor');
  assert.equal(j.n, 42);
  assert.deepEqual(j.arr, [1, 2]);
  assert.equal(j.tr, 'ğüşiöç');
});

test('parseJsonReply: kaçışsız tırnaklı VAR/YOK yanıtı onarımla ayrışır', () => {
  // Sahadaki hatanın küçük kopyası: iç içe nesne + değer içinde tırnak
  const reply = '{"giris":"Taslak hazır","belirtim":{"nerede":{"v":"Bangladeş "yeni üretici" yüklemeleri","y":"Çin yüklemeleri"},"zaman":{"v":"Q1 sonrası","y":"Q4 öncesi"}},"degisiklik":"İki "yeni" üretici eklendi","sorular":["Soru?"]}';
  const j = parseJsonReply(reply);
  assert.equal(j.belirtim.nerede.v, 'Bangladeş "yeni üretici" yüklemeleri');
  assert.equal(j.degisiklik, 'İki "yeni" üretici eklendi');
  assert.equal(j.sorular.length, 1);
});

test('parseJsonReply: düşünce bloğu + bozuk JSON birlikte de ayrışır', () => {
  const reply = '<think>tırnak koyayım mı?</think>{"giris":"a","v":"içinde "tırnak" var"}';
  const j = parseJsonReply(reply);
  assert.equal(j.v, 'içinde "tırnak" var');
});

test('extractObjects: bozuk iç nesne onarımla kurtarılır', () => {
  const reply = '{"senaryolar":[{"baslik":"İçinde "tırnak" olan başlık","hikaye":"h"},{"baslik":"Yarım ka';
  const objs = extractObjects(reply, 'baslik');
  assert.equal(objs.length, 1);
  assert.equal(objs[0].baslik, 'İçinde "tırnak" olan başlık');
});

// ---- Kapanmamış <think> bloğuna gömülü JSON (sahadaki 'Yanıtta JSON bulunamadı') ----

test('parseJsonReply: JSON kapanmamış think bloğunun içinde kalsa da bulunur', () => {
  // Model her şeyi düşünce bloğuna gömdü ve bloğu hiç kapatmadı; stripThinking
  // hepsini silince eskiden 'Yanıtta JSON bulunamadı' atılıyordu.
  const reply = '<think>Retrospektif için şema {"ornek":"taslak"} gibi olmalı. Şimdi yazayım: '
    + '{"giris":"Taslak hazır","valid":"KN1 doğrulandı","worked":"KPI 65ten 52ye indi","process":"Süreç matrisle yürüdü","lessons":"Ara metrik standardı","sorular":["S?"]}';
  const j = parseJsonReply(reply);
  assert.equal(j.valid, 'KN1 doğrulandı');           // şema taslağı değil, SON nesne alındı
  assert.equal(j.sorular.length, 1);
});

test('parseJsonReply: düşünce dışında JSON varsa ham metne hiç bakılmaz', () => {
  // Düşüncede sahte nesne var ama gerçek yanıt dışarıda — dışarıdaki kazanmalı.
  const reply = '<think>şema: {"valid":"SAHTE"}</think>{"valid":"GERÇEK","sorular":[]}';
  assert.equal(parseJsonReply(reply).valid, 'GERÇEK');
});

test('parseJsonReply: hiç JSON yoksa açıklayıcı hata atılır', () => {
  assert.throws(() => parseJsonReply('Üzgünüm, bu konuda düz metin yazacağım.'), /JSON bulunamadı/);
});

// ---- MiniMax-M4 geçişi: düşünme kapatılamaz, derinlik reasoning_effort ile ayarlanır ----
// Sağlayıcı dokümanı: M4 ve M3.1-Flash'ta thinking.type="disabled" 400 (2013) döndürür;
// reasoning_effort verilmezse 'max' olur ve düşünme tokenları yanıt bütçesini yer.

test('minimaxThinkParams: M4 "Kapalı" seçiliyken disabled göndermez, düşük efora iner', () => {
  const p = minimaxThinkParams('MiniMax-M4', 'disabled', 900);
  assert.deepEqual(p.thinking, { type: 'adaptive' });
  assert.equal(p.reasoning_effort, 'low');
  assert.equal(p.reasoning_split, true);
  // Düşünme kapatılamadığı için yanıta pay bırakılır.
  assert.ok(p.max_tokens > 900);
});

test('minimaxThinkParams: M4 "Açık" seçiliyken orta efor ve ayrık düşünce', () => {
  const p = minimaxThinkParams('MiniMax-M4', 'adaptive', 2000);
  assert.deepEqual(p.thinking, { type: 'adaptive' });
  assert.equal(p.reasoning_effort, 'medium');
  assert.equal(p.reasoning_split, true);
  assert.ok(p.max_tokens > 2000);
});

test('minimaxThinkParams: M4 mod bilinmiyorsa düşük efor (varsayılan max ya da orta olmasın — yanıt dakikalarca gecikir)', () => {
  const p = minimaxThinkParams('MiniMax-M4', undefined, 2000);
  assert.equal(p.reasoning_effort, 'low');
  assert.deepEqual(p.thinking, { type: 'adaptive' });
});

test('minimaxThinkParams: M3.1-Flash da kapatılamayan aileden sayılır', () => {
  assert.equal(minimaxThinkParams('MiniMax-M3.1-Flash', 'disabled', 1000).thinking.type, 'adaptive');
});

test('minimaxThinkParams: M3 eski davranışı korur (disabled geçerli, efor yok)', () => {
  const off = minimaxThinkParams('MiniMax-M3', 'disabled', 900);
  assert.deepEqual(off, { thinking: { type: 'disabled' }, max_tokens: 900 });
  const on = minimaxThinkParams('MiniMax-M3', 'adaptive', 900);
  assert.deepEqual(on, { thinking: { type: 'adaptive' }, reasoning_split: true, max_tokens: 900 });
});

test('minimaxThinkParams: bütçe tavanı aşılmaz', () => {
  assert.equal(minimaxThinkParams('MiniMax-M4', 'adaptive', 63900).max_tokens, 64000);
});

// Köprüler sağlayıcıya gerçekte ne gönderiyor? fetch yakalanıp gövde incelenir.
async function captureUpstream(run) {
  const realFetch = globalThis.fetch;
  let sent = null;
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), body: JSON.parse(init.body) };
    return new Response('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n', {
      status: 200, headers: { 'content-type': 'text/event-stream' }
    });
  };
  try { await run(); } finally { globalThis.fetch = realFetch; }
  return sent;
}

async function callEdge(body, envVars = {}) {
  const realNetlify = globalThis.Netlify;
  globalThis.Netlify = { env: { get: k => ({ MINIMAX_API_KEY: 'test-key', ...envVars })[k] } };
  try {
    const { default: edge } = await import('../netlify/edge-functions/ai.js');
    return await captureUpstream(() => edge(new Request('http://localhost/api/ai', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    })));
  } finally { globalThis.Netlify = realNetlify; }
}

async function callFn(body, envVars = {}) {
  const keys = ['MINIMAX_API_KEY', 'MINIMAX_MODEL', 'MINIMAX_BASE_URL'];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  keys.forEach(k => { delete process.env[k]; });
  Object.assign(process.env, { MINIMAX_API_KEY: 'test-key', ...envVars });
  const realFetch = globalThis.fetch;
  let sent = null;
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 });
  };
  try {
    const { handler } = await import('../netlify/functions/ai.js');
    await handler({ httpMethod: 'POST', body: JSON.stringify(body) });
  } finally {
    globalThis.fetch = realFetch;
    keys.forEach(k => { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; });
  }
  return sent;
}

for (const [name, call] of [['akışlı köprü (edge)', callEdge], ['akışsız köprü (function)', callFn]]) {
  test(name + ': varsayılan model MiniMax-M3.1-Flash', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000, thinking: 'adaptive' });
    assert.equal(sent.body.model, 'MiniMax-M3.1-Flash');
    assert.equal(sent.url, 'https://api.minimax.io/v1/chat/completions');
  });

  test(name + ': M4\'e asla thinking=disabled gitmez ("Kapalı" → düşük efor)', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000, thinking: 'disabled' });
    assert.deepEqual(sent.body.thinking, { type: 'adaptive' });
    assert.equal(sent.body.reasoning_effort, 'low');
    assert.equal(sent.body.reasoning_split, true);
    assert.ok(sent.body.max_tokens > 1000);
  });

  test(name + ': M4\'te mod verilmezse düşük efor', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000 });
    assert.equal(sent.body.reasoning_effort, 'low');
  });

  test(name + ': M4 "Açık" → orta efor', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000, thinking: 'adaptive' });
    assert.equal(sent.body.reasoning_effort, 'medium');
    assert.deepEqual(sent.body.thinking, { type: 'adaptive' });
  });

  test(name + ': MINIMAX_MODEL=MiniMax-M3 ile eski davranış aynen sürer', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000, thinking: 'disabled' }, { MINIMAX_MODEL: 'MiniMax-M3' });
    assert.equal(sent.body.model, 'MiniMax-M3');
    assert.deepEqual(sent.body.thinking, { type: 'disabled' });
    assert.equal(sent.body.reasoning_effort, undefined);
    assert.equal(sent.body.max_tokens, 1000);
  });

  test(name + ': eski uçta (chatcompletion_v2) düşünme parametreleri hiç gönderilmez', async () => {
    const sent = await call({ system: 's', messages: [], max_tokens: 1000, thinking: 'adaptive' },
      { MINIMAX_BASE_URL: 'https://api.minimax.io/v1/text/chatcompletion_v2' });
    assert.equal(sent.body.thinking, undefined);
    assert.equal(sent.body.reasoning_effort, undefined);
    assert.equal(sent.body.max_tokens, 1000);
  });
}

// ---- Akışlı köprü: düşünme sırasında ilerleme ve sağlayıcı hata mesajları ----

const sse = events => new Response(events.map(e => 'data: ' + (typeof e === 'string' ? e : JSON.stringify(e)) + '\n\n').join(''), { status: 200, headers: { 'content-type': 'text/event-stream' } });
const withFetch = async (res, fn) => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => res;
  try { return await fn(); } finally { globalThis.fetch = orig; }
};
const think = t => ({ choices: [{ delta: { reasoning_content: t } }] });
const say = t => ({ choices: [{ delta: { content: t } }] });

test('complete (auto): model düşünürken de onDelta çağrılır — arayüz donmuş görünmesin', async () => {
  const calls = [];
  const text = await withFetch(sse([think('önce '), think('düşünüyorum'), say('{"giris":'), say('"x"}'), '[DONE]']), () =>
    complete({ provider: 'auto' }, { system: 's', messages: [], onDelta: (t, meta) => calls.push([t, meta && meta.thinking, meta && meta.thinkChars]) }));
  assert.equal(text, '{"giris":"x"}');
  // İlk bildirimler içerik gelmeden, düşünme bilgisiyle yapılır.
  assert.deepEqual(calls[0], ['', true, 5]);
  assert.deepEqual(calls[1], ['', true, 16]);
  assert.equal(calls[calls.length - 1][0], '{"giris":"x"}');
});

test('complete (auto): düşünme bütçeyi tüketip yanıt yazılmazsa anlaşılır hata', async () => {
  await assert.rejects(
    withFetch(sse([think('uzun düşünce'), { choices: [{ delta: {}, finish_reason: 'length' }] }, '[DONE]']), () => complete({ provider: 'auto' }, { system: 's', messages: [] })),
    /yanıt üretmeden bütçe doldu/
  );
});

test('complete (auto): kullanım limiti hatası Türkçe ve yönlendirici gösterilir', async () => {
  const res = new Response(JSON.stringify({ error: 'Token Plan usage limit reached: Upgrade your Token Plan or purchase Credits for more usage. (2056)' }), { status: 502, headers: { 'content-type': 'application/json' } });
  await assert.rejects(withFetch(res, () => complete({ provider: 'auto' }, { system: 's', messages: [] })), /kullanım limiti doldu/);
});

test('friendlyProviderError: bilinen kodlar çevrilir, bilinmeyen mesaj aynen kalır', () => {
  assert.match(friendlyProviderError('Token Plan usage limit reached: … (2056)'), /kullanım limiti doldu/);
  assert.match(friendlyProviderError('rate limit exceeded (1002)'), /Çok sık istek/);
  assert.match(friendlyProviderError('insufficient balance (1008)'), /bakiyesi yetersiz/);
  assert.equal(friendlyProviderError('başka bir hata'), 'başka bir hata');
  assert.equal(friendlyProviderError(''), '');
});

test('migrateThinkSetting: varsayılan düşük efor; eski kayıtlı "Açık" bir kez düşük efora çekilir', () => {
  assert.equal(THINK_DEFAULT, 'disabled');
  // Eski kayıt: 'adaptive' varsayılandı, kullanıcının seçimi sayılamaz.
  const old = migrateThinkSetting({ thinking: 'adaptive' });
  assert.equal(old.thinking, 'disabled');
  // Taşımadan sonra kullanıcı bilerek "Açık" seçerse korunur.
  old.thinking = 'adaptive';
  assert.equal(migrateThinkSetting(old).thinking, 'adaptive');
  // Yeni/boş ayar ve geçersiz değer varsayılana düşer.
  assert.equal(migrateThinkSetting({}).thinking, 'disabled');
  const bad = migrateThinkSetting({}); bad.thinking = 'enabled';
  assert.equal(migrateThinkSetting(bad).thinking, 'disabled');
});

test('MINIMAX_MODELS / modelChoice: Ayarlar\'daki model kartları kayıtlı metinle eşleşir', () => {
  assert.deepEqual(MINIMAX_MODELS, ['MiniMax-M4', 'MiniMax-M3.1-Flash', 'MiniMax-M3']);
  // Varsayılan model listedeki kartlardan biridir.
  assert.equal(MINIMAX_DEFAULT_MODEL, 'MiniMax-M3.1-Flash');
  assert.ok(MINIMAX_MODELS.includes(MINIMAX_DEFAULT_MODEL));
  assert.equal(modelChoice(''), 'default');
  assert.equal(modelChoice(undefined), 'default');
  assert.equal(modelChoice('MiniMax-M3'), 'MiniMax-M3');
  // Elle yazılmış eski kayıtlar: boşluk ve harf büyüklüğü farkı kartı bozmaz.
  assert.equal(modelChoice('  minimax-m4 '), 'MiniMax-M4');
  assert.equal(modelChoice('minimax-m3.1-flash'), 'MiniMax-M3.1-Flash');
  // M3 ile M3.1-Flash karışmaz; listede olmayan ad "Diğer"dir.
  assert.equal(modelChoice('MiniMax-M3.1'), 'other');
  assert.equal(modelChoice('gpt-4o-mini'), 'other');
});

// ---- Yapılandırma hataları kullanıcıyı doğru sekmeye ve basit çıkışa yönlendirir ----
test('complete: özel sağlayıcı adressizken hata doğru sekmeyi ve Otomatik seçeneğini söyler', async () => {
  await assert.rejects(() => complete({ provider: 'ozel', baseUrl: '' }, { system: 's', messages: [] }), e => {
    assert.match(e.message, /Yapay zekâ bağlantısı/);
    assert.match(e.message, /Otomatik/);
    assert.doesNotMatch(e.message, /YZ Sağlayıcı/);
    return true;
  });
});

test('complete: anahtarsız sağlayıcıda hata doğru sekmeyi gösterir', async () => {
  await assert.rejects(() => complete({ provider: 'minimax', apiKey: '' }, { system: 's', messages: [] }), e => {
    assert.match(e.message, /^Sağlayıcı "MiniMax" seçili, ama API anahtarı girilmemiş/);
    assert.equal(e.message.split('seçili').length, 2, 'mesaj yinelenmemeli');
    assert.match(e.message, /Yapay zekâ bağlantısı/);
    assert.match(e.message, /Otomatik/);
    return true;
  });
});

test('friendlyProviderError: mesajlar eski bölüm adını kullanmaz ve 200 karakteri aşmaz', () => {
  for (const raw of ['usage limit reached (2056)', 'insufficient balance (1008)', 'rate limit (1002)']) {
    const m = friendlyProviderError(raw);
    assert.doesNotMatch(m, /YZ Sağlayıcı/);
    assert.ok(m.length <= 200, m.length + ': ' + m);
  }
});

// ---- Yanıt token sınırına takılırsa (finish_reason: length) arayüz bunu öğrenir ----
test('complete (auto): yanıt uzunluk sınırında kesilirse onFinish truncated:true ile çağrılır', async () => {
  const fin = [];
  const text = await withFetch(sse([
    { choices: [{ delta: { content: 'Adım 1: tanımla. ' } }] },
    { choices: [{ delta: { content: 'Adım 2: en gü' }, finish_reason: 'length' }] },
    '[DONE]'
  ]), () => complete({ provider: 'auto' }, { system: 's', messages: [], onFinish: m => fin.push(m) }));
  assert.equal(text, 'Adım 1: tanımla. Adım 2: en gü');
  assert.deepEqual(fin, [{ truncated: true }]);
});

test('complete (auto): normal biten yanıtta onFinish truncated:false ile çağrılır', async () => {
  const fin = [];
  await withFetch(sse([
    { choices: [{ delta: { content: 'Tamam.' } }] },
    { choices: [{ delta: {}, finish_reason: 'stop' }] },
    '[DONE]'
  ]), () => complete({ provider: 'auto' }, { system: 's', messages: [], onFinish: m => fin.push(m) }));
  assert.deepEqual(fin, [{ truncated: false }]);
});
