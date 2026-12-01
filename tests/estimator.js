global.self=global; const R=require('path').resolve(process.argv[2]||'.');
const X=require(R+'/estimator.js'), S=require(R+'/score.js');

const run=(name,p,check)=>{let r,s,e;try{r=X.estimate(p);if(r.ok)s=S.score(p,r)}catch(err){e=err.message}
 const sum=r&&r.ok?r.items.reduce((a,i)=>a+i.est,0):null;
 const desc=e?'THROW '+e:!r.ok?'notok '+r.reason:`score ${s.score} ${s.band.name} sum ${sum.toFixed(1)} items ${r.items.map(i=>i.name+':'+i.est.toFixed(1)).join(',').slice(0,90)} warn[${r.warnings.length}] ${r.warnings.map(w=>w.slice(0,40)).join(' / ')}`;
 const ok=check?check({r,s,e,sum}):true; console.log((ok?'PASS ':'FAIL ')+name+' -> '+desc); return ok;};
const sw=()=>[{id:'en:sugar',text:'sugar'},{id:'en:water',text:'water'}];
let f=0;const t=(...a)=>{if(!run(...a))f++};
t('baseline sugar+water no nutr',{ingredients:sw(),nutriments:{}},({s})=>s.score<30);
t('negative sugar must not raise score',{ingredients:sw(),nutriments:{sugars_100g:-50}},({s})=>s.score<30);
t('negative energy',{ingredients:sw(),nutriments:{'energy-kcal_100g':-100,sugars_100g:-40}},({s})=>s.score<30);
t('impossible 500g fat',{ingredients:sw(),nutriments:{fat_100g:500}},({r})=>r.warnings.some(w=>/impossible/.test(w)));
t('string numbers ok',{ingredients:sw(),nutriments:{sugars_100g:'10,5'}},({e})=>!e);
t('null items',{ingredients:[null,{id:'en:sugar',text:'sugar'},undefined],nutriments:{}},({e,r})=>!e&&r.ok);
t('all null items -> text fallback',{ingredients:[null],ingredients_text:'sugar, salt',nutriments:{}},({e,r})=>!e&&r.ok);
t('nutriments null',{ingredients:sw(),nutriments:null},({e})=>!e);
t('stated sum 60 (all fixed)',{ingredients:[{id:'en:sugar',text:'sugar',percent:30},{id:'en:water',text:'water',percent:30}],nutriments:{}},({sum})=>Math.abs(sum-100)<0.6);
t('salt 5% before sugar 60%',{ingredients:[{id:'en:salt',text:'salt',percent:5},{id:'en:sugar',text:'sugar',percent:60}],nutriments:{}},({r})=>r.items[0].est>=r.items[1].est-0.01&&r.warnings.length>0);
t('biscuits-like order conflict',{ingredients:[{id:'en:hazelnut-spread',text:'spread'},{id:'en:cocoa',text:'cocoa',percent:40},{id:'en:wheat-flour',text:'wheat flour',percent:32.5},{id:'en:vegetable-fat',text:'veg fat'},{id:'en:sugar',text:'sugar',percent:8.5},{id:'en:lactose',text:'lactose'}],nutriments:{}},({r})=>r.items.every((it,i)=>i===0||it.est<=r.items[i-1].est+0.01));
t('legit stated %',{ingredients:[{id:'en:tomato',text:'tomato',percent:70},{id:'en:sugar',text:'sugar'},{id:'en:salt',text:'salt',percent:2}],nutriments:{}},({r})=>Math.abs(r.items[0].est-70)<0.01&&r.items[2].est===2);
t('small items any order (<2%) kept',{ingredients:[{id:'en:water',text:'water'},{id:'en:salt',text:'salt',percent:0.5},{id:'en:sugar',text:'sugar',percent:1.5}],nutriments:{}},({r})=>r.items[2].fixed===1.5);
t('unknown ingredients warn',{ingredients:[{id:'',text:'qqq'},{id:'',text:'zzz'}],nutriments:{}},({r})=>r.warnings.some(w=>/recognize/.test(w))&&r.confidence==='Low');
t('2000 ingredients perf',{ingredients:Array.from({length:2000},(_, i)=>({id:'en:x'+i,text:'t'+i})),nutriments:{sugars_100g:20,fat_100g:20,salt_100g:1,proteins_100g:5,carbohydrates_100g:40}},()=>true);
t('empty',{},({r})=>!r.ok);
console.log(f?f+' FAILED':'all passed');
