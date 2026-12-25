// Render both dashboard variants from the actual client script with no Google account.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
function check(file){
  const source=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
  const nodes=new Map(),calls=[];
  const el=()=>({children:[],dataset:{},classList:{add(){}},textContent:'',hidden:false,
    replaceChildren(...items){this.children=items;},append(...items){this.children.push(...items);},setAttribute(){}});
  const $=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
  const ctx=vm.createContext({window:{addEventListener(){}},document:{getElementById:$,createElement:el,querySelectorAll:()=>[]},
    crypto:require('node:crypto').webcrypto,localStorage:{getItem:()=>null},setInterval(){},confirm:()=>true,URL});
  const run=source=>vm.runInContext(source,ctx);
  run(source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/\n  start\(\);\s*$/,''));
  const today=ctx.dateKey(new Date()),tomorrow=ctx.calendarDateShift(today,1);
  const members=[{id:'a',name:'Alex'},{id:'b',name:'Sam'},{id:'c',name:'Riley'}];
  ctx.fixture={name:'Household',members,chores:[
    {id:'a1',title:'Dishes',memberId:'a',done:false,due:today,repeatDays:1,rotation:['a','b']},
    {id:'b1',title:'Laundry',memberId:'b',done:false,due:ctx.calendarDateShift(today,-1)},
    {id:'u1',title:'Bring in the mail',done:false},
    {id:'b2',title:'Sweep',memberId:'b',due:tomorrow,done:false},
    {id:'a2',title:'Feed dog',memberId:'a',done:true,completedById:'a'},
    {id:'b3',title:'Mow lawn',memberId:'a',done:true,completedById:'b'}
  ]};
  ctx.mutate=async(op,args)=>calls.push([op,...args]);
  run('connected=true; data=fixture; render=()=>{renderMembers();renderChores();}; render()');
  const choose=index=>$('memberList').children[index].onclick();
  const titles=box=>$(box).children.map(row=>row.children.at(-1).children[0].textContent);
  for(const index of [0,2,1,3,0]){
    choose(index);
    assert.deepEqual(titles('chores'),['Dishes','Laundry','Bring in the mail']);
    assert.deepEqual(titles('upcomingChoreList'),['Sweep']);
    assert.equal($('progress').textContent,'3 open');
    assert.equal($('completedChoreList').children.length,2);
    assert.equal($('clearCompletedChores').hidden,index===3);
    assert.match($('chores').children[0].children[1].children[1].textContent,/Alex/);
    assert.match($('chores').children[1].children[1].children[1].textContent,/Sam/);
    assert.match($('chores').children[2].children[1].children[1].textContent,/Unassigned/);
  }
  choose(2);
  $('chores').children[0].children[0].onclick(); // Sam is selected, but Alex owns Dishes.
  assert.deepEqual(calls[0],['setChoreDone','a1',true,'a']);
  assert.match($('clearCompletedChores').textContent,/Sam/);
  $('clearCompletedChores').onclick();
  assert.deepEqual(calls[1],['clearCompletedChores','b']);
  choose(0);$('clearCompletedChores').onclick();
  assert.deepEqual(calls[2],['clearCompletedChores','']);
  ctx.fixture.chores=Array.from({length:33},(_,i)=>({title:'Task '+i,done:true,memberId:i%2?'a':'b'}));
  ctx.renderChores();assert.equal($('completedChoreList').children.length,30);
  run('disableActions=()=>{}');$('moreCompletedChores').onclick();choose(2);
  assert.equal($('completedChoreList').children.length,33);
  console.log('PASS: '+file+' — shared chores, totals, upcoming, history, assignees and scoped clear');
}
for(const file of ['apps-script/Index.html','docs/demo.html']) check(file);
