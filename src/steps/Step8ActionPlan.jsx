import React from 'react';
import { useStore, prioMeta } from '../lib/store.jsx';
import { isOverdue } from '../lib/derive.js';
import { Card, MethodBox, AddButton, RemoveButton, Badge, HButton, Spinner, AdvancedSection, S, useNarrow } from '../ui/primitives.jsx';

/** Adım 8 (ilk bölüm) — Aksiyon planı: kim, neyi, ne zaman; uygulama riskleri için FMEA ve kuvvet alanı. */
export default function Step8ActionPlan() {
  const { c, updC, inp, runActionCoach, runFmeaCoach, applyFmeaCoach, runForceCoach, applyForceCoach, removeC, t, lang } = useStore();
  const narrow = useNarrow();
  const ac = c.actionCoach;
  const acIdle = !ac || ac.status === 'idle' || ac.status === 'error';
  const fmc = c.fmeaCoach;
  const foc = c.forceCoach;
  const rpnOf = r => { const v = (parseInt(r.s, 10) || 0) * (parseInt(r.o, 10) || 0) * (parseInt(r.d, 10) || 0); return v > 0 ? v : null; };

  return (
    <div>

      {/* Aksiyon planı */}
      <Card>
        <div style={{ ...S.cardTitle, margin: '0 0 4px' }}>{t('Aksiyon Planı', 'Action Plan')}</div>
        <div style={S.cardSub}>{t('Kararı hayata geçirecek somut adımları yazın; sorumlu ve süre atayın, etki/efora göre önceliklendirin.', 'Write the concrete steps that implement the decision; assign an owner and timing, and prioritize by impact/effort.')}</div>
        <MethodBox margin="0 0 14px">{t('Etki/Efor matrisi — yüksek etki + düşük efor "hızlı kazanım"dır, önce yapılır; yüksek etki + yüksek efor "stratejik"tir, planlanır; düşük etki + yüksek efor sorgulanmalıdır. Her aksiyonun ölçülebilir bir çıktısı ve tek bir sorumlusu olmalıdır.', "Impact/Effort matrix — high impact + low effort is a 'quick win', done first; high impact + high effort is 'strategic', planned; low impact + high effort should be questioned. Every action needs a measurable output and a single owner.")}</MethodBox>

        <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {acIdle ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                {t('Rehber; kararınıza, kök nedenlerinize ve bulgularınıza bakarak önceliklendirilmiş aksiyonlar önerebilir.', 'The coach can suggest prioritized actions from your decision, root causes and findings.')}
                {ac && ac.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Öneri hazırlanamadı', 'Could not prepare the suggestion')}{ac.errMsg ? ' (' + ac.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
              </div>
              <HButton onClick={runActionCoach} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Rehberden aksiyon önerisi al', 'Get action suggestions from the coach')}</HButton>
            </div>
          ) : null}
          {ac && ac.status === 'busy' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Spinner />
              <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Rehber çalışıyor — karar ve kök nedenlerinize göre aksiyonlar hazırlanıyor…', 'The coach is working — preparing actions from your decision and root causes…')}</div>
            </div>
          ) : null}
          {ac && ac.status === 'done' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('REHBERİN AKSİYON ÖNERİLERİ', "COACH'S ACTION SUGGESTIONS")}</div>
              {(ac.items || []).map((it, i) => {
                const p = prioMeta(it, lang);
                const sub = [it.sorumluRol, it.sure, (it.etki && it.efor) ? t('Etki ', 'Impact ') + it.etki + t(' · Efor ', ' · Effort ') + it.efor : '', it.gerekce].filter(Boolean).join(' · ');
                return (
                  <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', background: 'var(--surface)', border: '1px solid var(--pri-border-4)', borderRadius: 8, padding: '11px 13px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ flex: 'none', padding: '4px 9px', borderRadius: 20, border: '1px solid ' + p.border, background: p.bg, color: p.color, font: '700 10px Helvetica,Arial,sans-serif' }}>{p.label}</span>
                        <span style={{ font: '600 13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}>{it.aksiyon}</span>
                      </div>
                      <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-4)', marginTop: 4 }}>{sub}</div>
                    </div>
                    <button
                      onClick={() => updC(cc => {
                        const x = cc.actionCoach && cc.actionCoach.items[i];
                        if (!x || x.added) return;
                        cc.actions = cc.actions || [];
                        cc.actions.push({ text: x.aksiyon, owner: x.sorumluRol, due: x.sure, startDate: '', dueDate: '', rcIdx: '', successCriteria: '', evidence: '', delayReason: '', etki: x.etki, efor: x.efor });
                        x.added = true;
                      })}
                      style={{
                        flex: 'none',
                        border: '1px solid ' + (it.added ? 'var(--ok-border)' : 'var(--pri)'),
                        background: it.added ? 'var(--ok-soft)' : 'var(--pri)',
                        color: it.added ? 'var(--ok)' : 'var(--on-pri)',
                        borderRadius: 6, padding: '7px 12px', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer'
                      }}
                    >{it.added ? t('Eklendi ✓', 'Added ✓') : t('Plana ekle', 'Add to plan')}</button>
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: 8 }}>
                <HButton onClick={runActionCoach} style={{ padding: '7px 12px', border: '1px solid var(--pri-border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--pri)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.ghostHover}>Yeniden öner</HButton>
                <HButton onClick={() => updC(cc => { delete cc.actionCoach; })} style={{ padding: '7px 12px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>Kapat</HButton>
              </div>
            </div>
          ) : null}
        </div>

        {(c.actions || []).length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, margin: '0 0 12px' }}>
            {c.actions.map((a, i) => {
              const p = prioMeta(a, lang);
              const late = isOverdue(a);
              return (
                <div key={i} style={{ ...S.itemCard, border: late ? '1px solid var(--alert-border)' : S.itemCard.border }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <Badge>{i + 1}</Badge>
                    <textarea
                      className="pcx-field" value={a.text} onChange={inp('actions', i, 'text')}
                      placeholder={t('Aksiyon — ölçülebilir çıktısı olan somut bir iş', 'Action — a concrete task with a measurable output')}
                      aria-label={t((i + 1) + '. aksiyon tanımı', 'Action ' + (i + 1) + ' definition')}
                      style={{ ...S.textarea, flex: 1, width: 'auto', minHeight: 46 }}
                    />
                    {late ? <div style={{ flex: 'none', padding: '5px 10px', borderRadius: 20, border: '1px solid var(--alert-border)', background: 'var(--alert-soft)', color: 'var(--alert)', font: '700 10.5px Helvetica,Arial,sans-serif', marginTop: 4 }}>{t('⏰ GECİKTİ', '⏰ OVERDUE')}</div> : null}
                    <div style={{ flex: 'none', padding: '5px 10px', borderRadius: 20, border: '1px solid ' + p.border, background: p.bg, color: p.color, font: '700 10.5px Helvetica,Arial,sans-serif', marginTop: 4 }}>{p.label}</div>
                    <RemoveButton onClick={() => removeC(t('aksiyon', 'action'), cc => cc.actions.splice(i, 1))} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr 1fr' : '1.4fr 1fr 1fr .7fr .7fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Sorumlu', 'Owner')}</label>
                      <input className="pcx-field-sm" value={a.owner} onChange={inp('actions', i, 'owner')} placeholder={t('Rol / kişi', 'Role / person')} aria-label={t((i + 1) + '. aksiyonun sorumlusu', 'Action ' + (i + 1) + ' owner')} style={S.inputSm} />
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Başlangıç', 'Start')}</label>
                      <input className="pcx-field-sm" type="date" value={a.startDate || ''} onChange={inp('actions', i, 'startDate')} aria-label={t((i + 1) + '. aksiyonun başlangıç tarihi', 'Action ' + (i + 1) + ' start date')} style={S.inputSm} />
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Termin', 'Due date')}</label>
                      <input className="pcx-field-sm" type="date" value={a.dueDate || ''} onChange={inp('actions', i, 'dueDate')} aria-label={t((i + 1) + '. aksiyonun termin tarihi', 'Action ' + (i + 1) + ' due date')} style={{ ...S.inputSm, borderColor: late ? 'var(--alert)' : undefined }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Etki (1-5)', 'Impact (1-5)')}</label>
                      <select value={a.etki || ''} onChange={inp('actions', i, 'etki')} aria-label={t((i + 1) + '. aksiyonun etkisi', 'Action ' + (i + 1) + ' impact')} style={S.select}>
                        <option value="">—</option>{[1, 2, 3, 4, 5].map(v => <option key={v} value={String(v)}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Efor (1-5)', 'Effort (1-5)')}</label>
                      <select value={a.efor || ''} onChange={inp('actions', i, 'efor')} aria-label={t((i + 1) + '. aksiyonun eforu', 'Action ' + (i + 1) + ' effort')} style={S.select}>
                        <option value="">—</option>{[1, 2, 3, 4, 5].map(v => <option key={v} value={String(v)}>{v}</option>)}
                      </select>
                    </div>
                  </div>
                  {(a.due || '').trim() && !(a.dueDate || '').trim() ? (
                    <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)' }}>
                      {t('Eski termin kaydı: "', 'Legacy due record: "')}<strong>{a.due}</strong>{t('" — takip ve gecikme uyarısı için lütfen gerçek bir termin tarihi seçin.', '" — pick a real due date to enable tracking and overdue alerts.')}
                    </div>
                  ) : null}
                  <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('HANGİ KÖK NEDENİ GİDERİYOR?', 'WHICH ROOT CAUSE DOES IT FIX?')}</label>
                      <select value={String(a.rcIdx ?? '')} onChange={inp('actions', i, 'rcIdx')} aria-label={t((i + 1) + '. aksiyonun bağlı olduğu kök neden', 'Root cause linked to action ' + (i + 1))} style={S.select}>
                        <option value="">{t('— seçilmedi —', '— not selected —')}</option>
                        {(c.rootCauses || []).map((rc, ri) => (rc.text || '').trim()
                          ? <option key={ri} value={String(ri)}>{t('KN', 'RC')}{ri + 1} — {rc.text.slice(0, 60)}</option> : null)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('HANGİ BULGUYU KAPATIYOR?', 'WHICH FINDING DOES IT CLOSE?')}</label>
                      <select value={String(a.findingIdx ?? '')} onChange={inp('actions', i, 'findingIdx')} aria-label={t((i + 1) + '. aksiyonun bağlı olduğu bulgu', 'Finding linked to action ' + (i + 1))} style={S.select}>
                        <option value="">{t('— seçilmedi —', '— not selected —')}</option>
                        {(c.findings || []).map((f, fi) => (f.text || '').trim()
                          ? <option key={fi} value={String(fi)}>{t('B', 'F')}{fi + 1} — {f.text.slice(0, 60)}</option> : null)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Öncelik', 'Priority')}</label>
                      <select value={a.priority || ''} onChange={inp('actions', i, 'priority')} aria-label={t((i + 1) + '. aksiyonun önceliği', 'Action ' + (i + 1) + ' priority')} style={S.select}>
                        <option value="">{t('Etki/efora göre otomatik', 'Automatic from impact/effort')}</option>
                        <option value="yuksek">{t('Yüksek — hemen', 'High — do now')}</option>
                        <option value="orta">{t('Orta — planlı', 'Medium — planned')}</option>
                        <option value="dusuk">{t('Düşük — sıra gelince', 'Low — when time allows')}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', font: '600 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Başarı ölçütü', 'Success criterion')}</label>
                    <input
                      className="pcx-field-sm" value={a.successCriteria || ''} onChange={inp('actions', i, 'successCriteria')}
                      placeholder={t('Ne olursa bu aksiyon başarılı sayılır? (ölçülebilir)', 'What makes this action a success? (measurable)')}
                      aria-label={t((i + 1) + '. aksiyonun başarı ölçütü', 'Action ' + (i + 1) + ' success criterion')} style={S.inputSm}
                    />
                  </div>
                  {String(a.rcIdx ?? '') === '' ? (
                    <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>
                      {t('Kök nedene bağlanmamış aksiyonlar izlenebilirlik denetiminde işaretlenir — bu aksiyon hangi kök nedeni gideriyor?', 'Actions not linked to a root cause are flagged in the traceability audit — which root cause does this action fix?')}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <AddButton
            onClick={() => updC(cc => { cc.actions = cc.actions || []; cc.actions.push({ text: '', owner: '', due: '', startDate: '', dueDate: '', rcIdx: '', successCriteria: '', evidence: '', delayReason: '', etki: '', efor: '' }); })}
            style={{ flex: 1, minWidth: 160, width: 'auto' }}
          >{t('+ Aksiyon ekle', '+ Add action')}</AddButton>
          {(c.actions || []).length ? (
            <HButton
              onClick={() => updC(cc => cc.actions.sort((x, y) => prioMeta(y).score - prioMeta(x).score))}

              style={{ flex: 'none', padding: '10px 14px', border: '1px solid var(--field-border)', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink-3)', font: '600 13px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
              hover={{ background: 'var(--surface-4)' }}
            >{t('Önceliğe göre sırala', 'Sort by priority')}</HButton>
          ) : null}
        </div>
      </Card>

      {/* FMEA — hafif: hata türleri, S/O/T, RPN */}
      <AdvancedSection
        id="s6-fmea"
        title={t('İleri analiz — FMEA (Hata Türleri ve Etkileri)', 'Advanced — FMEA (Failure Modes and Effects)')}
        sub={t('Seçilen çözümün uygulamada nerede bozulabileceğini Şiddet × Olasılık × Tespit (RPN) puanıyla sıralayın; pre-mortem hikâyelerini sayısal disipline bağlar.', 'Rank where the chosen solution can break in practice with Severity × Occurrence × Detection (RPN); it puts numeric discipline behind the pre-mortem stories.')}
      >
        <MethodBox margin="0 0 12px">{t('FMEA — her hata türüne 1-10 arası Şiddet (etkisi ne kadar ağır), Olasılık (ne sıklıkla olur) ve Tespit (fark etmesi ne kadar zor; 10 = en zor) verin. RPN = Ş×O×T; 100 üzeri satırlar önlem ister. Puanları ekibinizle kalibre edin — tek kişinin puanı yanlıdır.', 'FMEA — rate each failure mode 1-10 for Severity (how bad), Occurrence (how often) and Detection (how hard to notice; 10 = hardest). RPN = S×O×D; rows above 100 demand a countermeasure. Calibrate scores with your team — a single person\'s scores are biased.')}</MethodBox>

        <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '11px 13px', margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!fmc || fmc.status === 'error' ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                {t('Rehber; kararınız, aksiyonlarınız ve pre-mortem senaryolarınızdan 4-6 hata türü ve taslak puanlar önerebilir.', 'The coach can suggest 4-6 failure modes with draft scores from your decision, actions and pre-mortem scenarios.')}
                {fmc && fmc.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Taslak hazırlanamadı', 'Could not prepare the draft')}{fmc.errMsg ? ' (' + fmc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
              </div>
              <HButton onClick={runFmeaCoach} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Rehberden FMEA taslağı al', 'Get an FMEA draft from the coach')}</HButton>
            </div>
          ) : null}
          {fmc && fmc.status === 'busy' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Spinner /><div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Hata türleri ve taslak puanlar hazırlanıyor…', 'Preparing failure modes and draft scores…')}</div></div>
          ) : null}
          {fmc && fmc.status === 'done' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('REHBERİN FMEA TASLAĞI — puanlar öznel taslaktır, ekiple kalibre edin', "COACH'S FMEA DRAFT — scores are a subjective draft; calibrate with the team")}</div>
              {fmc.truncated ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)' }}>{t('Yanıt kesildi; tamamlanabilen satırlar gösteriliyor.', 'The reply was cut; showing the rows that completed.')}</div> : null}
              {fmc.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{fmc.giris}</div> : null}
              <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                {(fmc.rows || []).map((r, i) => (
                  <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>
                    <strong>{r.mode}</strong> — {r.effect} · Ş{r.s}/O{r.o}/T{r.d}{rpnOf(r) ? ' · RPN ' + rpnOf(r) : ''}{r.onlem ? ' · ' + t('Önlem: ', 'Measure: ') + r.onlem : ''}
                  </li>
                ))}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <HButton onClick={applyFmeaCoach} style={{ padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Satırları tabloya ekle', 'Add rows to the table')}</HButton>
                <HButton onClick={runFmeaCoach} style={S.ghostBtn} hover={S.ghostHover}>{t('Yeniden öner', 'Suggest again')}</HButton>
                <HButton onClick={() => updC(cc => { delete cc.fmeaCoach; })} style={{ padding: '8px 14px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>{t('Kapat', 'Close')}</HButton>
              </div>
              {fmc.applied ? <div style={{ font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ok-ink)' }}>{t('✓ Eklendi — aşağıdaki tablodan düzenleyebilirsiniz (aynı adlı satırlar atlandı).', '✓ Added — edit in the table below (rows with duplicate names were skipped).')}</div> : null}
              {(fmc.sorular || []).length ? <ul style={{ margin: 0, padding: '0 0 0 18px' }}>{fmc.sorular.map((q, i) => <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{q}</li>)}</ul> : null}
            </div>
          ) : null}
        </div>

        {(c.fmea || []).length ? (
          <div style={{ overflowX: 'auto', margin: '0 0 10px' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 760 }}>
              <thead>
                <tr>
                  {[t('Hata türü', 'Failure mode'), t('Etkisi', 'Effect'), t('Nedeni', 'Cause'), t('Ş', 'S'), 'O', t('T', 'D'), 'RPN', t('Önlem', 'Measure'), ''].map((h, i) => (
                    <th key={i} style={{ padding: '5px 7px', border: '1px solid var(--line)', font: '700 10px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', background: 'var(--surface-2)', textAlign: 'left', letterSpacing: '.4px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.fmea.map((r, i) => {
                  const rpn = rpnOf(r);
                  const rpnStyle = rpn === null ? { color: 'var(--muted)' } : rpn >= 200 ? { color: 'var(--alert)', fontWeight: 700 } : rpn >= 100 ? { color: 'var(--warn-ink)', fontWeight: 700 } : { color: 'var(--ok-ink)', fontWeight: 700 };
                  const sel = k => (
                    <select value={r[k] || ''} onChange={inp('fmea', i, k)} aria-label={t((i + 1) + '. satır ' + k.toUpperCase(), 'Row ' + (i + 1) + ' ' + k.toUpperCase())} style={{ ...S.select, width: 54, padding: '6px 4px' }}>
                      <option value="">—</option>{[1,2,3,4,5,6,7,8,9,10].map(v => <option key={v} value={String(v)}>{v}</option>)}
                    </select>
                  );
                  const inpCell = (k, ph) => (
                    <textarea className="pcx-field-sm" value={r[k] || ''} onChange={inp('fmea', i, k)} placeholder={ph} style={{ ...S.textarea, font: '12px/1.4 Helvetica,Arial,sans-serif', minHeight: 36, width: '100%', boxSizing: 'border-box' }} />
                  );
                  return (
                    <tr key={i}>
                      <td style={{ padding: 4, border: '1px solid var(--line)', minWidth: 150 }}>{inpCell('mode', t('Ne bozulur?', 'What breaks?'))}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)', minWidth: 140 }}>{inpCell('effect', t('Kime/neye, ne olur?', 'To whom/what, and how?'))}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)', minWidth: 140 }}>{inpCell('cause', t('Olası neden', 'Likely cause'))}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)' }}>{sel('s')}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)' }}>{sel('o')}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)' }}>{sel('d')}</td>
                      <td style={{ padding: '4px 8px', border: '1px solid var(--line)', font: '13px Helvetica,Arial,sans-serif', textAlign: 'center', ...rpnStyle }}>{rpn ?? '—'}</td>
                      <td style={{ padding: 4, border: '1px solid var(--line)', minWidth: 160 }}>
                        {inpCell('onlem', t('Önleyici / tespit edici önlem', 'Preventive / detective measure'))}
                        {(r.onlem || '').trim() ? (
                          <button type="button"
                            onClick={() => updC(cc => { cc.actions = cc.actions || []; cc.actions.push({ text: r.onlem, owner: '', due: '', startDate: '', dueDate: '', rcIdx: '', findingIdx: '', successCriteria: '', evidence: '', delayReason: '', etki: '', efor: '', priority: rpn && rpn >= 200 ? 'yuksek' : '', note: 'FMEA: ' + (r.mode || '') }); })}
                            style={{ marginTop: 4, padding: '4px 8px', border: '1px solid var(--pri-border)', borderRadius: 6, background: 'var(--surface)', color: 'var(--pri)', font: '600 10.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                          >{t('Önlemi plana ekle', 'Add measure to plan')}</button>
                        ) : null}
                      </td>
                      <td style={{ padding: 4, border: '1px solid var(--line)' }}><RemoveButton onClick={() => removeC(t('FMEA satırı', 'FMEA row'), cc => cc.fmea.splice(i, 1))} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <AddButton onClick={() => updC(cc => { cc.fmea = cc.fmea || []; cc.fmea.push({ mode: '', effect: '', cause: '', s: '', o: '', d: '', onlem: '' }); })} style={{ flex: 1, minWidth: 160, width: 'auto' }}>{t('+ Satır ekle', '+ Add row')}</AddButton>
          {(c.fmea || []).length > 1 ? (
            <HButton onClick={() => updC(cc => cc.fmea.sort((x, y) => (rpnOf(y) || 0) - (rpnOf(x) || 0)))} style={{ flex: 'none', padding: '10px 14px', border: '1px solid var(--field-border)', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink-3)', font: '600 13px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ background: 'var(--surface-4)' }}>{t("RPN'e göre sırala", 'Sort by RPN')}</HButton>
          ) : null}
        </div>
      </AdvancedSection>

      {/* Kuvvet alanı analizi (Lewin) */}
      <AdvancedSection
        id="s6-forcefield"
        title={t('İleri analiz — Kuvvet Alanı Analizi (Lewin)', 'Advanced — Force Field Analysis (Lewin)')}
        sub={t('Kararı destekleyen itici kuvvetler ile direnç gösterecek kısıtlayıcı kuvvetleri tartın; uygulama planına geçmeden değişimin örgütte neye çarpacağını görün.', 'Weigh the driving forces behind the decision against the restraining ones; see what the change will hit in the organization before moving to the action plan.')}
      >
        <MethodBox margin="0 0 12px">{t("Lewin'in ilkesi: direnci azaltmak, itmeyi artırmaktan genellikle daha etkilidir — kısıtlayıcı kuvvetlere zayıflatma önlemi yazın. Güç: 1 (zayıf) – 5 (çok güçlü).", "Lewin's principle: reducing resistance usually beats pushing harder — write a mitigation for each restraining force. Strength: 1 (weak) – 5 (very strong).")}</MethodBox>

        <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '11px 13px', margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!foc || foc.status === 'error' ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                {t('Rehber; kararınıza göre itici ve kısıtlayıcı kuvvet adayları ve zayıflatma önerileri hazırlayabilir.', 'The coach can draft driving and restraining force candidates with mitigation suggestions for your decision.')}
                {foc && foc.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Taslak hazırlanamadı', 'Could not prepare the draft')}{foc.errMsg ? ' (' + foc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
              </div>
              <HButton onClick={runForceCoach} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Rehberden kuvvet taslağı al', 'Get a force draft from the coach')}</HButton>
            </div>
          ) : null}
          {foc && foc.status === 'busy' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Spinner /><div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('İtici ve kısıtlayıcı kuvvetler çıkarılıyor…', 'Extracting driving and restraining forces…')}</div></div>
          ) : null}
          {foc && foc.status === 'done' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('REHBERİN KUVVET TASLAĞI — hipotezdir, ekiple doğrulayın', "COACH'S FORCE DRAFT — a hypothesis; validate with the team")}</div>
              {foc.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{foc.giris}</div> : null}
              <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                {(foc.itici || []).map((x, i) => <li key={'i' + i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ok-ink)' }}>{t('İtici: ', 'Driving: ')}{x.text} ({x.strength}/5)</li>)}
                {(foc.kisitlayici || []).map((x, i) => <li key={'k' + i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)' }}>{t('Kısıtlayıcı: ', 'Restraining: ')}{x.text} ({x.strength}/5){x.azaltma ? ' · ' + t('Zayıflatma: ', 'Mitigation: ') + x.azaltma : ''}</li>)}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <HButton onClick={applyForceCoach} style={{ padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Kuvvetleri listeye ekle', 'Add forces to the lists')}</HButton>
                <HButton onClick={runForceCoach} style={S.ghostBtn} hover={S.ghostHover}>{t('Yeniden öner', 'Suggest again')}</HButton>
                <HButton onClick={() => updC(cc => { delete cc.forceCoach; })} style={{ padding: '8px 14px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>{t('Kapat', 'Close')}</HButton>
              </div>
              {foc.applied ? <div style={{ font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ok-ink)' }}>{t('✓ Eklendi — aşağıdaki listelerden düzenleyebilirsiniz.', '✓ Added — edit in the lists below.')}</div> : null}
            </div>
          ) : null}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr', gap: 12 }}>
          {[
            { key: 'driving', title: t('İTİCİ KUVVETLER → değişimi destekler', 'DRIVING FORCES → support the change'), ink: 'var(--ok-ink)', border: 'var(--ok-border)', bar: 'var(--ok)' },
            { key: 'restraining', title: t('← KISITLAYICI KUVVETLER direnç gösterir', '← RESTRAINING FORCES resist the change'), ink: 'var(--warn-ink)', border: 'var(--warn-border)', bar: 'var(--warn-ink)' }
          ].map(colDef => {
            const list = (c.forcefield || {})[colDef.key] || [];
            const total = list.reduce((a, x) => a + (parseInt(x.strength, 10) || 0), 0);
            return (
              <div key={colDef.key} style={{ border: '1px solid ' + colDef.border, borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', margin: '0 0 8px' }}>
                  <div style={{ flex: 1, font: '700 10.5px Helvetica,Arial,sans-serif', color: colDef.ink, letterSpacing: '.5px' }}>{colDef.title}</div>
                  <div style={{ font: '700 12px Helvetica,Arial,sans-serif', color: colDef.ink }}>{t('Toplam: ', 'Total: ')}{total}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {list.map((x, i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input className="pcx-field-sm" value={x.text || ''} onChange={inp('forcefield', colDef.key, i, 'text')} placeholder={t('Kuvvet', 'Force')} style={{ ...S.inputSm, flex: 1 }} />
                        <select value={x.strength || ''} onChange={inp('forcefield', colDef.key, i, 'strength')} aria-label={t('Güç (1-5)', 'Strength (1-5)')} style={{ ...S.select, width: 58, flex: 'none' }}>
                          <option value="">—</option>{[1,2,3,4,5].map(v => <option key={v} value={String(v)}>{v}</option>)}
                        </select>
                        <RemoveButton onClick={() => removeC(t('kuvvet', 'force'), cc => cc.forcefield[colDef.key].splice(i, 1))} />
                      </div>
                      <div aria-hidden="true" style={{ height: 5, borderRadius: 3, background: 'var(--line-2)', overflow: 'hidden' }}>
                        <div style={{ width: ((parseInt(x.strength, 10) || 0) * 20) + '%', height: '100%', background: colDef.bar, marginLeft: colDef.key === 'restraining' ? 'auto' : 0 }} />
                      </div>
                      {colDef.key === 'restraining' ? (
                        <input className="pcx-field-sm" value={x.azaltma || ''} onChange={inp('forcefield', colDef.key, i, 'azaltma')} placeholder={t('Bu direnci nasıl zayıflatırsınız?', 'How would you weaken this resistance?')} style={{ ...S.inputSm, font: '11.5px/1.4 Helvetica,Arial,sans-serif' }} />
                      ) : null}
                    </div>
                  ))}
                </div>
                <AddButton onClick={() => updC(cc => { cc.forcefield = cc.forcefield || { driving: [], restraining: [] }; cc.forcefield[colDef.key].push(colDef.key === 'restraining' ? { text: '', strength: '', azaltma: '' } : { text: '', strength: '' }); })} style={{ marginTop: 8 }}>{t('+ Kuvvet ekle', '+ Add force')}</AddButton>
              </div>
            );
          })}
        </div>
        {(() => {
          const d = ((c.forcefield || {}).driving || []).reduce((a, x) => a + (parseInt(x.strength, 10) || 0), 0);
          const r = ((c.forcefield || {}).restraining || []).reduce((a, x) => a + (parseInt(x.strength, 10) || 0), 0);
          if (!d && !r) return null;
          return (
            <div style={{ marginTop: 10, font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: d > r ? 'var(--ok-ink)' : d < r ? 'var(--warn-ink)' : 'var(--ink-3)' }}>
              {d > r
                ? t('İtici kuvvetler önde (' + d + ' / ' + r + ') — yine de en güçlü direnci zayıflatmadan başlamayın.', 'Driving forces lead (' + d + ' vs ' + r + ') — still, do not start before weakening the strongest resistance.')
                : d < r
                  ? t('Kısıtlayıcı kuvvetler önde (' + r + ' / ' + d + ') — bu plan bu haliyle dirence çarpar; önce zayıflatma önlemlerini plana ekleyin.', 'Restraining forces lead (' + r + ' vs ' + d + ') — as is, this plan will hit resistance; add the mitigations to the plan first.')
                  : t('Kuvvetler dengede (' + d + ' / ' + r + ') — küçük bir direnç artışı planı durdurabilir.', 'Forces are balanced (' + d + ' vs ' + r + ') — a small rise in resistance could stall the plan.')}
            </div>
          );
        })()}
      </AdvancedSection>
    </div>
  );
}
