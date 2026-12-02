import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forecastProcessCompletion } from '../src/utils/processCompletionForecast.ts';

const hour = 3_600_000;
const origin = Date.parse('2026-11-02T12:00:00Z');
const stamp = hours => new Date(origin + hours * hour).toISOString();
const now = new Date(stamp(100));
const analysisId = 'system-analysis-start';
const active = {
  id: 'active',
  category: 'Distrato Bilateral',
  priority: 'normal',
  openedAt: stamp(50),
  currentStageStartedAt: stamp(96),
  currentStageId: 'review',
};
function peer(index, remaining, overrides = {}) {
  return {
    ...active,
    id: String(index),
    openedAt: stamp(0),
    timers: [{ stageId: 'review', startedAt: stamp(46), endedAt: stamp(50 + remaining) }],
    completionRegistration: { registeredAt: stamp(50 + remaining) },
    ...overrides,
  };
}
const sample = [2, 4, 6, 8, 10].map((duration, i) => peer(i, duration));
const predict = (history, task = active) => forecastProcessCompletion(task, history, now, analysisId);

test('estimates remaining time after the time already spent in the current stage', () => {
  const result = predict(sample);
  assert.equal(result.status, 'forecast');
  assert.equal(result.count, 5);
  assert.equal(result.optimisticAt, Date.parse(stamp(104)));
  assert.equal(result.medianAt, Date.parse(stamp(106)));
  assert.equal(result.conservativeAt, Date.parse(stamp(109)));
});

test('anchors comparisons to elapsed time since the start of conference work', () => {
  const history = [2, 4, 6, 8, 10].map((duration, i) => peer(i, duration, {
    comments: [{ id: analysisId, createdAt: stamp(49) }],
  }));
  const result = predict(history, { ...active, comments: [{ id: analysisId, createdAt: stamp(98) }] });
  assert.equal(result.status, 'forecast');
  assert.equal(result.milestone, 'Início da conferência');
  assert.equal(result.medianAt, Date.parse(stamp(105)));
});

test('requires enough distinct completed cases with valid comparable stage records', () => {
  const result = predict([
    ...sample.slice(0, 4),
    peer(5, 6, { category: 'Acordo Jurídico' }),
    peer(6, 6, { completionRegistration: undefined }),
    peer(7, 6, { timers: [] }),
    peer(8, 6, { completionRegistration: { registeredAt: stamp(101) } }),
    peer(9, 6, { id: active.id }),
  ]);
  assert.equal(result.status, 'forecast');
  assert.equal(result.count, 5);
  assert.equal(result.preliminary, true);
  assert.match(result.criteria, /Categoria/);
});

test('displays registered completion even when the historical sample is unavailable', () => {
  assert.deepEqual(predict(undefined, {
    ...active, archivedAt: stamp(99), completionRegistration: { registeredAt: stamp(98) },
  }), { status: 'completed', at: Date.parse(stamp(98)) });
  assert.deepEqual(predict(undefined), { status: 'unavailable' });
});

test('recovers stage history and final transition without fabricating a timer or completion',()=>{
  const stages=[{id:'review',name:'Revisão'},{id:'final',name:'Finalizado',isFinal:true}];
  const cases=sample.map(p=>({...p,currentStageId:'final',completionRegistration:undefined,timers:[],
    history:[{timestamp:stamp(46),previousStageName:'Entrada',newStageName:'Revisão'},
    {timestamp:p.completionRegistration.registeredAt,previousStageName:'Revisão',newStageName:'Finalizado'}]}));
  const result=forecastProcessCompletion(active,cases,now,analysisId,stages);
  assert.equal(result.status,'forecast');assert.equal(result.count,5);assert.equal(result.preliminary,false);
  assert.equal(result.medianAt,Date.parse(stamp(106)));
  assert.equal(forecastProcessCompletion(active,cases.map(p=>({...p,history:[]})),now,analysisId,stages).status,'insufficient');
});
test('uses a real preliminary estimate with fewer than five cases and category history without stage timers',()=>{
  const result=predict(sample.slice(0,2));
  assert.equal(result.status,'forecast');assert.equal(result.count,2);assert.equal(result.preliminary,true);
  const category=predict(sample.map(p=>({...p,timers:[]})),{...active,currentStageStartedAt:undefined});
  assert.equal(category.status,'forecast');assert.equal(category.preliminary,true);assert.match(category.criteria,/Categoria/);
});
test('excludes canceled, duplicate and future completion records and does not invent a forecast past all observations',()=>{
  const past={...active,openedAt:stamp(0),currentStageStartedAt:stamp(0)};
  const result=predict([sample[0],{...sample[0],id:'duplicate',processNumber:'123'}, {...sample[0],id:'duplicate2',processNumber:'123'}, {...sample[1],id:'canceled',currentStageId:'stage-12'}],past);
  assert.equal(result.status,'insufficient');assert.equal(result.count,0);assert.equal(result.completedCount,2);
});
