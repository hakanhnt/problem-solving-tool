import React from 'react';
import { useStore } from '../lib/store.jsx';
import { preCheckItemsFor } from '../lib/mindcheck.js';
import { decisionMatrix, timingAdvice } from '../lib/derive.js';
import ThinkingCheck from '../components/ThinkingCheck.jsx';
import DecisionChallenge from './Step7Challenge.jsx';
import { Card, CardHead, MethodBox, HButton, Spinner, AdvancedSection, S } from '../ui/primitives.jsx';

export const questionsFor = t => [
  t('Alternatifleri kriterlere göre yarıştırdım mı?', 'Did I race the alternatives against the criteria?'),
  t('Seçtiğim çözüm kök nedeni mi gideriyor, yoksa sadece belirtiyi mi?', 'Does my chosen solution address the root cause, or only the symptom?'),
  t('Bu seçeneği geleceğe bakarak mı, yoksa geçmişteki yatırımı savunmak için mi tutuyorum? (batık maliyet)', 'Am I keeping this option looking to the future, or to defend past investment? (sunk cost)'),
  t('Karar gerekçem, dışarıdan biri okuduğunda neden bu seçeneğin seçildiğini açıklıyor mu?', 'Does my rationale explain to an outsider why this option was chosen?'),
  t('Bu karar uygulanınca sonra ne olacak — ikinci düzey etkilerini düşündüm mü?', 'And then what happens once this decision is implemented — did I think through second-order effects?')
];

