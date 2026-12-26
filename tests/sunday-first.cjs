const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function check(file){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const els=new Map(),el=()=>({children:[],dataset:{},attributes:{},value:'',classList:{add(){},remove(){},toggle(){}},style:{},
    replaceChildren(...xs){this.children=xs},append(...xs){this.children.push(...xs)},setAttribute(k,v){this.attributes[k]=v}});
  const $=id=>{if(!els.has(id))els.set(id,el());return els.get(id)};
  const c=vm.createContext({window:{addEventListener(){}},document:{createElement:el,getElementById:$,querySelectorAll:()=>[]},
    localStorage:{getItem(){return null}},crypto:require('node:crypto').webcrypto,URL,setInterval(){},navigator:{onLine:true}});
  const run=code=>vm.runInContext(code,c);
  run(html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\n  start\(\);\s*$/,''));
  const wd=d=>new Date(d+'T12:00Z').getUTCDay();
  for(const [date,first,last] of [
    ['2026-02-15','2026-02-01','2026-02-28'], // exactly four weeks
    ['2026-03-08','2026-03-01','2026-04-04'], // Sunday start, DST
    ['2026-08-31','2026-07-26','2026-09-05'], // six weeks
    ['2028-02-29','2028-01-30','2028-03-04'], // leap day
    ['2027-01-01','2026-12-27','2027-02-06']]){
    const p=c.calendarPeriod(date,'month');
    assert.equal(p.from,first);assert.equal(p.to,last);
    assert.equal(new Set(p.days).size,p.days.length);
    p.days.forEach((day,i)=>assert.equal(wd(day),i%7));
  }
  for(const date of ['2026-12-27','2026-12-28','2027-01-02']){
    const p=c.calendarPeriod(date,'week');
    assert.equal(p.from,'2026-12-27');assert.equal(p.to,'2027-01-02');
    assert.equal(c.calendarPeriod(date,'day').days[0],date);
    assert.equal(c.calendarPeriod(date,'three').days[0],date);
  }
  run("connected=true;data={members:[]};calendarAnchor=selected='2026-12-26';displayPrefs.view='month';syncCalendar=()=>{};renderCalendar();");
  assert.deepEqual($('calWeekdays').children.map(t=>t.textContent),['Sun','Mon','Tue','Wed','Thu','Fri','Sat']);
  const labels=()=>$('days').children.map(x=>x.attributes['aria-label']);
  assert.match(labels()[0],/^Sunday, November 29/);assert.match(labels().at(-1),/^Saturday, January 2/);
  const sample=[{title:'Dinner',date:'2026-12-26',lastDate:'2026-12-26'},{title:'Trip',date:'2026-12-26',lastDate:'2026-12-27'}];
  assert.deepEqual(c.eventsInDay('2026-12-26',sample).map(e=>e.title),['Dinner','Trip']);
  assert.deepEqual(c.eventsInDay('2026-12-27',sample).map(e=>e.title),['Trip']);
  run("displayPrefs.view='week';renderCalendar()");
  assert.match(labels()[0],/^Sunday, December 20/);assert.match(labels()[6],/^Saturday, December 26/);
  $('calNext').onclick();
  assert.match(labels()[0],/^Sunday, December 27/);assert.match(labels()[6],/^Saturday, January 2/);
  $('calPrev').onclick();assert.match(labels()[0],/^Sunday, December 20/);
  console.log('PASS: Sunday grids and headings, month boundaries, events, leap day and week navigation: '+file);
}
check('apps-script/Index.html');
if(fs.existsSync(path.join(__dirname,'../docs/demo.html')))check('docs/demo.html');
