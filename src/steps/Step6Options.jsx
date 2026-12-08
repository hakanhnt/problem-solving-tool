import React, { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { THINKING_METHODS, thinkingMethodsFor } from '../lib/defaults.js';
import { THINKING_METHOD_INFO } from '../lib/thinking.js';
import { Card, CardHead, MethodBox, AddButton, RemoveButton, YZButton, Badge, HButton, Spinner, S, useNarrow } from '../ui/primitives.jsx';

/**
 * Seçilen düşünme yönteminin karşı çalıştığı yanılgı ve ekip soruları.
 * Kaynak: "Düşünme Yöntemlerine Göre Güçlü Ekip Soruları" kurum dokümanı.
 */
function MethodQuestions({ method }) {
  const [open, setOpen] = useState(false);
  const { t } = useStore();
  const info = THINKING_METHOD_INFO[method];
  if (!info) return null;
  return (
    <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border-4)', borderRadius: 8, padding: '9px 12px' }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 200 }}>
          {t('Bu yöntem ', 'This method counters the ')}<strong>{info.bias}</strong>{t(' yanılgısına karşı çalışır', ' bias')} · {info.amac}
        </span>
        <HButton
          onClick={() => setOpen(!open)}
          style={{ flex: 'none', padding: '5px 10px', border: '1px solid var(--pri-border)', borderRadius: 6, background: 'var(--surface)', color: 'var(--pri)', font: '600 11px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
          hover={{ background: 'var(--pri-soft-3)' }}
        >{open ? t('Soruları gizle', 'Hide questions') : t('Ekibe sorulacak ' + info.sorular.length + ' soru', info.sorular.length + ' questions to ask the team')}</HButton>
      </div>
      {open ? (
        <ul style={{ margin: '8px 0 0', padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {info.sorular.map((q, i) => <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{q}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

export const questionsFor = t => [
  t('Nasıl çözeceğiz, ne yapacağız? Yerine göre doğru düşünme yöntemlerini kullanarak alternatifler ürettim mi?', 'How will we solve it, what will we do? Did I generate alternatives using the right thinking methods for the situation?'),
  t('İlk aklıma gelen çözüme mi çapalandım — en az iki gerçek alternatif ürettim mi? (çapa etkisi)', 'Did I anchor on the first solution that came to mind — did I generate at least two real alternatives? (anchoring effect)'),
  t('Her alternatif hangi kök nedeni gideriyor — belirtiyi mi, nedeni mi hedefliyor?', 'Which root cause does each alternative eliminate — does it target the symptom or the cause?'),
  t('Her alternatifi küçük ölçekte nasıl test ederim; hangi sonuç "işe yarıyor" demek?', 'How do I test each alternative at small scale; which result means "it works"?'),
  t('Kalıcı çözüm gelene kadar müşteriyi/süreci koruyacak geçici bir önleme ihtiyaç var mı?', 'Is a containment action needed to protect the customer/process until the permanent solution arrives?')
];

const FIELD_LABEL = { font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', letterSpacing: '.4px', margin: '0 0 8px' };

/** Adım 6 — Çözüm seçenekleri: geçici önlem, alternatifler (kök neden bağı + test önerisi) ve benzer vakalar. */
export default function Step6Options() {
  const { c, updC, inp, fieldHelp, runSimilarCases, runContainmentCoach, applyContainment, removeC, t, lang } = useStore();
  const aiReady = (c.problem.statement || '').trim().length > 0;
  const TM_LABELS = thinkingMethodsFor(lang);
  const narrow = useNarrow();
  const simc = c.similarCases;
  const simIdle = !simc || simc.status === 'idle' || simc.status === 'error';
  const coc = c.containmentCoach;

  const rcList = (c.rootCauses || []).map((rc, ri) => ({ rc, ri })).filter(x => (x.rc.text || '').trim());

  return (
    <div>

      {/* Geçici önlem (8D-D3) */}
      <Card>
        <CardHead
          title={t('Geçici Önlem — Kanamayı Durdurun', 'Containment — Stop the Bleeding')}
          sub={t('Kök neden analizi ve kalıcı çözüm zaman alır; bu sırada müşteriyi / süreci bugün ne koruyor?', 'Root cause analysis and the permanent fix take time; meanwhile, what protects the customer / process today?')}
          aiReady={aiReady}
          onHelp={() => fieldHelp(t('Geçici önlem (containment)', 'Containment'), [c.containment.action, c.containment.owner, c.containment.until].filter(Boolean).join(' | '))}
          helpTitle={t("YZ'den geçici önlem için yardım al", 'Get AI help for containment')}
        />
        <MethodBox>{t('8D metodolojisinin D3 disiplini — geçici önlem 24-48 saat içinde devrede olmalıdır. ', 'Discipline D3 of the 8D methodology — containment must be in place within 24-48 hours. ')}<strong>{t('Geçici önlem problemi çözmez, çözüm için zaman kazandırır:', 'Containment does not solve the problem; it buys time for the solution:')}</strong>{t(' kalıcı çözüm doğrulanınca kaldırılır. Karar asla geçici önlemin kendisi olamaz.', ' it is removed once the permanent fix is verified. The decision can never be the containment itself.')}</MethodBox>

        {/* Rehberden geçici önlem adayları — seçilen aday yalnız boş alanlara aktarılır */}
        {aiReady ? (
          <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!coc || coc.status === 'error' ? (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                  {t('Rehber; probleminize ve bulgularınıza bakarak farklı türlerde 2-3 geçici önlem adayı önerebilir — her biri sorumlu rol ve kaldırma koşuluyla.', 'The coach can suggest 2-3 containment candidates of different types based on your problem and findings — each with an owner role and a removal condition.')}
                  {coc && coc.status === 'error' ? <span style={{ color: 'var(--alert)' }}>{t(' Öneri hazırlanamadı', ' Could not prepare a suggestion')}{coc.errMsg ? ' (' + coc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
                </div>
                <HButton onClick={runContainmentCoach} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Rehberden geçici önlem önerisi al', 'Get containment suggestions from the coach')}</HButton>
              </div>
            ) : null}

            {coc && coc.status === 'busy' ? (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Spinner />
                <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Geçici önlem adayları hazırlanıyor…', 'Preparing containment candidates…')}</div>
              </div>
            ) : null}

            {coc && coc.status === 'done' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('GEÇİCİ ÖNLEM ADAYLARI — hipotezdir, uygulanabilirliğini doğrulayın', 'CONTAINMENT CANDIDATES — hypotheses; verify their feasibility')}</div>
                {coc.truncated ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)' }}>{t('Yanıt uzunluk sınırına takıldı; tamamlanabilen adaylar gösteriliyor.', 'The response hit the length limit; showing the candidates that completed.')}</div> : null}
                {coc.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{coc.giris}</div> : null}
                {(coc.items || []).map((it, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', background: 'var(--surface)', border: '1px solid var(--pri-border-4)', borderRadius: 8, padding: '11px 13px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ font: '600 13px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}>{it.onlem}</div>
                      <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-4)', marginTop: 4 }}>
                        {[it.rol ? t('Sorumlu: ', 'Owner: ') + it.rol : '', it.kosul ? t('Kaldırma koşulu: ', 'Removal condition: ') + it.kosul : ''].filter(Boolean).join(' · ')}
                      </div>
                      {it.dikkat ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', marginTop: 3 }}>{t('Dikkat: ', 'Caution: ')}{it.dikkat}</div> : null}
                    </div>
                    <button
                      onClick={() => applyContainment(i)}
                      disabled={it.applied}
                      style={{
                        flex: 'none',
                        border: '1px solid ' + (it.applied ? 'var(--ok-border)' : 'var(--pri)'),
                        background: it.applied ? 'var(--ok-soft)' : 'var(--pri)',
                        color: it.applied ? 'var(--ok)' : 'var(--on-pri)',
                        borderRadius: 6, padding: '7px 12px', font: '600 12px Helvetica,Arial,sans-serif', cursor: it.applied ? 'default' : 'pointer'
                      }}
                    >{it.applied ? t('Aktarıldı ✓', 'Applied ✓') : t('Boş alanlara aktar', 'Copy to empty fields')}</button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <HButton onClick={runContainmentCoach} style={{ padding: '7px 12px', border: '1px solid var(--pri-border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--pri)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.ghostHover}>{t('Yeniden öner', 'Suggest again')}</HButton>
                  <HButton onClick={() => updC(cc => { delete cc.containmentCoach; })} style={{ padding: '7px 12px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>{t('Kapat', 'Close')}</HButton>
                </div>
                {(coc.sorular || []).length ? (
                  <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {coc.sorular.map((q, i) => <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{q}</li>)}
                  </ul>
                ) : null}
                <div style={{ font: '11px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>{t("Aktarım yalnız boş alanlara yapılır — yazdıklarınız ezilmez. Geçici önlem kök nedeni çözmez; kaldırma koşulunu Adım 8'de takip edin.", 'Values are copied only into empty fields — your text is not overwritten. Containment does not fix the root cause; track the removal condition in Step 8.')}</div>
              </div>
            ) : null}
          </div>
        ) : null}
        <textarea
          className="pcx-field" value={c.containment.action} onChange={inp('containment', 'action')}
          placeholder={t('Örn. şüpheli parti karantinaya alındı; kritik siparişlerde ek kontrol; kısmi hava kargo; manuel doğrulama adımı…', 'E.g. suspect batch quarantined; extra checks on critical orders; partial air freight; manual verification step…')}
          style={{ ...S.textarea, minHeight: 52, margin: '0 0 12px' }}
        />
        <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1.4fr', gap: 12 }}>
          <div>
            <label style={S.label}>{t('Sorumlu', 'Owner')}</label>
            <input className="pcx-field-sm" value={c.containment.owner} onChange={inp('containment', 'owner')} placeholder={t('Rol / kişi', 'Role / person')} style={S.inputSm} />
          </div>
          <div>
            <label style={S.label}>{t('Ne zamana kadar / hangi koşulda kaldırılacak?', 'Until when / under what condition will it be removed?')}</label>
            <input className="pcx-field-sm" value={c.containment.until} onChange={inp('containment', 'until')} placeholder={t('Örn. kalıcı çözüm KPI ile doğrulanana kadar', 'E.g. until the permanent fix is verified via the KPI')} style={S.inputSm} />
          </div>
        </div>
        {(c.containment.action || '').trim() ? (
          <div style={{ marginTop: 12, display: 'inline-flex', gap: 8, alignItems: 'center', background: c.containment.removed ? 'var(--ok-soft)' : 'var(--warn-soft)', border: '1px solid ' + (c.containment.removed ? 'var(--ok-border)' : 'var(--warn-border)'), borderRadius: 20, padding: '5px 12px' }}>
            <span style={{ font: '600 11.5px Helvetica,Arial,sans-serif', color: c.containment.removed ? 'var(--ok-ink)' : 'var(--warn-ink)' }}>
              {c.containment.removed ? t('✓ Geçici önlem kaldırıldı', '✓ Containment removed') : t('⏳ Geçici önlem devrede — kalıcı çözüm doğrulanınca Adım 8\'de kaldırın', '⏳ Containment in effect — remove it in Step 8 once the permanent fix is verified')}
            </span>
          </div>
        ) : null}
      </Card>

      {/* Alternatif çözümler */}
      <Card>
        <div style={{ ...S.cardTitle, margin: '0 0 4px' }}>{t('Alternatif Çözümler', 'Alternative Solutions')}</div>
        <div style={S.cardSub}>{t('Her alternatif için düşünme yöntemini, giderdiği kök nedeni ve küçük ölçekli test önerisini yazın. Seçim bir sonraki adımda yapılır.', 'For each alternative, record the thinking method, the root cause it eliminates and a small-scale test proposal. The choice is made in the next step.')}</div>
        <MethodBox margin="0 0 14px">{t('Farklı düşünme biçimleri (ilk ilkeler, yanal, sistem, tasarım...) farklı çözüm uzayları açar. En az 3 alternatif üretin; aklınıza ilk geleni hemen seçmeyin.', 'Different modes of thinking (first principles, lateral, systems, design...) open different solution spaces. Generate at least 3 alternatives; do not immediately pick the first idea that comes to mind.')}</MethodBox>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {c.alternatives.map((a, i) => (
            <div key={i} style={S.itemCard}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <Badge bg="var(--ok)">A{i + 1}</Badge>
                <textarea
                  className="pcx-field" value={a.name} onChange={inp('alternatives', i, 'name')} placeholder={t('Alternatif çözüm', 'Alternative solution')}
                  style={{ ...S.textarea, flex: 1, width: 'auto', font: '600 13px/1.45 Helvetica,Arial,sans-serif', minHeight: 48 }}
                />
                {aiReady ? <YZButton onClick={() => fieldHelp(t('Alternatif çözüm A', 'Alternative solution A') + (i + 1), [a.name, a.method, a.note, a.test].filter(Boolean).join(' | '))} title={t("YZ'den bu alternatif için yardım al", 'Get AI help for this alternative')} /> : null}
                <RemoveButton onClick={() => removeC(t('alternatif (matris puanlarıyla)', 'alternative (with its matrix scores)'), cc => { cc.alternatives.splice(i, 1); cc.scores = {}; })} />
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <label style={{ flex: 'none', font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>{t('Düşünme yöntemi:', 'Thinking method:')}</label>
                <select
                  value={a.method} onChange={inp('alternatives', i, 'method')}
                  style={{ ...S.select, flex: 1, font: '13px Helvetica,Arial,sans-serif' }}
                >
                  <option value="">{t('Seçin…', 'Choose…')}</option>
                  {THINKING_METHODS.map((m, mi) => <option key={m} value={m}>{TM_LABELS[mi] || m}</option>)}
                </select>
              </div>
              <MethodQuestions method={a.method} />
              <textarea
                className="pcx-field" value={a.note} onChange={inp('alternatives', i, 'note')}
                placeholder={t('Nasıl uygulanır, hangi kısıt/riskleri var?', 'How is it implemented; what constraints/risks does it have?')}
                style={{ ...S.textarea, minHeight: 48, height: 110 }}
              />
              <div>
                <div style={FIELD_LABEL}>{t('HANGİ KÖK NEDENİ GİDERİYOR?', 'WHICH ROOT CAUSE DOES IT ELIMINATE?')}</div>
                {rcList.length ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {rcList.map(({ rc, ri }) => {
                      const sel = (a.rcs || []).includes(ri);
                      return (
                        <button
                          key={ri} type="button" aria-pressed={sel} title={rc.text}
                          onClick={() => updC(cc => {
                            const al = cc.alternatives[i];
                            if (!Array.isArray(al.rcs)) al.rcs = [];
                            const k = al.rcs.indexOf(ri);
                            if (k >= 0) al.rcs.splice(k, 1); else al.rcs.push(ri);
                          })}
                          style={{
                            padding: '5px 10px', borderRadius: 20, cursor: 'pointer',
                            border: '1px solid ' + (sel ? 'var(--pri)' : 'var(--field-border)'),
                            background: sel ? 'var(--pri)' : 'var(--surface)',
                            color: sel ? 'var(--on-pri)' : 'var(--ink-3)',
                            font: '600 11.5px/1.3 Helvetica,Arial,sans-serif', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                          }}
                        >{t('KN', 'RC')}{ri + 1} · {rc.text}</button>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>{t("Adım 4'te henüz kök neden yok — seçenekler doğrulanmış kök nedenlere bağlanmalı.", 'No root cause in Step 4 yet — options should be linked to verified root causes.')}</div>
                )}
                {rcList.length && (a.name || '').trim() && !(a.rcs || []).length ? (
                  <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', marginTop: 6 }}>{t('Kök nedene bağlı olmayan seçenek belirtiyi tedavi ediyor olabilir.', 'An option not linked to a root cause may be treating the symptom.')}</div>
                ) : null}
              </div>
              <div>
                <div style={FIELD_LABEL}>{t('TEST ÖNERİSİ — KÜÇÜK ÖLÇEKTE NASIL DENENİR?', 'TEST PROPOSAL — HOW TO TRY IT AT SMALL SCALE?')}</div>
                <textarea
                  className="pcx-field" value={a.test || ''} onChange={inp('alternatives', i, 'test')}
                  placeholder={t('Nerede/kimle denenir, neyi ölçersiniz, hangi sonuç "işe yarıyor" demek? Örn. 2 haftalık pilot, tek bölge, hedef: hata oranı %5 altı', 'Where/with whom is it tried, what do you measure, which result means "it works"? E.g. 2-week pilot, one region, target: defect rate under 5%')}
                  style={{ ...S.textarea, minHeight: 48 }}
                />
              </div>
            </div>
          ))}
          <AddButton onClick={() => updC(cc => cc.alternatives.push({ name: '', method: '', note: '', test: '', rcs: [] }))}>{t('+ Alternatif ekle', '+ Add alternative')}</AddButton>
        </div>
      </Card>

      {/* Benzer vakalar — YZ sentezi; kaynak gösterilmez, her kart etiketlidir */}
      <Card>
        <div style={{ ...S.cardTitle, margin: '0 0 4px' }}>{t('📚 Benzer Vakalar — YZ Sentezi', '📚 Similar Cases — AI Synthesis')}</div>
        <div style={S.cardSub}>{t('Benzer problemi yaşamış kuruluşların yaygın bilinen deneyimlerinden analog vakalar — çözüm uzayını genişletmek ve pre-mortem\'i beslemek için.', 'Analog cases from widely known experiences of organizations that faced a similar problem — to widen the solution space and feed the pre-mortem.')}</div>
        <div style={{ font: '12px/1.6 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', background: 'var(--warn-soft)', border: '1px solid var(--warn-border)', borderRadius: 8, padding: '8px 11px', margin: '0 0 12px' }}>
          {t('Bu vakalar YZ\'nin genel bilgisinden sentezlenir; kaynak doğrulaması YAPILMAZ ve kaynak gösterilmez. Emsal değil ilham olarak kullanın; kritik bir karara dayanak yapmadan önce her vakayı kendiniz doğrulayın.', 'These cases are synthesized from the AI\'s general knowledge; sources are NOT verified and none are cited. Use them as inspiration, not precedent; verify each case yourself before basing any critical decision on it.')}
        </div>

        <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {simIdle ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                {t('Rehber; probleminize, kök nedenlerinize ve bulgularınıza bakarak 3-4 analog vaka anlatır — en az biri başarısızlıkla sonuçlanmış olur.', 'The coach tells 3-4 analog cases based on your problem, root causes and findings — at least one of them ended in failure.')}
                {simc && simc.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Vakalar üretilemedi', 'Could not generate the cases')}{simc.errMsg ? ' (' + simc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
              </div>
              <HButton
                onClick={runSimilarCases}
                style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                hover={S.primaryHover}
              >{t('Benzer vakaları getir', 'Fetch similar cases')}</HButton>
            </div>
          ) : null}

          {simc && simc.status === 'busy' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Spinner />
              <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Benzer problemi yaşamış vakalar derleniyor…', 'Compiling cases that faced a similar problem…')}</div>
            </div>
          ) : null}

          {simc && simc.status === 'done' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {simc.truncated ? (
                <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', background: 'var(--warn-soft)', border: '1px solid var(--warn-border)', borderRadius: 6, padding: '7px 10px' }}>
                  {t('Yanıt uzunluk sınırına takıldı; tamamlanabilen vakalar gösteriliyor.', 'The reply hit the length limit; showing the cases that completed.')}
                </div>
              ) : null}
              {simc.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{simc.giris}</div> : null}
              {(simc.items || []).map((v, i) => {
                const st = v.durum === 'basarili'
                  ? { lb: t('✓ Başarılı', '✓ Succeeded'), ink: 'var(--ok-ink)', bg: 'var(--ok-soft)', bd: 'var(--ok-border)' }
                  : v.durum === 'basarisiz'
                    ? { lb: t('✗ Başarısız', '✗ Failed'), ink: 'var(--alert)', bg: 'var(--alert-soft)', bd: 'var(--alert-border)' }
                    : { lb: t('~ Karışık sonuç', '~ Mixed outcome'), ink: 'var(--warn-ink)', bg: 'var(--warn-soft)', bd: 'var(--warn-border)' };
                return (
                  <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--pri-border-4)', borderRadius: 8, padding: '11px 13px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '0 0 5px' }}>
                      <span style={{ flex: 'none', font: '700 10px Helvetica,Arial,sans-serif', color: st.ink, background: st.bg, border: '1px solid ' + st.bd, borderRadius: 20, padding: '3px 8px' }}>{st.lb}</span>
                      <span style={{ font: '700 13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}>{v.baslik}</span>
                    </div>
                    {v.baglam ? <div style={{ font: '12px/1.55 Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 4px' }}>{v.baglam}</div> : null}
                    {v.cozum ? <div style={{ font: '12.5px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 3px' }}><strong>{t('Ne yaptılar:', 'What they did:')}</strong> {v.cozum}</div> : null}
                    {v.sonuc ? <div style={{ font: '12.5px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 3px' }}><strong>{t('Ne oldu:', 'What happened:')}</strong> {v.sonuc}</div> : null}
                    {v.ders ? <div style={{ font: '12.5px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ok-ink)', margin: '0 0 3px' }}><strong>{t('Taşınabilir ders:', 'Transferable lesson:')}</strong> {v.ders}</div> : null}
                    {v.bag ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', margin: '0 0 3px' }}><strong>{t('Vakanızla bağ:', 'Link to your case:')}</strong> {v.bag}</div> : null}
                    {(v.dogrulama || []).length ? (
                      <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-4)', margin: '0 0 3px' }}>
                        <strong>{t('Doğrulamak için:', 'To verify:')}</strong> {v.dogrulama.join(' · ')}
                      </div>
                    ) : null}
                    <div style={{ font: '600 10.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', background: 'var(--warn-soft)', border: '1px solid var(--warn-border)', borderRadius: 6, padding: '5px 8px', marginTop: 7 }}>
                      {t('⚠ YZ sentezi — kaynak doğrulanmadı; emsal değil ilham. Doğrulamadan karara dayanak yapmayın.', '⚠ AI synthesis — sources not verified; inspiration, not precedent. Do not base a decision on it without verifying.')}
                    </div>
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: 8 }}>
                <HButton onClick={runSimilarCases} style={{ padding: '7px 12px', border: '1px solid var(--pri-border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--pri)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.ghostHover}>{t('Yeniden üret', 'Regenerate')}</HButton>
                <HButton onClick={() => updC(cc => { delete cc.similarCases; })} style={{ padding: '7px 12px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>{t('Kapat', 'Close')}</HButton>
              </div>
              <div style={{ font: '11px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>
                {t('Doğruladığınız bir vakanın kaynağını Adım 1\'deki Referanslar bölümüne ekleyebilirsiniz; rapora dahil etmek için Rapor sayfasında "Benzer vakalar" bölümünü açın.', 'You can add the source of a case you verified to the References section in Step 1; to include these in the report, enable the "Similar cases" section on the Report page.')}
              </div>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