/** Adım 7 — Karar: matris, düşünme kontrolü, zamanlama, karar ve gerekçe; ardından kararın sınanması. */
export default function Step7Decision() {
  const { c, updC, inp, fieldHelp, runDecisionCoach, runMatrixCoach, applyMatrixCoach, goStep, t, lang } = useStore();
  const aiReady = (c.problem.statement || '').trim().length > 0;
  const M = decisionMatrix(c, lang);
  const dc = c.decisionCoach;
  const dcIdle = !dc || dc.status === 'idle' || dc.status === 'error';
  const mc = c.matrixCoach;

  return (
    <div>

      {/* Karar matrisi */}
      {c.alternatives.length > 0 && c.criteria.length > 0 ? (
        <Card>
          <CardHead
            title={t('Karar Matrisi', 'Decision Matrix')}
            sub={t('Her alternatifi her kritere göre puanlayın: 0 (zayıf) – 5 (çok iyi). Ağırlıklı toplam otomatik hesaplanır.', 'Score each alternative against each criterion: 0 (weak) – 5 (excellent). The weighted total is computed automatically.')}
            aiReady={aiReady}
            onHelp={() => fieldHelp(t('Karar matrisi puanlaması', 'Decision matrix scoring'), JSON.stringify(c.scores))}
            helpTitle={t("YZ'den puanlama için yardım al", 'Get AI help with scoring')}
          />
          <MethodBox margin="0 0 14px">{t('Ağırlıklı puanlama matrisi alternatifleri nesnel biçimde karşılaştırır; ama matris karar vermez, akıl yürütmenize girdi sağlar. Puanlar 1 (zayıf) – 5 (çok iyi); "düşük iyi" kriterlerde de en iyi seçenek 5 alır.', "The weighted scoring matrix compares alternatives objectively; but the matrix does not decide — it feeds your reasoning. Scores are 1 (weak) – 5 (excellent); on 'lower is better' criteria the best option still gets 5.")}</MethodBox>

          {/* Rehberden puan önerileri — önizlenir, boş hücrelere ya da onayla tümüne aktarılır */}
          {aiReady ? (
            <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {!mc || mc.status === 'error' ? (
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                    {t('Rehber; alternatiflerinize, kriter tanımlarınıza ve yönlerine göre her hücre için gerekçeli bir puan taslağı hazırlayabilir. Aktarımdan sonra tüm hücreler elle değiştirilebilir.', 'The coach can draft a justified score for every cell based on your alternatives, criterion definitions and directions. After applying, every cell stays editable.')}
                    {mc && mc.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Öneri hazırlanamadı', 'Could not prepare the suggestion')}{mc.errMsg ? ' (' + mc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
                  </div>
                  <HButton onClick={runMatrixCoach} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.primaryHover}>{t('Rehberden puan önerisi al', 'Get score suggestions from the coach')}</HButton>
                </div>
              ) : null}

              {mc && mc.status === 'busy' ? (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <Spinner />
                  <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Her hücre için gerekçeli puanlar hazırlanıyor…', 'Preparing justified scores for every cell…')}</div>
                </div>
              ) : null}

              {mc && mc.status === 'done' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('REHBERİN PUAN TASLAĞI — hipotezdir, gerekçeleri sorgulayın', "COACH'S SCORE DRAFT — a hypothesis; challenge the rationales")}</div>
                  {mc.truncated ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)' }}>{t('Yanıt uzunluk sınırına takıldı; tamamlanabilen hücreler gösteriliyor.', 'The reply hit the length limit; showing the cells that completed.')}</div> : null}
                  {mc.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{mc.giris}</div> : null}
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ borderCollapse: 'collapse', background: 'var(--surface)', borderRadius: 6 }}>
                      <thead>
                        <tr>
                          <th style={{ padding: '5px 9px', border: '1px solid var(--line)', font: '700 11px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)', background: 'var(--pri-soft)', textAlign: 'left' }}>{t('Alternatif', 'Alternative')}</th>
                          {M.head.map((h, i) => <th key={i} style={{ padding: '5px 9px', border: '1px solid var(--line)', font: '700 11px/1.35 Helvetica,Arial,sans-serif', color: 'var(--pri-ink)', background: 'var(--pri-soft)', textAlign: 'center' }}>{h.name}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {c.alternatives.map((al, ai) => (
                          <tr key={ai}>
                            <td style={{ padding: '5px 9px', border: '1px solid var(--line)', font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ink)', whiteSpace: 'nowrap' }}>A{ai + 1}</td>
                            {c.criteria.map((cr, ci) => {
                              const cell = (mc.cells || []).find(x => x.ai === ai && x.ci === ci);
                              return (
                                <td key={ci} title={cell ? cell.gerekce : ''} style={{ padding: '5px 9px', border: '1px solid var(--line)', font: '700 13px Helvetica,Arial,sans-serif', color: cell ? 'var(--pri)' : 'var(--muted)', textAlign: 'center', cursor: cell && cell.gerekce ? 'help' : 'default' }}>
                                  {cell ? cell.puan : '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <details>
                    <summary style={{ cursor: 'pointer', font: '600 11.5px Helvetica,Arial,sans-serif', color: 'var(--pri)' }}>{t('Hücre gerekçeleri', 'Cell rationales')} ({(mc.cells || []).length})</summary>
                    <ul style={{ margin: '6px 0 0', padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {(mc.cells || []).map((x, i) => (
                        <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>
                          <strong>A{x.ai + 1} · {(M.head[x.ci] || {}).name || 'K' + (x.ci + 1)} → {x.puan}</strong>{x.gerekce ? ' — ' + x.gerekce : ''}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <HButton
                      onClick={() => applyMatrixCoach('empty')}
                      style={{ padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                      hover={S.primaryHover}
                    >{t('Boş hücrelere aktar', 'Apply to empty cells')}</HButton>
                    <HButton
                      onClick={() => { if (confirm(t('Önerilen puanlar matristeki MEVCUT puanların üzerine yazılacak. Devam edilsin mi?', 'The suggested scores will OVERWRITE the existing scores in the matrix. Continue?'))) applyMatrixCoach('all'); }}
                      style={{ padding: '8px 14px', border: '1px solid var(--warn-border)', borderRadius: 8, background: 'var(--warn-soft)', color: 'var(--warn-ink)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                      hover={{ background: 'var(--warn-soft-2)' }}
                    >{t('Tümünü değiştir', 'Replace all')}</HButton>
                    <HButton onClick={runMatrixCoach} style={{ padding: '8px 14px', border: '1px solid var(--pri-border)', borderRadius: 8, background: 'var(--surface)', color: 'var(--pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.ghostHover}>Yeniden öner</HButton>
                    <HButton onClick={() => updC(cc => { delete cc.matrixCoach; })} style={{ padding: '8px 14px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>Kapat</HButton>
                  </div>
                  {mc.applied ? <div style={{ font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ok-ink)' }}>{t('✓ Aktarıldı — aşağıdaki matristen istediğiniz hücreyi elle değiştirebilirsiniz.', '✓ Applied — you can still edit any cell in the matrix below.')}</div> : null}
                  {(mc.sorular || []).length ? (
                    <ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {mc.sorular.map((q, i) => <li key={i} style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{q}</li>)}
                    </ul>
                  ) : null}
                  <div style={{ font: '11px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>{t('Puanlar gerekçeleriyle birlikte bir taslaktır — matris karar vermez; gerekçesi zayıf hücreleri kendi verinizle düzeltin.', 'The scores and their rationales are a draft — the matrix does not decide; fix weakly-justified cells with your own data.')}</div>
                </div>
              ) : null}
            </div>
          ) : null}
          {!M.valid ? (
            <div role="alert" style={{ margin: '0 0 12px', font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--alert)', background: 'var(--alert-soft)', border: '1px solid var(--alert-border)', borderRadius: 8, padding: '9px 12px' }}>
              <strong>{t('⚠ Puanlar geçersiz:', '⚠ Scores are invalid:')}</strong> {t('Kriter ağırlıkları toplamı %' + String(M.wsum).replace('.', ','), 'Criterion weights sum to ' + String(M.wsum) + '%')} — {M.wDelta > 0 ? t(String(M.wDelta).replace('.', ',') + ' puan eksik', String(M.wDelta) + ' points missing') : t(String(-M.wDelta).replace('.', ',') + ' puan fazla', String(-M.wDelta) + ' points over')}. {t('Aşağıdaki toplamlar yalnızca ön izlemedir; karara dayanak yapmayın.', 'The totals below are a preview only; do not base the decision on them.')}
            </div>
          ) : null}
          <div style={{ overflowX: 'auto' }}>
            <div style={{ display: 'flex', gap: 8, margin: '0 0 8px', minWidth: 560 }}>
              <div style={{ flex: 1, minWidth: 140, font: '700 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>{t('Alternatif', 'Alternative')}</div>
              {M.head.map((mh, i) => {
                const cr = c.criteria[i] || {};
                const tip = [mh.name, mh.yon === 'dusuk' ? t('(düşük iyi)', '(lower is better)') : t('(yüksek iyi)', '(higher is better)'), cr.d1 ? '1 = ' + cr.d1 : '', cr.d3 ? '3 = ' + cr.d3 : '', cr.d5 ? '5 = ' + cr.d5 : '', cr.source ? t('Kaynak: ', 'Source: ') + cr.source : ''].filter(Boolean).join('\n');
                return (
                  <div key={i} title={tip} style={{ flex: '1 1 72px', minWidth: 72, maxWidth: 104, font: '700 11px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>
                    {mh.name}<br />{lang === 'en' ? mh.weight + '%' : '%' + mh.weight}
                    <span style={{ font: '400 10px Helvetica,Arial,sans-serif', color: 'var(--muted)' }}> · {mh.yon === 'dusuk' ? t('düşük iyi', 'lower is better') : t('yüksek iyi', 'higher is better')}</span>
                  </div>
                );
              })}
              <div style={{ width: 56, flex: 'none', font: '700 11px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', textAlign: 'right' }}>{t('PUAN', 'SCORE')}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 560 }}>
              {M.rows.map(mr => (
                <div key={mr.n} style={{ display: 'flex', gap: 8, alignItems: 'center', borderTop: '1px solid var(--line-4)', paddingTop: 8 }}>
                  <div style={{ flex: 1, minWidth: 140, font: '13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}><strong>A{mr.n}</strong> · {mr.name}</div>
                  {mr.cells.map((cell, ci) => (
                    <input
                      key={cell.key} className="pcx-field-sm" type="number" min="0" max="5" value={cell.value}
                      aria-label={'A' + mr.n + ' — ' + ((M.head[ci] || {}).name || t('kriter', 'criterion')) + t(' puanı (0-5)', ' score (0-5)')}
                      onChange={e => { const v = e.target.value; updC(cc => { cc.scores[cell.key] = v; }); }}
                      style={{ flex: '1 1 72px', minWidth: 72, maxWidth: 104, boxSizing: 'border-box', padding: '8px 9px', border: '1px solid var(--field-border)', borderRadius: 6, font: '13px Helvetica,Arial,sans-serif', color: 'var(--ink)', background: 'var(--surface)', outline: 'none' }}
                    />
                  ))}
                  <div style={{ width: 56, flex: 'none', font: '700 15px Helvetica,Arial,sans-serif', color: M.valid ? 'var(--pri)' : 'var(--muted)', textAlign: 'right' }}>{mr.total}</div>
                </div>
              ))}
            </div>
          </div>
          {M.best ? (
            <div style={{ marginTop: 14, background: M.valid ? 'var(--ok-soft)' : 'var(--surface-2)', border: '1px solid ' + (M.valid ? 'var(--ok-border)' : 'var(--line-2)'), borderRadius: 8, padding: '12px 14px', font: '13px/1.6 Helvetica,Arial,sans-serif', color: M.valid ? 'var(--ok-ink)' : 'var(--ink-3)' }}>
              <div><strong>{M.valid ? t('Matris önerisi', 'Matrix suggestion') : t('Taslak sonuç', 'Draft result')}:</strong> {t('En yüksek ağırlıklı puan ' + M.best.total + ' ile', 'Highest weighted score ' + M.best.total + ':')} <strong>A{M.best.n} — {M.best.name}</strong></div>
              {M.second ? (
                <div style={{ marginTop: 4 }}>
                  {t('İkinci: ', 'Runner-up: ')}A{M.second.n} ({M.second.total}) · {t('Fark: ' + String(M.lead).replace('.', ',') + ' puan', 'Lead: ' + String(M.lead) + ' points')}
                  {M.lead !== null && M.lead < 0.3 ? <strong>{t(' — fark çok küçük, matris tek başına ayırt etmiyor; niteliksel değerlendirme yapın.', ' — the lead is very small; the matrix alone does not discriminate — do a qualitative assessment.')}</strong> : null}
                </div>
              ) : null}
              {M.influential ? <div style={{ marginTop: 4 }}>{t('Sonucu en çok belirleyen kriter: ', 'Most decisive criterion: ')}<strong>{M.influential.name}</strong> {t('(üstünlüğe katkısı ' + String(M.influential.contrib).replace('.', ',') + ' puan)', '(contributes ' + String(M.influential.contrib) + ' points to the lead)')}</div> : null}
              {M.sensitivity.length ? (
                <div style={{ marginTop: 4, color: 'var(--warn-ink)' }}>
                  <strong>{t('Hassasiyet:', 'Sensitivity:')}</strong> {M.sensitivity.map(s => t('"' + s.name + '" kriteri çıkarılırsa kazanan ' + s.newWinner + ' olur', 'removing "' + s.name + '" makes ' + s.newWinner + ' the winner')).join('; ')}. {t('Sonuç bu kriterlere duyarlı — ağırlıkları gerçekten böyle mi?', 'The result is sensitive to these criteria — are the weights really right?')}
                </div>
              ) : M.valid && M.second ? (
                <div style={{ marginTop: 4, color: 'var(--muted)' }}>{t('Hassasiyet: Hiçbir kriteri çıkarmak kazananı değiştirmiyor — sonuç sağlam görünüyor.', 'Sensitivity: removing no single criterion changes the winner — the result looks robust.')}</div>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : (
        <Card>
          <CardHead
            title={t('Karar Matrisi', 'Decision Matrix')}
            sub={t('Matris, kriterler ve çözüm seçenekleri girilince açılır.', 'The matrix opens once criteria and solution options are entered.')}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {c.criteria.length === 0 ? <HButton onClick={() => goStep(5)} style={S.ghostBtn} hover={S.ghostHover}>{t('← Adım 5: Karar kriterlerini tanımla', '← Step 5: Define decision criteria')}</HButton> : null}
            {c.alternatives.length === 0 ? <HButton onClick={() => goStep(6)} style={S.ghostBtn} hover={S.ghostHover}>{t('← Adım 6: Çözüm seçeneklerini yaz', '← Step 6: Write solution options')}</HButton> : null}
          </div>
        </Card>
      )}

      {/* Karar öncesi düşünme kontrolü — ileri analiz */}
      <AdvancedSection
        id="s6-thinking"
        title={t('İleri analiz — Karar öncesi düşünme kontrolü', 'Advanced — Pre-decision thinking check')}
        sub={t('Kararı yazmadan önce varsayımlarınızı, alternatif açıklamaları ve bedelin kime düşeceğini sorgulayın; bilişsel yanılgı taraması da burada.', 'Before writing the decision, question your assumptions, alternative explanations and who pays the cost; the cognitive-bias scan lives here too.')}
      >
        <ThinkingCheck />
      </AdvancedSection>

      {/* Karar zamanlaması — ASAP/ALAP: kararın NE ZAMAN verileceği de bir karardır */}
      <Card>
        <CardHead
          title={t('Karar zamanlaması', 'Decision timing')}
          sub={t('Doğru kararın bir de doğru zamanı vardır: geri alma bedeline göre hemen verin (ASAP) ya da analiz için geciktirin (ALAP).', 'The right decision also has a right time: decide now (ASAP) or delay for analysis (ALAP), depending on the cost of reversal.')}
        />
        <MethodBox>{t('Eylem ilkeleri: geri alması ucuz kararı HEMEN verin; geri alması pahalı kararı fırsat penceresi kapanana dek analizle geciktirin; yeterli bilgiye ulaştığınızı gösteren işaret gerçekleştiğinde bilgi toplamayı BIRAKIN ve uygulayın.', 'Action principles: decide a cheaply reversible decision NOW; delay an expensive-to-reverse decision with analysis until the opportunity window closes; STOP gathering information and act once your enough-information signal fires.')}</MethodBox>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ flex: 'none', font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>{t('Bu kararı geri almanın bedeli:', 'Cost of reversing this decision:')}</span>
            <select
              className="pcx-field" value={(c.timing || {}).reversal || ''}
              onChange={e => updC(cc => { cc.timing = cc.timing || { reversal: '', window: '', stopSignal: '' }; cc.timing.reversal = e.target.value; })}
              style={{ ...S.select, flex: '1 1 220px', font: '13px Helvetica,Arial,sans-serif' }}
            >
              <option value="">{t('— seçin —', '— select —')}</option>
              <option value="dusuk">{t('Düşük — kolayca geri alınır / küçük test', 'Low — easily reversed / small test')}</option>
              <option value="orta">{t('Orta — geri almak zahmetli ama mümkün', 'Moderate — reversal is costly but possible')}</option>
              <option value="yuksek">{t('Yüksek — geri dönüşü yok ya da çok pahalı', 'High — irreversible or very expensive to undo')}</option>
            </select>
          </label>
          {(() => {
            const adv = timingAdvice(c.timing, lang);
            if (!adv) return null;
            const tone = adv.key === 'asap' ? ['var(--ok-soft)', 'var(--ok-border)', 'var(--ok-ink)'] : adv.key === 'alap' ? ['var(--warn-soft)', 'var(--warn-border)', 'var(--warn-ink)'] : ['var(--pri-soft)', 'var(--pri-border-5)', 'var(--pri-ink)'];
            return (
              <div style={{ background: tone[0], border: '1px solid ' + tone[1], borderRadius: 8, padding: '10px 13px' }}>
                <div style={{ font: '700 12px Helvetica,Arial,sans-serif', color: tone[2] }}>{adv.label}</div>
                <div style={{ font: '12px/1.55 Helvetica,Arial,sans-serif', color: tone[2], marginTop: 3 }}>{adv.text}</div>
              </div>
            );
          })()}
          <label style={{ display: 'block' }}>
            <span style={{ display: 'block', font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Fırsat penceresi / son karar tarihi', 'Opportunity window / decision deadline')}</span>
            <input
              className="pcx-field" value={(c.timing || {}).window || ''}
              onChange={e => updC(cc => { cc.timing = cc.timing || { reversal: '', window: '', stopSignal: '' }; cc.timing.window = e.target.value; })}
              placeholder={t('Örn: sipariş penceresi 15 Eylül\'de kapanıyor — o güne kadar karar verilmeli', 'E.g., the order window closes on 15 Sept — decide by then')}
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 11px', border: '1px solid var(--field-border)', borderRadius: 6, font: '13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)', background: 'var(--surface)', outline: 'none' }}
            />
          </label>
          <label style={{ display: 'block' }}>
            <span style={{ display: 'block', font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 4px' }}>{t('Durma işareti — hangi bilgiye ulaşınca karar verilecek?', 'Stop signal — what information will trigger the decision?')}</span>
            <input
              className="pcx-field" value={(c.timing || {}).stopSignal || ''}
              onChange={e => updC(cc => { cc.timing = cc.timing || { reversal: '', window: '', stopSignal: '' }; cc.timing.stopSignal = e.target.value; })}
              placeholder={t('Örn: pilot sonucu alındığında ya da iki teklif karşılaştırıldığında bilgi toplamayı bırak', 'E.g., stop gathering information once the pilot result is in or two quotes are compared')}
              style={{ width: '100%', boxSizing: 'border-box', padding: '8px 11px', border: '1px solid var(--field-border)', borderRadius: 6, font: '13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)', background: 'var(--surface)', outline: 'none' }}
            />
          </label>
        </div>
      </Card>

      {/* Karar */}
      <Card>
        <CardHead
          title={t('Karar', 'Decision')}
          sub={t('Akıl yürüterek en doğru çözümü önerin; matris girdidir, karar sizindir.', 'Reason your way to the best solution; the matrix is an input — the decision is yours.')}
          aiReady={aiReady}
          onHelp={() => fieldHelp(t('Karar ve gerekçe', 'Decision and rationale'), (c.decision.choice || '') + t(' | Gerekçe: ', ' | Rationale: ') + (c.decision.rationale || ''))}
          helpTitle={t("YZ'den karar için yardım al", 'Get AI help with the decision')}
        />

        {/* Karar öncesi zihin kontrolü — üç soruya da yanıt verilince işaretlenir */}
        <div data-noprint="1" style={{ background: 'var(--warn-soft)', border: '1px solid var(--warn-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 12px' }}>
          <div style={{ font: '700 12.5px Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', margin: '0 0 8px' }}>
            {t('Karar almadan önce kendinize sorun. Yanıtladığınız soruları işaretleyin.', 'Ask yourself before deciding. Tick each question once you have answered it.')}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {preCheckItemsFor(lang).map(q => {
              const on = !!(c.precheck || {})[q.key];
              return (
                <button
                  key={q.key} type="button"
                  onClick={() => updC(cc => { cc.precheck = cc.precheck || { p1: false, p2: false, p3: false }; cc.precheck[q.key] = !cc.precheck[q.key]; })}
                  aria-pressed={on}
                  style={{ display: 'flex', gap: 10, alignItems: 'flex-start', textAlign: 'left', width: '100%', background: 'var(--surface)', border: '1px solid var(--warn-border-2)', borderRadius: 8, padding: '9px 11px', cursor: 'pointer', font: 'inherit' }}
                >
                  <span aria-hidden="true" style={{ flex: 'none', width: 18, height: 18, borderRadius: 4, border: on ? 'none' : '1px solid var(--field-border)', background: on ? 'var(--pri)' : 'var(--surface)', color: 'var(--on-pri)', font: '700 12px/18px Helvetica,Arial,sans-serif', textAlign: 'center', marginTop: 1 }}>{on ? '✓' : ''}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', font: '600 12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink-2)' }}>{q.soru}</span>
                    <span style={{ display: 'block', font: '11px/1.4 Helvetica,Arial,sans-serif', color: 'var(--muted)', marginTop: 2 }}>{q.not}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <MethodBox>{t('Kararı kök nedenle ilişkilendirin — seçilen çözüm kök nedeni gidermiyorsa belirti tedavisidir. Gerekçenizde kısıt ve riskleri nasıl karşıladığınızı yazın.', 'Tie the decision to the root cause — if the chosen solution does not eliminate the root cause, it is symptom treatment. In your rationale, explain how you handle constraints and risks.')}</MethodBox>

        <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {dcIdle ? (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                {t('Rehber; alternatiflerinize, kriterlerinize ve matris puanlarınıza bakarak size bir karar önerisi hazırlayabilir.', 'The coach can draft a decision suggestion from your alternatives, criteria and matrix scores.')}
                {dc && dc.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Öneri hazırlanamadı', 'Could not prepare the suggestion')}{dc.errMsg ? ' (' + dc.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
              </div>
              <HButton onClick={runDecisionCoach} style={{ flex: 'none', ...S.ghostBtn, border: '1px solid var(--pri)', background: 'var(--pri)', color: 'var(--on-pri)' }} hover={S.primaryHover}>{t('Rehberden karar önerisi al', 'Get a decision suggestion from the coach')}</HButton>
            </div>
          ) : null}
          {dc && dc.status === 'busy' ? (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Spinner />
              <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Rehber çalışıyor — alternatifleriniz ve matris puanlarınız değerlendiriliyor…', 'The coach is working — evaluating your alternatives and matrix scores…')}</div>
            </div>
          ) : null}
          {dc && dc.status === 'done' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>{t('REHBERİN KARAR ÖNERİSİ', "COACH'S DECISION SUGGESTION")}</div>
              <div style={{ font: '600 13px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}>{dc.choice}</div>
              <div style={{ font: '12.5px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>{dc.rationale}</div>
              {(dc.secondOrder || '').trim() ? (
                <div style={{ font: '12px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>
                  <strong>{t('İkinci basamak: ', 'Second order: ')}</strong>{dc.secondOrder}
                </div>
              ) : null}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <HButton
                  onClick={() => updC(cc => { if (!cc.decisionCoach) return; cc.decision.choice = cc.decisionCoach.choice; cc.decision.rationale = cc.decisionCoach.rationale; if ((cc.decisionCoach.secondOrder || '').trim() && !(cc.decision.secondOrder || '').trim()) cc.decision.secondOrder = cc.decisionCoach.secondOrder; })}
                  style={{ padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                  hover={S.primaryHover}
                >{t('Karar alanlarına aktar', 'Apply to decision fields')}</HButton>
                <HButton onClick={runDecisionCoach} style={S.ghostBtn} hover={S.ghostHover}>Yeniden öner</HButton>
                <HButton
                  onClick={() => updC(cc => { delete cc.decisionCoach; })}
                  style={{ padding: '8px 14px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                  hover={{ color: 'var(--ink-3)' }}
                >Kapat</HButton>
              </div>
              <div style={{ font: '11px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>{t('Öneri bir girdidir; karar sizindir. Aktardıktan sonra kendi akıl yürütmenizle düzenleyin.', 'The suggestion is an input; the decision is yours. After applying, edit it with your own reasoning.')}</div>
            </div>
          ) : null}
        </div>

        <label style={S.label}>{t('Kararınız / önerdiğiniz çözüm', 'Your decision / proposed solution')}</label>
        <textarea
          className="pcx-field" value={c.decision.choice} onChange={inp('decision', 'choice')}
          style={{ ...S.textarea, font: '14px/1.45 Helvetica,Arial,sans-serif', minHeight: 52, height: 122, margin: '0 0 12px' }}
        />
        <label style={S.label}>{t('Gerekçe (akıl yürütme)', 'Rationale (reasoning)')}</label>
        <textarea
          className="pcx-field" value={c.decision.rationale} onChange={inp('decision', 'rationale')}
          placeholder={t('Bu karar kök nedeni nasıl gideriyor? Hangi kısıt ve riskleri nasıl karşılıyor?', 'How does this decision eliminate the root cause? How does it handle constraints and risks?')}
          style={{ ...S.textarea, minHeight: 76, height: 376, margin: '0 0 12px' }}
        />

        {/* İkinci basamak düşünme (Munger/Parrish) */}
        <label style={S.label}>{t('Ve sonra ne olacak? — ikinci basamak etkileri', 'And then what? — second-order effects')}</label>
        <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 6px' }}>{t('Karar uygulanınca kimler/hangi süreçler etkilenir; çözümün kendisi hangi yeni problemi doğurabilir? İki basamak ileriyi yazın.', 'Once implemented, who and which processes are affected; what new problem might the solution itself create? Think two steps ahead.')}</div>
        <textarea
          className="pcx-field" value={c.decision.secondOrder || ''} onChange={inp('decision', 'secondOrder')}
          placeholder={t('Örn: zorunlu kontrol operasyonu yavaşlatır → yoğun dönemde bypass baskısı doğar → loglama ve istisna akışı gerekir.', 'E.g., the mandatory check slows operations → bypass pressure builds in peak season → logging and an exception flow are needed.')}
          style={{ ...S.textarea, minHeight: 60, height: 96, margin: '0 0 12px' }}
        />

        {/* Dış görünüm / referans sınıfı (Kahneman) */}
        <label style={S.label}>{t('Dış görünüm — benzer girişimler gerçekte nasıl sonuçlandı?', 'Outside view — how did similar initiatives actually turn out?')}</label>
        <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 6px' }}>{t('Planlama yanılgısının panzehiri: kendi planınıza değil, benzer girişimlerin gerçek sonuçlarına bakın (kurum içi geçmiş, sektör deneyimi, yukarıdaki Benzer Vakalar paneli). Termin ve etki beklentinizi buna göre düzeltin.', "The antidote to the planning fallacy: look at the actual outcomes of similar initiatives (internal history, industry experience, the Similar Cases panel above), not at your own plan. Adjust your deadline and impact expectations accordingly.")}</div>
        <textarea
          className="pcx-field" value={c.decision.outsideView || ''} onChange={inp('decision', 'outsideView')}
          placeholder={t('Örn: önceki sistem geçişimiz plandan 2 kat uzun sürdü — bu yüzden hedefi ara teslimatlara böldük.', 'E.g., our previous system migration took twice as long as planned — so we split the target into interim deliveries.')}
          style={{ ...S.textarea, minHeight: 60, height: 96 }}
        />
      </Card>

      <DecisionChallenge />
    </div>
  );
}
