import React from 'react';
import { useStore } from '../lib/store.jsx';
import { Card, MethodBox, HButton, Spinner, S } from '../ui/primitives.jsx';

/** Adım 7 (devam) — Kararın sınanması: şeytanın avukatı ve pre-mortem. Karar yazılınca görünür. */
export default function Step7Challenge() {
  const { c, updC, inp, runPremortem, runRedTeam, applyRedTeam, t } = useStore();
  const pm = c.premortem;
  const rt = c.redTeam;
  const pmIdle = !pm || pm.status === 'idle' || pm.status === 'error';
  const hasDecision = (c.decision.choice || '').trim().length > 0;

  return (
    <div>

      {/* Şeytanın avukatı — kararı en güçlü itirazlarla sına */}
      {hasDecision ? (
        <Card>
          <div style={{ ...S.cardTitle, margin: '0 0 4px' }}>{t('Şeytanın Avukatı — Kararımı Çürüt', "Devil's Advocate — Refute My Decision")}</div>
          <div style={S.cardSub}>{t('Kararı savunmak kolay; asıl test, en sert itiraza dayanıp dayanmadığı. İtirazları yanıtlamadan kararı kesinleştirmeyin.', 'Defending a decision is easy; the real test is whether it survives the harshest objection. Do not finalize the decision before answering the objections.')}</div>
          <MethodBox margin="0 0 14px">{t('Tersine düşünme (inversion): rehber kasıtlı olarak karşı tarafa geçer ve kararınızı vaka verinizdeki boşluklara dayanarak çürütmeye çalışır. Ayakta kalan karar güçlenmiş karardır; ayakta kalamayan kararı uygulamadan öğrenmiş olursunuz.', 'Inversion: the coach deliberately switches sides and tries to refute your decision using the gaps in your case data. A decision that survives comes out stronger; one that does not, you learn about before implementing it.')}</MethodBox>

          <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!rt || rt.status === 'idle' || rt.status === 'error' ? (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                  {t('Rehber; zayıf kanıtlı kök nedenlere, matris duyarlılığına ve es geçilen noktalara dayanarak kararınıza karşı en güçlü 3-4 itirazı kurar.', 'The coach builds the 3-4 strongest objections to your decision from weakly-evidenced root causes, matrix sensitivity and overlooked points.')}
                  {rt && rt.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('İtirazlar üretilemedi', 'Could not generate the objections')}{rt.errMsg ? ' (' + rt.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
                </div>
                <HButton onClick={runRedTeam} style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ background: 'var(--pri-hover)' }}>{t('⚔ Kararımı çürüt', '⚔ Refute my decision')}</HButton>
              </div>
            ) : null}
            {rt && rt.status === 'busy' ? (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Spinner />
                <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('Karşı taraf hazırlanıyor — kararınızdaki boşluklar aranıyor…', 'The opposition is preparing — searching for gaps in your decision…')}</div>
              </div>
            ) : null}
            {rt && rt.status === 'done' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--pri-soft-ink)', letterSpacing: '.8px' }}>
                  {t('İTİRAZLAR — YZ kasıtlı olarak karşı taraftadır; haklı olup olmadığına siz karar verin', 'OBJECTIONS — the AI is deliberately on the opposing side; you judge whether it is right')}
                  {rt.truncated ? t(' (yanıt kesildi — kurtarılan itirazlar)', ' (reply truncated — salvaged objections)') : ''}
                </div>
                {rt.items.map((it, i) => (
                  <div key={i} style={{ background: 'var(--surface)', border: '1px solid ' + (i === rt.enKritik ? 'var(--alert-border)' : 'var(--pri-border-4)'), borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '0 0 3px' }}>
                      {i === rt.enKritik ? <span style={{ flex: 'none', font: '700 9.5px Helvetica,Arial,sans-serif', letterSpacing: '.5px', color: 'var(--alert)', background: 'var(--alert-soft-2)', border: '1px solid var(--alert-border)', borderRadius: 4, padding: '2px 6px' }}>{t('⚑ EN KRİTİK', '⚑ MOST CRITICAL')}</span> : null}
                      <span style={{ font: '700 12.5px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)' }}>{it.baslik}</span>
                    </div>
                    <div style={{ font: '12px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)' }}>{it.dayanak}</div>
                    {(it.kanit || '').trim() ? <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', marginTop: 3 }}>{t('Çürütmek için gereken kanıt: ', 'Evidence needed to refute: ')}{it.kanit}</div> : null}
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <HButton
                    onClick={applyRedTeam}
                    disabled={rt.applied}
                    style={{ padding: '8px 14px', border: '1px solid ' + (rt.applied ? 'var(--ok-border)' : 'var(--pri)'), borderRadius: 8, background: rt.applied ? 'var(--ok-soft)' : 'var(--pri)', color: rt.applied ? 'var(--ok)' : 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: rt.applied ? 'default' : 'pointer' }}
                    hover={rt.applied ? {} : { background: 'var(--pri-hover)' }}
                  >{rt.applied ? t('Karara bağlandı ✓', 'Attached to the decision ✓') : t('İtirazları karara bağla', 'Attach objections to the decision')}</HButton>
                  <HButton onClick={runRedTeam} style={S.ghostBtn} hover={S.ghostHover}>{t('Yeniden çürüt', 'Refute again')}</HButton>
                  <HButton onClick={() => updC(cc => { delete cc.redTeam; })} style={{ padding: '8px 14px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>{t('Kapat', 'Close')}</HButton>
                </div>
              </div>
            ) : null}
          </div>

          {(c.decision.redTeam || '').trim() ? (
            <div>
              <div style={{ background: 'var(--surface-2)', border: '1px solid var(--line-2)', borderRadius: 8, padding: '10px 13px', margin: '0 0 12px' }}>
                <div style={{ font: '700 10.5px Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 4px' }}>{t('Karara bağlanan itirazlar', 'Objections attached to the decision')}</div>
                <div style={{ font: '12px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)', whiteSpace: 'pre-wrap' }}>{c.decision.redTeam}</div>
              </div>
              <label style={S.label}>{t('İtirazlara yanıtımız', 'Our answer to the objections')}</label>
              <div style={{ font: '11.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)', margin: '0 0 6px' }}>{t('Her itiraza tek tek yanıt verin: haklıysa kararı/planı güncelleyin ve ne değiştirdiğinizi yazın; haksızsa hangi kanıtla çürüttüğünüzü yazın. Yanıt ve itirazlar rapora birlikte girer.', 'Answer each objection one by one: if it is right, update the decision/plan and note what you changed; if not, note the evidence that refutes it. The objections and your answer go into the report together.')}</div>
              <textarea
                className="pcx-field" value={c.decision.redTeamReply || ''} onChange={inp('decision', 'redTeamReply')}
                placeholder={t('İlk itiraz haklı — plana X eklendi. İkinci itiraz Y verisiyle çürütüldü…', 'The first objection is right — X was added to the plan. The second was refuted with data Y…')}
                style={{ ...S.textarea, minHeight: 70, height: 120 }}
              />
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Pre-mortem (Klein) */}
      {hasDecision ? (
        <Card>
          <div style={{ ...S.cardTitle, margin: '0 0 4px' }}>{t('Pre-Mortem — Karar Başarısız Olsaydı?', 'Pre-Mortem — What If the Decision Failed?')}</div>
          <div style={S.cardSub}>{t('Karar verildi; şimdi son savunma hattı. 6 ay sonrasını hayal edin: karar uygulandı ve başarısız oldu. Ne oldu?', 'The decision is made; now the last line of defense. Imagine 6 months from now: the decision was implemented and it failed. What happened?')}</div>
          <MethodBox margin="0 0 14px">{t('Gary Klein\'ın yöntemi — olayı "olabilir" değil ', "Gary Klein's method — imagining the event not as 'could happen' but as ")}<strong>{t('"oldu"', "'it happened'")}</strong>{t(' diye hayal etmek, başarısızlık nedeni tespitini ~%30 artırır ve aşırı güveni ölçülebilir düşürür. Çekinceleri planlama aşamasında konuşulur kılar.', ' increases failure-cause identification by ~30% and measurably lowers overconfidence. It makes reservations speakable at the planning stage.')}</MethodBox>

          <div style={{ background: 'var(--pri-soft-2)', border: '1px solid var(--pri-border)', borderRadius: 8, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pmIdle ? (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ font: '12.5px/1.5 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)', flex: 1, minWidth: 220 }}>
                  {t('Rehber; kararınız, aksiyonlarınız ve kök nedenlerinize bakarak 4-5 olası başarısızlık senaryosu, erken uyarı sinyalleri ve önleyici tedbirler üretir.', 'The coach generates 4-5 possible failure scenarios, early-warning signals and preventive measures from your decision, actions and root causes.')}
                  {pm && pm.status === 'error' ? <span style={{ color: 'var(--alert)' }}> {t('Senaryolar üretilemedi', 'Could not generate the scenarios')}{pm.errMsg ? ' (' + pm.errMsg + ')' : ''}{t(' — tekrar deneyin.', ' — try again.')}</span> : null}
                </div>
                <HButton
                  onClick={runPremortem}
                  style={{ flex: 'none', padding: '8px 14px', border: '1px solid var(--pri)', borderRadius: 8, background: 'var(--pri)', color: 'var(--on-pri)', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer' }}
                  hover={S.primaryHover}
                >{t('⏳ Pre-mortem çalıştır', '⏳ Run pre-mortem')}</HButton>
              </div>
            ) : null}

            {pm && pm.status === 'busy' ? (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <Spinner />
                <div style={{ font: '600 12.5px Helvetica,Arial,sans-serif', color: 'var(--pri-ink)' }}>{t('6 ay sonrası hayal ediliyor — başarısızlık senaryoları yazılıyor…', 'Imagining 6 months ahead — writing the failure scenarios…')}</div>
              </div>
            ) : null}

            {pm && pm.status === 'done' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pm.truncated ? (
                  <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', background: 'var(--warn-soft)', border: '1px solid var(--warn-border)', borderRadius: 6, padding: '7px 10px' }}>
                    {t('Yanıt uzunluk sınırına takıldı; tamamlanabilen ' + pm.items.length + ' senaryo gösteriliyor. Daha fazlası için "Yeniden çalıştır"a basın ya da Ayarlar\'dan analiz derinliğini artırın.', 'The reply hit the length limit; showing the ' + pm.items.length + ' scenario(s) that completed. Press "Run again" for more, or raise the analysis depth in Settings.')}
                  </div>
                ) : null}
                {pm.giris ? <div style={{ font: '12.5px/1.6 Helvetica,Arial,sans-serif', color: 'var(--pri-ink-2)' }}>{pm.giris}</div> : null}
                {(pm.items || []).map((it, i) => (
                  <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--pri-border-4)', borderRadius: 8, padding: '11px 13px' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ font: '700 13px/1.4 Helvetica,Arial,sans-serif', color: 'var(--ink)', margin: '0 0 4px' }}>💥 {it.baslik}</div>
                        <div style={{ font: '12.5px/1.55 Helvetica,Arial,sans-serif', color: 'var(--ink-3)', margin: '0 0 6px' }}>{it.hikaye}</div>
                        {it.sinyal ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--warn-ink)', margin: '0 0 3px' }}><strong>{t('Erken sinyal:', 'Early signal:')}</strong> {it.sinyal}</div> : null}
                        {it.onlem ? <div style={{ font: '12px/1.5 Helvetica,Arial,sans-serif', color: 'var(--ok-ink)' }}><strong>{t('Önleyici tedbir:', 'Preventive measure:')}</strong> {it.onlem}</div> : null}
                      </div>
                      {it.onlem ? (
                        <button
                          onClick={() => updC(cc => {
                            const x = cc.premortem && cc.premortem.items[i];
                            if (!x || x.added) return;
                            cc.actions = cc.actions || [];
                            cc.actions.push({ text: x.onlem, owner: '', due: '', startDate: '', dueDate: '', rcIdx: '', successCriteria: x.sinyal ? t('Erken sinyal izlenir: ', 'Watch the early signal: ') + x.sinyal : '', evidence: '', delayReason: '', etki: '', efor: '', note: t('Pre-mortem tedbiri: ', 'Pre-mortem measure: ') + x.baslik });
                            x.added = true;
                          })}
                          style={{
                            flex: 'none',
                            border: '1px solid ' + (it.added ? 'var(--ok-border)' : 'var(--pri)'),
                            background: it.added ? 'var(--ok-soft)' : 'var(--pri)',
                            color: it.added ? 'var(--ok)' : 'var(--on-pri)',
                            borderRadius: 6, padding: '7px 12px', font: '600 12px Helvetica,Arial,sans-serif', cursor: 'pointer'
                          }}
                        >{it.added ? t('Eklendi ✓', 'Added ✓') : t('Tedbiri plana ekle', 'Add measure to the plan')}</button>
                      ) : null}
                    </div>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 8 }}>
                  <HButton onClick={runPremortem} style={{ padding: '7px 12px', border: '1px solid var(--pri-border)', borderRadius: 7, background: 'var(--surface)', color: 'var(--pri)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={S.ghostHover}>{t('Yeniden çalıştır', 'Run again')}</HButton>
                  <HButton onClick={() => updC(cc => { delete cc.premortem; })} style={{ padding: '7px 12px', border: 'none', background: 'transparent', color: 'var(--muted)', font: '600 11.5px Helvetica,Arial,sans-serif', cursor: 'pointer' }} hover={{ color: 'var(--ink-3)' }}>Kapat</HButton>
                </div>
                <div style={{ font: '11px/1.5 Helvetica,Arial,sans-serif', color: 'var(--muted)' }}>{t('Senaryolar hipotezdir; hangi tedbirin plana gireceğine siz karar verin. Erken sinyalleri Adım 8\'deki izlemeye taşımayı unutmayın.', 'The scenarios are hypotheses; you decide which measures enter the plan. Remember to carry the early signals into the tracking in Step 8.')}</div>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
