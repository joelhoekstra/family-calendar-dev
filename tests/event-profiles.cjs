// Exercise the real dialog, cards and profile filters in both dashboard variants.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), assert=require('node:assert/strict');
function check(file){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const els=new Map(),el=()=>({children:[],dataset:{},attributes:{},textContent:'',value:'',
    classList:{add(){},toggle(){}},replaceChildren(...xs){this.children=xs},append(...xs){this.children.push(...xs)},
    setAttribute(k,v){this.attributes[k]=v},showModal(){this.open=true},close(){this.open=false},
    focus(){},select(){},style:{}});
  const $=id=>{if(!els.has(id))els.set(id,el());return els.get(id)};
  const c=vm.createContext({window:{addEventListener(){}},document:{getElementById:$,createElement:el,querySelectorAll:()=>[]},
    crypto:require('node:crypto').webcrypto,URL,localStorage:{getItem:()=>null},setInterval(){}});
  const run=src=>vm.runInContext(src,c);
  run(html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\n  start\(\);\s*$/,''));
  const members=[{id:'a',name:'Alex',photoId:'p'},{id:'b',name:'Sam'}],image='data:image/jpeg;base64,AA==';
  c.fixture={members};
  run("data=fixture;connected=true;key='demo';memberPhotos.set('p','"+image+"');");
  const choices=()=>$('eventPeople').children,pressed=()=>choices().map(b=>b.attributes['aria-pressed']);
  c.openEvent();assert.equal($('eventPeopleField').hidden,false);
  assert.deepEqual(pressed(),['true','false','false']);
  assert.equal(choices()[1].children[0].children[0].src,image);
  assert.equal(choices()[2].children[0].textContent,'S');
  assert.ok(choices().every(b=>b.type==='button'));
  choices()[2].onclick();choices()[1].onclick();
  assert.deepEqual(pressed(),['false','true','true']);
  $('eventTitle').value='Practice';$('eventDescription').value='Bring water';
  const payload=c.eventPayload();assert.deepEqual([...payload.memberIds],['a','b']);
  const saved=c.demoEvent(payload,'demo-event','req');
  const row=c.calendarEventRow(saved,payload.date),label=row.children[1].children.at(-1);
  assert.equal(label.children.at(-1).textContent,'Alex, Sam');
  assert.equal(label.children[0].children[0].src,image);
  assert.equal(c.sameEvent(saved,payload),true);assert.equal(c.sameEvent({...saved,memberIds:[]},payload),false);
  c.eventBusy(true);assert.equal($('eventPeopleField').disabled,true);c.eventBusy(false);
  choices()[0].onclick();assert.deepEqual([...c.eventPayload().memberIds],[]);
  c.openEvent(saved);assert.deepEqual(pressed(),['false','true','true']);
  choices()[2].onclick();assert.deepEqual([...c.eventPayload().memberIds],['a']);
  choices()[1].onclick();assert.deepEqual(pressed(),['true','false','false']);
  c.openEvent({...saved,memberIds:undefined});assert.deepEqual(pressed(),['true','false','false']);
  c.openEvent({...saved,profilesUnavailable:true});assert.equal($('eventPeopleField').disabled,true);
  assert.equal('memberIds' in c.eventPayload(),false);
  c.openEvent({...saved,editable:false,sourceId:'work',memberId:'b',sourceName:'Work'});
  assert.equal($('eventPeopleField').disabled,true);assert.equal(choices().length,1);
  assert.equal(choices()[0].attributes['aria-label'],'Sam');assert.equal(choices()[0].disabled,true);
  c.openEvent();assert.deepEqual(pressed(),['true','false','false']);
  const list=[{title:'Shared'},{title:'Team',memberIds:['a','b']},{title:'Sam',memberIds:['b']},
    {title:'Work',sourceId:'office',memberId:'a'},{title:'Other',sourceId:'other',memberId:''}];
  assert.deepEqual(c.visibleCalendarEvents(list,'member:a').map(e=>e.title),['Shared','Team','Work']);
  assert.deepEqual(c.visibleCalendarEvents(list,'member:b').map(e=>e.title),['Shared','Team','Sam']);
  assert.equal(c.visibleCalendarEvents(list,'').length,5);
  c.renderCalendarFilter();assert.equal($('calendarFilterRow').hidden,false);
  assert.deepEqual($('calendarFilter').children.map(o=>o.value),['','member:a','member:b']);
  c.fixture.members=[];c.openEvent();assert.equal($('eventPeopleField').hidden,true);
  console.log('PASS: '+file+' — event picker, profile photos, sharing, edit, clear, re-open, read-only events and filters');
}
for(const file of ['apps-script/Index.html','docs/demo.html'])check(file);
