const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/);
assert.ok(core, 'Expected core script');
const { N, defs, range, makePair, matrix, metrics, preference, strength, fmt, analysis, validate, mergePairs } =
  new Function(core[1] + '\nreturn {N,defs,range,makePair,matrix,metrics,preference,strength,fmt,analysis,validate,mergePairs}')();

function near(actual, expected, context = '') {
  if (expected === null) assert.equal(actual, null, context);
  else assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10,
    context + ': expected ' + expected + ', got ' + actual);
}
const ratio = (x, y) => y ? x/y : null;
const envelope = (...pairs) => ({schemaVersion:1,pairs});
const vote = (id, preference, initial = false, date = '2026-01-01T00:00:00Z') =>
  ({id,date,preference,initial,confidence:'',comment:''});
function fixture(id='p') {
  const fact = Array.from({length:30}, (_,i)=>+(i<10));
  return {id, createdAt:'2026-01-01T00:00:00Z',name:'fixture',notes:'',
    climate:.3,fact,forecasts:[
      fact.map((_,i)=>+(i<8 || (i>=10&&i<14))),
      fact.map((_,i)=>+(i<6 || i===10))
    ],decisions:[]};
}

test('reference fixture: all 13 scores and both matrices', () => {
  const p=fixture(), [a,b]=p.forecasts.map(f=>matrix(p.fact,f));
  assert.deepEqual(a,{tp:8,fp:4,fn:2,tn:16});
  assert.deepEqual(b,{tp:6,fp:1,fn:4,tn:19});
  assert.deepEqual(defs.map(([k])=>fmt(metrics(a,.3)[k])),
    ['0.80','0.73','0.75','0.40','0.57','0.60','0.65','0.57','0.58','0.67','0.80','1.20','0.33']);
  assert.deepEqual(defs.map(([k])=>fmt(metrics(b,.3)[k])),
    ['0.83','0.71','0.66','0.42','0.59','0.55','0.57','0.55','0.61','0.86','0.60','0.70','0.14']);
});

test('exhaustive 5,456 matrices: independent formulas, undefined values and identities', () => {
  assert.equal(N,30);
  let count=0;
  for(let tp=0;tp<=N;tp++) for(let fp=0;fp<=N-tp;fp++) for(let fn=0;fn<=N-tp-fp;fn++){
    const tn=N-tp-fp-fn, o=tp+fn, p=tp+fp;
    const m={tp,fp,fn,tn}, c=[tp,fp,fn,tn].join('/');
    // Expected chance agreement from marginal probabilities.
    const expected=(o*p+(N-o)*(N-p))/N;
    const chanceHits=o*p/N;
    for(const climate of [.0001,.1,.3,.5,.9,.9999]){
      const s=metrics(m,climate);
      const expectedScores={
        accuracy:(tp+tn)/N,
        f1:ratio(2*tp,o+p),
        f15:ratio(3.25*tp,2.25*o+p),
        ets:ratio(tp-chanceHits,o+p-tp-chanceHits),
        hss:ratio(tp+tn-expected,N-expected),
        pss:o&&o<N ? tp/o+(tn/(N-o))-1:null,
        gss:tp/N/climate+tn/N/(1-climate)-1,
        csi:ratio(tp,o+p-tp),
        mcc:ratio(N*tp-o*p,Math.sqrt(o*p*(N-o)*(N-p))),
        precision:ratio(tp,p),recall:ratio(tp,o),bias:ratio(p,o),far:ratio(fp,p)
      };
      for(const [key,value] of Object.entries(expectedScores)) near(s[key],value,c+' '+key+' climate='+climate);
      if(s.ets!==null) near(s.hss,2*s.ets/(1+s.ets),c+' ETS/HSS');
      if(s.csi!==null) near(s.f1,2*s.csi/(1+s.csi),c+' F1/CSI');
    }
    if(o>0&&o<N) near(metrics(m,o/N).gss,metrics(m,.3).pss,c+' GSS/PSS');
    count++;
  }
  assert.equal(count,5456);
});

test('every feasible generation configuration preserves exact counts for both forecasts', () => {
  let count=0;
  for(let o=0;o<=30;o++) for(let p=0;p<=30;p++){
    const lo=Math.max(0,o+p-30), hi=Math.min(o,p);
    assert.deepEqual(range(o,p),[lo,hi]);
    for(let t=lo;t<=hi;t++){
      const pair=makePair(.3,o,p,t,30-p,o-t);
      assert.equal(pair.fact.length,30);
      assert.ok(pair.fact.every(v=>v===0||v===1));
      assert.equal(pair.fact.reduce((a,b)=>a+b,0),o);
      for(const [i,expected] of [[0,{tp:t,fp:p-t,fn:o-t,tn:30-o-p+t}],
        [1,{tp:o-t,fp:30-p-o+t,fn:t,tn:p-t}]]){
        assert.equal(pair.forecasts[i].length,30);
        assert.ok(pair.forecasts[i].every(v=>v===0||v===1));
        assert.deepEqual(matrix(pair.fact,pair.forecasts[i]),expected);
      }
      count++;
    }
  }
  assert.equal(count,5456);
});

