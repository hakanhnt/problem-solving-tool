import React from 'react';
import { useStore } from '../lib/store.jsx';
import { fmtNum } from '../lib/i18n.js';
import { decisionMatrix } from '../lib/derive.js';
import { Card, CardHead, MethodBox, AddButton, RemoveButton, S, useNarrow } from '../ui/primitives.jsx';

export const questionsFor = t => [
  t('Çözümlere bakmadan önce neye göre seçeceğimi belirledim mi?', 'Did I decide how I will choose before looking at solutions?'),
  t('Kısıtları ve riskleri dikkate alarak karar kriterlerini belirledim mi?', 'Did I set the decision criteria considering constraints and risks?'),
  t('Her kriter ölçülebilir mi — 1, 3 ve 5 puanın ne anlama geldiği yazılı mı?', 'Is every criterion measurable — is it written what a score of 1, 3 and 5 means?'),
  t('Ağırlıklar gerçek önceliklerimi mi yansıtıyor, yoksa gözde çözümümü mü kayırıyor?', 'Do the weights reflect my real priorities, or do they favor my pet solution?')
];

/** Adım 5 — Karar kriterleri: seçeneklere bakmadan önce ölçülebilir seçim ölçütleri. */
export default function Step5Criteria() {
  const { c, updC, inp, fieldHelp, removeC, t, lang } = useStore();
  const aiReady = (c.problem.statement || '').trim().length > 0;
  const M = decisionMatrix(c, lang);
  const narrow = useNarrow();

  return (
    <div>

      {/* Karar kriterleri */}
      <Card>
        <CardHead
          title={t('Karar Kriterleri', 'Decision Criteria')}
          sub={t('Kısıt ve riskleri dikkate alarak kriterleri ve ağırlıklarını belirleyin. Ağırlık toplamı: %' + M.wsum, 'Set the criteria and their weights considering constraints and risks. Weight total: ' + M.wsum + '%')}
          aiReady={aiReady}
          onHelp={() => fieldHelp(t('Karar kriterleri ve ağırlıkları', 'Decision criteria and weights'), c.criteria.map(x => (x.name || '?') + t(' %' + (x.weight || 0), ' ' + (x.weight || 0) + '%')).join(', '))}
          helpTitle={t("YZ'den kriterler için yardım al", 'Get AI help for the criteria')}
        />
        <MethodBox margin="0 0 14px">{t('Karar kriterleri kısıtları ve riskleri yansıtır; ağırlıkları önem sırasına göre, toplam 100 olacak şekilde dağıtın. Puanlamanın öznel kalmaması için her kritere ', 'Decision criteria reflect constraints and risks; distribute the weights by importance so they total 100. To keep scoring objective, write a ')}<strong>{t('1-3-5 puan tanımı', '1-3-5 score definition')}</strong>{t(' yazın: "5" tam olarak neye verilir?', ' for each criterion: what exactly earns a "5"?')}</MethodBox>
        {!M.valid ? (
          <div role="alert" style={{ margin: '0 0 12px', font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--alert)', background: 'var(--alert-soft)', border: '1px solid var(--alert-border)', borderRadius: 8, padding: '9px 12px' }}>
            <strong>{t('Ağırlık toplamı %' + fmtNum(lang, M.wsum), 'Weight total ' + fmtNum(lang, M.wsum) + '%')}</strong> — {M.wDelta > 0 ? fmtNum(lang, M.wDelta) + t(' puan eksik', ' points missing') : fmtNum(lang, -M.wDelta) + t(' puan fazla', ' points over')}. {t('Toplam %100 olana kadar matris puanları ', 'Until the total is 100%, matrix scores count as a ')}<strong>{t('taslak', 'draft')}</strong>{t(' sayılır.', '.')}
          </div>
        ) : (
          <div style={{ margin: '0 0 12px', display: 'inline-block', font: '600 12px Helvetica,Arial,sans-serif', color: 'var(--ok-ink)', background: 'var(--ok-soft)', border: '1px solid var(--ok-border)', borderRadius: 20, padding: '4px 11px' }}>{t('✓ Ağırlık toplamı %100 — matris geçerli', '✓ Weight total 100% — matrix valid')}</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {c.criteria.map((cr, i) => (
            <div key={i} style={{ border: '1px solid var(--line-2)', borderRadius: 8, padding: '10px 12px', background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <textarea
                  className="pcx-field" value={cr.name} onChange={inp('criteria', i, 'name')}
                  placeholder={t('Kriter — örn. Etki, uygulama hızı, maliyet, risk', 'Criterion — e.g. impact, speed of implementation, cost, risk')}
                  aria-label={t('Kriter ' + (i + 1) + ' adı', 'Criterion ' + (i + 1) + ' name')}
                  style={{ ...S.textarea, flex: 1, width: 'auto', minWidth: 180, minHeight: 40 }}
                />
                <input
                  className="pcx-field-sm" type="number" min="0" max="100" value={cr.weight} onChange={inp('criteria', i, 'weight')} placeholder="%"
                  aria-label={t('Kriter ' + (i + 1) + ' ağırlığı (yüzde)', 'Criterion ' + (i + 1) + ' weight (percent)')}
                  style={{ width: 76, boxSizing: 'border-box', padding: '9px 11px', border: '1px solid var(--field-border)', borderRadius: 6, font: '13px/1.45 Helvetica,Arial,sans-serif', color: 'var(--ink)', background: 'var(--surface)', outline: 'none' }}
                />
                <select
                  value={cr.yon || 'yuksek'} onChange={inp('criteria', i, 'yon')}
                  aria-label={t('Kriter ' + (i + 1) + ' yönü', 'Criterion ' + (i + 1) + ' direction')}
                  title={t("Ölçülen özelliğin yönü: 'yüksek iyi' (etki, hız) ya da 'düşük iyi' (maliyet, risk). Her iki durumda da 5 puan en iyi seçeneğe verilir.", "Direction of the measured property: 'higher is better' (impact, speed) or 'lower is better' (cost, risk). In both cases the best option gets 5 points.")}
                  style={{ ...S.select, width: 130, flex: 'none' }}
                >
                  <option value="yuksek">{t('Yüksek iyi', 'Higher is better')}</option>
                  <option value="dusuk">{t('Düşük iyi', 'Lower is better')}</option>
                </select>
                <RemoveButton onClick={() => removeC(t('karar kriteri (matris puanlarıyla)', 'decision criterion (with its matrix scores)'), cc => { cc.criteria.splice(i, 1); cc.scores = {}; })} />
              </div>
              <details open>
                <summary style={{ cursor: 'pointer', font: '600 11.5px Helvetica,Arial,sans-serif', color: 'var(--pri)' }}>
                  {t('Puan tanımları ve kaynak ', 'Score definitions and source ')}{((cr.d1 || '') + (cr.d3 || '') + (cr.d5 || '')).trim() ? '✓' : t('(önerilir — puanlamayı nesnelleştirir)', '(recommended — makes scoring objective)')}
                </summary>
                <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr 1fr', gap: 8, marginTop: 8 }}>
                  {[['d1', t('1 PUAN = zayıf', '1 POINT = weak')], ['d3', t('3 PUAN = orta', '3 POINTS = fair')], ['d5', t('5 PUAN = çok iyi', '5 POINTS = excellent')]].map(([k, lb]) => (
                    <div key={k}>
                      <label style={{ display: 'block', font: '600 10.5px Helvetica,Arial,sans-serif', color: 'var(--muted)', letterSpacing: '.4px', margin: '0 0 4px' }}>{lb}</label>
                      <textarea
                        className="pcx-field-sm" value={cr[k] || ''} onChange={inp('criteria', i, k)}
                        placeholder={t('Bu puan neye verilir?', 'What earns this score?')}
                        style={{ ...S.textarea, font: '12px/1.45 Helvetica,Arial,sans-serif', minHeight: 40 }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 8 }}>
                  <label style={{ display: 'block', font: '600 10.5px Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 4px' }}>{t('Puanlama kaynağı / dayanağı', 'Scoring source / basis')}</label>
                  <input
                    className="pcx-field-sm" value={cr.source || ''} onChange={inp('criteria', i, 'source')}
                    placeholder={t('Puanlar neye dayanıyor? Örn. pilot sonuçları, efor tahmini, uzman görüşü…', 'What are the scores based on? E.g. pilot results, effort estimate, expert opinion…')}
                    style={S.inputSm}
                  />
                </div>
              </details>
            </div>
          ))}
          <AddButton onClick={() => updC(cc => cc.criteria.push({ name: '', weight: '', yon: 'yuksek', d1: '', d3: '', d5: '', source: '' }))}>{t('+ Kriter ekle', '+ Add criterion')}</AddButton>
        </div>
      </Card>
    </div>
  );
}
