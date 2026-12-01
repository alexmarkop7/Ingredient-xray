const store={};global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]};
global.self=global; require(require('path').resolve(process.argv[2]||'.')+'/profile.js'); const P=global.XRayProfile;
store['xray.profile.v1']=JSON.stringify({allergies:['peanuts','treenuts','milk','eggs','gluten','soy','sesame','fish','shellfish'],sens:['lactose'],customAllergies:['nut','oat'],customSens:[],done:true});
const C=(text,extra)=>P.check(Object.assign({ingredients_text:text},extra||{}),null).map(x=>x.level[0].toUpperCase()+':'+x.text).join(' | ')||'none';
const cases=[
['enriched flour, buttermilk, salt',/R:Contains .*buttermilk/],
['pasta, cheeses (cheddar, parmesan)',/R:Contains .*chees/],
['paneer, spinach',/R:Contains paneer/],
['sucre, huile de palme, noisettes, lait écrémé en poudre, blé',/milk|lait/],
['azúcar, leche, cacahuate, trigo',/cacahuate/],
['sugar, cocoa butter. may contain peanuts and tree nuts',/A:May contain peanuts/],
['oat drink (milk-free), salt',/^(?!.*dairy).*/],
['coconut oil, nutmeg',/^none$/],
['chocolate coated raisins, goat',/^none$/],
['roasted nuts, oats',/R:Contains nut.*|.*R:Contains oat/],
['eggplant, tomato',/^none$/],
['almond milk (water, almonds), sea salt',/tree|almond/],
['oat milk, cocoa butter, shea butter',/^(?!.*dairy)(?!.*milk).*/],
['noix de coco, sucre',/^none$/],
['sugar, whey powder. Made in a facility that also processes peanuts.',/A:May contain peanuts/],
['peanuts, salt. may contain milk',/R:Contains peanut/],
['gluten-free oats',/oat/],
['sesame oil, soy sauce (water, soybeans, wheat)',/sesame/],
['huevo, harina de trigo',/huevo/],
['crème fraîche, beurre',/creme|beurre/],
];
let fail=0;for(const [t,re] of cases){const r=C(t);const ok=re.test(r);if(!ok)fail++;console.log((ok?'PASS':'FAIL')+'  '+t+'  =>  '+r)}
console.log(fail?fail+' FAILED':'all passed');