test('degenerate events, extreme climate, and metric preference', () => {
  const dry=metrics({tp:0,fp:0,fn:0,tn:30},.3);
  assert.equal(dry.accuracy,1);
  for(const k of ['f1','f15','ets','hss','pss','csi','mcc','precision','recall','bias','far']) assert.equal(dry[k],null,k);
  near(dry.gss,.3/.7);
  const wet=metrics({tp:30,fp:0,fn:0,tn:0},.1);
  near(wet.gss,9);
  for(const k of ['ets','hss','pss','mcc']) assert.equal(wet[k],null,k);
  assert.equal(preference('accuracy',.501,.504,true),'equal');
  assert.equal(preference('accuracy',.501,.504,false),'second');
  assert.equal(preference('accuracy',.8,null),null);
  assert.equal(preference('far',.1,.2),'first');
  assert.equal(preference('bias',.8,1.2),'equal');
  assert.equal(preference('bias',.9,1.2),'first');
  assert.equal(preference('ets',-.2,-.1),'second');
  assert.equal(strength('accuracy',.50,.51),1);
  assert.equal(strength('accuracy',.20,.50),10);
  assert.equal(strength('bias',.8,1.1),10);
  assert.equal(fmt(null),'N/A');
});

test('validation rejects invalid schema, vectors, climate, timestamps, IDs and votes', () => {
  const p=fixture();
  assert.deepEqual(validate(envelope(p)),[p]);
  assert.throws(()=>validate({schemaVersion:2,pairs:[p]}));
  assert.throws(()=>validate(envelope(p,p)));
  for(const mutate of [
    q=>q.fact.pop(),q=>q.fact[0]=true,q=>q.forecasts.pop(),
    q=>q.climate=0,q=>q.climate=1,q=>q.climate=NaN,
    q=>q.createdAt='not a date',q=>q.id='',
    q=>q.decisions=[vote('v','wrong',true)],
    q=>q.decisions=[vote('v','first')],
    q=>q.decisions=[vote('v','first',true),vote('v','second')],
    q=>q.decisions=[vote('a','first',true),vote('b','second',true)],
    q=>q.decisions=[{...vote('a','first',true),confidence:'unknown'}]
  ]){
    const q=JSON.parse(JSON.stringify(p)); mutate(q);
    assert.throws(()=>validate(envelope(q)));
  }
  const q=fixture();q.decisions=[vote('late','second',false,'2026-01-03'),vote('early','first',true)];
  assert.deepEqual(validate(envelope(q))[0].decisions.map(x=>x.id),['early','late']);
});

test('import merge is idempotent, adds votes, retains canonical data and skips conflicts', () => {
  const p=fixture(); p.decisions=[vote('a','first',true)];
  const q=JSON.parse(JSON.stringify(p));q.decisions.push(vote('b','second',false,'2026-01-02'));
  q.name='different';
  const original=JSON.stringify(p);
  const merged=mergePairs([p],[q]);
  assert.equal(merged.merged,1);
  assert.equal(merged.pairs[0].name,p.name);
  assert.equal(merged.pairs[0].decisions.length,2);
  assert.equal(JSON.stringify(p),original);
  assert.equal(mergePairs(merged.pairs,[q]).merged,0);
  assert.equal(mergePairs(merged.pairs,[q]).conflicts,0);
  assert.equal(mergePairs([p],[fixture('new')]).added,1);
  const changed={...q,climate:.4};
  assert.equal(mergePairs([p],[changed]).conflicts,1);
  const conflict={...q,decisions:[vote('a','second',true),vote('c','equal',true)]};
  const result=mergePairs([p],[conflict]);
  assert.equal(result.conflicts,2);
  assert.deepEqual(result.pairs,[p]);
});

test('agreement: per-pair, per-decision, unique plurality, equal, undefined and rounding', () => {
  const a=fixture('a'), b=fixture('b');
  a.decisions=[vote('1','second',true)];
  b.decisions=[vote('2','second',true),vote('3','first'),vote('4','equal')];
  const s=analysis([a,b],'accuracy',true);
  near(s.pair,2/3);near(s.decision,.5);near(s.majority,1);
  assert.equal(s.n,2);assert.equal(s.d,4);assert.equal(s.majorityN,1);
  const dry=fixture('dry');dry.fact=Array(30).fill(0);dry.forecasts=[dry.fact.slice(),dry.fact.slice()];
  dry.decisions=[vote('5','equal',true)];
  near(analysis([dry],'accuracy',true).pair,1);
  assert.equal(analysis([dry],'pss',true).n,0);
  assert.equal(analysis([dry],'pss',true).pair,null);
  assert.equal(analysis([a,b,dry],'pss',true).n,2);
  assert.equal(analysis([],'accuracy',false).decision,null);
});
