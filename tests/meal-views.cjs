// Exercise the actual client code and click handlers without a Google account or network.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../apps-script/Index.html'),'utf8');
const elements=new Map(),saved=new Map(),timers=[];
const el=()=>({
  children:[],dataset:{},attributes:{},classList:{add(){}},textContent:'',value:'',disabled:false,hidden:false,
  append(...xs){this.children.push(...xs);},replaceChildren(...xs){this.children=xs;},
  setAttribute(k,v){this.attributes[k]=v;},showModal(){this.open=true;},close(){this.open=false;}
});
const $=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id);};
class Clock extends Date{static now(){return this.ms;} constructor(...args){super(...(args.length?args:[Clock.ms]));}}
Clock.ms=Date.parse('2026-12-26T17:00:00Z'); // Saturday in Ontario, crosses Sunday in three-day mode.
const c=vm.createContext({
  window:{addEventListener(){}},document:{createElement:el,getElementById:$,querySelectorAll:()=>[]},navigator:{onLine:true},
  setInterval(fn,ms){timers.push({fn,ms});},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
  Date:Clock,crypto:require('node:crypto').webcrypto,URL
});
const run=code=>vm.runInContext(code,c);
run(html.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\n  start\(\);\s*$/,''));
const pending=()=>run('Promise.all([...mealPending.values()])');
const dates=()=>$('mealSummary').children.map(d=>d.dataset.date);
const rows=i=>$('mealSummary').children[i].children[1].children;
const titles=i=>rows(i).filter(b=>b.className==='meal-summary-row').map(b=>b.children[1].textContent);
const api=c.rpc,reads=[];
const selectDay=d=>c.chooseCalendarDate(d);
(async()=>{
  assert.equal(c.layoutPrefs('{"view":"month","mealView":"month"}').mealView,'day');
  run("connected=true;key='demo';data={};renderCalendar=()=>{};syncCalendar=()=>true;");
  c.rpc=(name,...args)=>{if(name==='getMeals')reads.push(args[1]);return api(name,...args);};
  for(const [d,slot,name] of [['2026-12-26','dinner','Chili'],['2026-12-26','breakfast','Oats'],['2026-12-28','lunch','Wraps']]){
    await api('saveMeal','demo',d,slot,name,'','','');
  }
  c.showMealPeriod();await pending();
  assert.deepEqual(dates(),['2026-12-26']);assert.deepEqual(titles(0),['Oats','Chili']);
  assert.equal($('mealViewDay').attributes['aria-pressed'],'true');
  selectDay('2027-02-17');c.setCalendarView('month');c.navigateCalendar(1);
  assert.deepEqual(dates(),['2026-12-26']);assert.deepEqual(reads,['2026-12-20']);
  const calendar=run('[selected,calendarAnchor,displayPrefs.view].join()');
  $('mealViewThree').onclick();await pending();
  assert.deepEqual(dates(),['2026-12-26','2026-12-27','2026-12-28']);
  assert.deepEqual(reads,['2026-12-20','2026-12-20','2026-12-27']);
  assert.deepEqual(titles(2),['Wraps']);assert.equal(rows(1)[0].className,'meal-empty-day');
  await rows(2)[0].onclick();
  assert.equal($('mealDatePicker').value,'2026-12-28');assert.equal($('mealTitle').value,'Wraps');
  $('mealTitle').value='Soup';await $('mealEditForm').onsubmit({preventDefault(){}});
  assert.deepEqual(titles(2),['Soup']);$('mealPlannerClose').onclick();
  await rows(1)[0].onclick();assert.equal($('mealDatePicker').value,'2026-12-27');$('mealPlannerClose').onclick();
  $('mealNext').onclick();await pending();assert.deepEqual(dates(),['2026-12-29','2026-12-30','2026-12-31']);
  $('mealNext').onclick();await pending();assert.equal(dates()[0],'2027-01-01');
  $('mealJumpToday').onclick();await pending();assert.equal(dates()[0],'2026-12-26');
  $('mealViewWeek').onclick();await pending();assert.equal(dates().length,7);
  assert.equal(dates()[0],'2026-12-20');assert.equal(dates()[6],'2026-12-26');
  $('mealNext').onclick();await pending();assert.equal(dates()[0],'2026-12-27');assert.equal(dates()[6],'2027-01-02');
  await $('planMeals').onclick();assert.equal($('mealDatePicker').value,'2027-01-02');$('mealPlannerClose').onclick();
  assert.equal(run("layoutPrefs(readStorage(layoutKey)).mealView"),'week');
  assert.equal(run('[selected,calendarAnchor,displayPrefs.view].join()'),calendar);
  $('mealViewDay').onclick();await pending();assert.deepEqual(dates(),['2026-12-26']);
  $('mealNext').onclick();await pending();assert.deepEqual(dates(),['2026-12-27']);
  $('mealJumpToday').onclick();await pending();assert.deepEqual(dates(),['2026-12-26']);
  Clock.ms=Date.parse('2026-12-27T05:01:00Z');
  timers.filter(t=>t.ms===15000).forEach(t=>t.fn());await pending();
  assert.deepEqual(dates(),['2026-12-27']);
  run("displayPrefs.sections.Calendar='hidden';displayPrefs.sections.Meals='expanded'");
  c.showMealPeriod('2027-03-13');$('mealViewThree').onclick();await pending();
  assert.deepEqual(dates(),['2027-03-13','2027-03-14','2027-03-15']); // DST
  const previous=c.rpc;
  c.rpc=async(name,...args)=>{if(name==='getMeals'&&args[1]==='2027-04-04')throw new Error('offline');return previous(name,...args);};
  c.showMealPeriod('2027-04-03');await pending();
  assert.equal(rows(0)[0].className,'meal-empty-day');assert.match(rows(1)[0].textContent,/unavailable/);
  c.rpc=previous;c.syncVisibleMeals();await pending();assert.equal(rows(1)[0].className,'meal-empty-day');
  assert.equal(run('[selected,calendarAnchor,displayPrefs.view].join()'),calendar);
  console.log('PASS: independent meal navigation, 1/3/7 days, cross-week loading and retry, editor, view preference, year boundary, midnight and DST');
})().catch(e=>{console.error(e);process.exitCode=1});
