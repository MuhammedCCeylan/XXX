const places={"Start": ["coast", 0, "", ""], "Airlock": ["entry", 1, "", ""], "Notice": ["store", 1, "", ""], "Photo": ["tape", 1, "", ""], "Receiver": ["radio", 1, "", ""], "Channel": ["radio", 1, "signal", "One flash per pulse. Watch for the two pauses."], "Voice": ["radio", 1, "", ""], "Reply": ["entry", 1, "", ""], "Promise": ["entry", 1, "", ""], "Silent": ["entry", 1, "", ""], "Broken Hall": ["junction", 1, "", ""], "Landing": ["lift", 1, "", ""], "Gap": ["junction", 1, "", ""], "Junction": ["junction", 2, "", ""], "Generator": ["engine", 2, "", ""], "Notebook": ["engine", 2, "", ""], "Balance": ["engine", 2, "water", "B holds five. You need to leave one measure of space in it."], "Cutoff": ["entry", 2, "", ""], "Knock": ["flood", 2, "", ""], "Stores": ["store", 2, "", ""], "Cabinet": ["store", 2, "", ""], "Combination": ["store", 2, "code", "The bell comes first on the lock. Match it to the rubbing."], "Keycard": ["store", 2, "", ""], "Tape": ["tape", 2, "", ""], "Splice": ["reel", 2, "tape", "The clock rolls over at midnight. Which voice was still asking for help?"], "Evidence": ["reel", 2, "", ""], "North": ["hall", 2, "", ""], "Patrol": ["bot", 2, "", ""], "Scale": ["bot", 2, "", ""], "Vent": ["entry", 2, "", ""], "Booth": ["radio", 3, "", ""], "Depart": ["lift", 3, "", ""], "Stairs": ["flood", 3, "", ""], "Boat": ["flood", 3, "", ""], "Grate": ["mira", 3, "", ""], "Why": ["mira", 3, "", ""], "Pairs": ["tape", 3, "pairs", "Match the shapes as well as the pitches. The shapes stay up a little longer after a miss."], "Rescue": ["mira", 3, "", ""], "Message": ["reel", 3, "", ""], "Together": ["reel", 3, "", ""], "Date": ["tape", 3, "", ""], "Confession": ["mira", 3, "", ""], "Vault": ["vault", 4, "", ""], "Lift": ["lift", 4, "lift", "The brake uses a move without changing your height. You can use Undo."], "Car": ["shaft", 4, "", ""], "Broadcast": ["tower", 4, "", ""], "Proof": ["tape", 4, "", ""], "Early": ["radio", 4, "", ""], "Late": ["radio", 4, "", ""], "Public": ["radio", 4, "", ""], "Testimony": ["mira", 4, "", ""], "Private": ["tower", 4, "", ""], "Alone": ["empty", 5, "", ""], "Witnesses": ["dawn", 5, "", ""], "Names": ["harbor", 5, "", ""], "Sunday": ["bike", 5, "", ""], "Ferry": ["coast", 1, "", ""], "Collapse": ["junction", 1, "", ""], "Current": ["engine", 2, "", ""], "Charts": ["archive", 2, "", ""], "Plate": ["archive", 2, "", ""], "Reader": ["hall", 2, "reader", "Turn the card so the portrait is visible. Then slide it through the reader."], "Fall": ["bot", 2, "", ""], "Undertow": ["flood", 3, "", ""], "Monitor": ["archive", 3, "", ""], "Shaft": ["vault", 4, "", ""], "Relay": ["tower", 4, "", ""], "ZeroDesk": ["archive", 4, "", ""], "Last": ["tower", 5, "", ""], "Zero": ["archive", 5, "", ""], "Switch": ["engine", 2, "switch", "Leave the pump on and pull the grid lever. If the pump is off, switch it back on first."], "Spare": ["mira", 3, "", ""], "Check": ["archive", 4, "", ""], "Duet": ["radio", 4, "", ""], "Signal": ["archive", 4, "", ""], "Echo": ["bike", 5, "", ""]};
(()=>{
'use strict';
const $=s=>document.querySelector(s),get=k=>engine.state.get(k),story=$('article'),body=document.body;
engine.state.set('config.body.transition.duration','0s');
let here='',scene='',chap=0,kind='',hint='',on=true,ctx,out,drone,wind,noise,timer,sceneSerial=0;
const sections=['Station 09','The call','The crossing','Below the tide','The return','Epilogue'];
const ending=['Alone','Sunday','Names','Witnesses','Last','Zero','Echo'];
const el=(tag,cls,txt)=>{let node=document.createElement(tag);node.className=cls;if(txt!==undefined)node.textContent=txt;return node};
const btn=(label,fn,cls='')=>{let b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const mark='<svg viewBox="0 0 42 32" aria-hidden="true"><path fill="currentColor" d="M0 29 15 3h7L7 29zm11 0L26 3l15 26h-8l-7-13-7 13z"/></svg>';
body.insertAdjacentHTML('afterbegin','<div id="art"></div><div id="mist"></div><div id="shade"></div><div id="rain"></div><div id="top"><div class="brand">'+mark+'<span>North Sound</span><i>09</i></div><nav></nav></div><div id="bottom"></div><dialog aria-labelledby="modalTitle"></dialog>');
let nav=$('#top nav'),modal=$('dialog'),foot=$('#bottom');
const soundButton=btn('',()=>{on=!on;pref.on=on;persist();audio();refreshSound();if(on)tone(480,.2);});
function refreshSound(){
 soundButton.replaceChildren(icon(on?'volume':'muted'));
 compact(soundButton,'Sound',on?'Mute sound':'Enable sound');soundButton.setAttribute('aria-pressed',String(on))
}
function compact(b,label,hint=label){
 b.classList.add('compact');b.setAttribute('aria-label',label);b.dataset.tip=hint;return b
}
function tool(key,label,handler,cls='',hint=label){
 const b=compact(btn('',handler,cls),label,hint);
 b.append(icon(key));return b
}
refreshSound();
const notes=tool('notes','Field notes',journal),menu=tool('menu','Menu',options),gear=tool('gear','Settings',settings);
nav.append(soundButton,notes,gear,menu);
function audio(){
 try{
 if(!ctx&&on){
 ctx=new (window.AudioContext||window.webkitAudioContext)();
 out=ctx.createGain();out.gain.value=.52;out.connect(ctx.destination);
 musicBus=ctx.createGain();weatherBus=ctx.createGain();fxBus=ctx.createGain();for(let bus of [musicBus,weatherBus,fxBus])bus.connect(out);mix();drone=ctx.createGain();drone.gain.value=.044;drone.connect(musicBus);
 for(let f of [55,82.41,110.28,164.81]){let o=ctx.createOscillator();o.frequency.value=f;o.connect(drone);o.start()}
 let lfo=ctx.createOscillator(),amp=ctx.createGain();lfo.frequency.value=.13;amp.gain.value=.016;lfo.connect(amp).connect(drone.gain);lfo.start();
 noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);let d=noise.getChannelData(0);for(let j=0;j<d.length;j++)d[j]=Math.random()*2-1;
 let n=ctx.createBufferSource();n.buffer=noise;n.loop=true;wind=ctx.createBiquadFilter();wind.type='lowpass';wind.frequency.value=410;let bed=ctx.createGain();bed.gain.value=.09;n.connect(wind).connect(bed).connect(weatherBus);n.start();
 setInterval(()=>{if(!on||document.hidden||Date.now()<quietUntil)return;if(['flood','entry','junction','mira'].includes(scene)){let f=540+Math.random()*380;tone(f,.11,.045,0,f*1.56);tone(f*1.27,.2,.024,.12)}else if(scene==='engine'&&!get('powerOff'))tone(82,.64,.12,0,49);else if(scene==='radio')tone(1120,.08,.034)},3700);
 }
 if(!on)stopLine();if(ctx){if(!seaNode)surf();if(ctx.state==='suspended')ctx.resume().catch(()=>{});out.gain.setTargetAtTime(on&&!document.hidden?.52:0,ctx.currentTime,.035);ambience()}
 }catch(e){on=false;refreshSound()}
}
function ambience(){if(!ctx||!wind)return;let t=ctx.currentTime;wind.frequency.setTargetAtTime(({coast:790,engine:get('powerOff')?220:620,flood:850,radio:1600,tape:1250,dawn:530})[scene]||325,t,.48);drone.gain.setTargetAtTime(scene==='dawn'?.018:scene==='engine'&&!get('powerOff')?.08:.039,t,.7)}
function tone(f,len=.15,v=.12,delay=0,end=f,wave='sine',bus=fxBus){
 if(!on||!ctx||!out)return;
 let t=ctx.currentTime+delay,o=ctx.createOscillator(),a=ctx.createGain();o.type=wave;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(v,t+Math.min(len/3,.028));a.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(a).connect(bus);o.start(t);o.stop(t+len+.04)
}
function chime(){[330,494,660].forEach((f,i)=>tone(f,.66,.13,.115*i))}
function effect(){
 if(chap===5){endChords[here].forEach((f,i)=>tone(f,3,.13,i*.46));return}
 if(here==='Cutoff')tone(230,2,.25,0,36,'triangle');
 else if(here==='Knock')[0,.25,.95,1.1,1.25,1.4,1.55].forEach(t=>tone(240,.12,.2,t,93,'triangle'));
 else if(['Rescue','Keycard','Evidence'].includes(here))chime();
 else if(['Lift','Car','Depart','Broadcast'].includes(here)){tone(146,2,.17);tone(220,1.9,.075)}
 else if(['Voice','Receiver','Booth'].includes(here)){tone(740,.23,.09);tone(880,.23,.09,.3)}
 else tone(155,.2,.11,0,54,'triangle')
}
document.addEventListener('click',e=>{if(!restoring&&e.target.closest('passage-link,button')){if(on)audio();if(!e.target.closest('.pairs'))tone(590,.07,.05,0,230)}},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('passage-link'))audio();if(chap&&!atlas.open&&!modal.open&&!showing&&!fatal.includes(here)&&/^[1-9]$/.test(e.key)&&!kind&&!e.altKey&&!e.metaKey&&!e.ctrlKey)story.querySelectorAll('passage-link')[Number(e.key)-1]?.click()});
document.addEventListener('visibilitychange',()=>{if(ctx)out.gain.setTargetAtTime(on&&!document.hidden?.52:0,ctx.currentTime,.08)});
function panel(title,content,buttons=[]){
 modal.classList.remove('artifact','receiver');modal.replaceChildren();let head=el('h2','',title);head.id='modalTitle';modal.append(head);
 for(let [label,txt] of content){if(label)modal.append(el('h3','',label));modal.append(el('p','',txt))}
 modal.append(...buttons,tool('cross','Close',()=>modal.close(),'close'));if(!modal.open)modal.showModal();modal.scrollTop=0;stylePanel(title);
}
function about(){panel('Credits',[['Story & game design','Harvey Rayhanson  /  MTEC 1102'],['Built with','Twine • Chapbook 2.3.1. Original illustrations, synth score, recorded surf and processed radio dialogue.'],['Typography','Barlow Condensed by the Barlow Project Authors. SIL Open Font License 1.1. The full license is embedded in the stylesheet.'],['Controls','Choose a line to act. Number keys 1–9 also select story choices outside puzzles. Press M to open or close the blueprint. The minimap follows you and can be hidden in Settings. Field notes track your discoveries. R opens the radio after contact. E opens the evidence board. Hints adapt to your current move.']],[btn('Sound credits',mediaCredits)])}
const set=(k,v)=>engine.state.set(k,v),copy=x=>JSON.parse(JSON.stringify(x));
set('config.state.autosave',false);
const flags='contact hasKey powerOff hasLog promise paired saved marked witness routeVent crossed left release found plate seal archive trust shared repair duet verified echoRun linked rebroadcast traced'.split(' ');
const fatal=['Collapse','Current','Fall','Undertow','Shaft'];
const cpTitles=['','Entry airlock','Collapsed corridor','North gate','Security crossing','Underground gallery','Rescue lift','Final broadcast'];
const titles=Object.fromEntries(Object.keys(places).map(n=>[n,(engine.story.passageNamed(n)?.source.match(/^# (.*)$/m)||[0,n])[1]]));
const storeKey='NS-09 / Directors Cut / 3.0';
let persistent=engine.state.canSaveToStorage(),db={slots:[null,null,null],auto:null,ends:[],awards:[],chapters:{},memory:null,prefs:{voice:true,music:48,weather:60,fx:75,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,sub:true,radar:true,big:false,on:true}};
try{const old=JSON.parse(localStorage.getItem(storeKey));if(old&&old.slots?.length===3)db={...db,...old,prefs:{...db.prefs,...old.prefs}}}catch{}
let cp=null,beginnings={},resumePuzzle=null,readPuzzle=()=>null,visits=[],journey=[],restoring=false;
const pref=db.prefs;
on=pref.on;refreshSound();
const toast=el('div','toast');toast.setAttribute('role','status');body.append(toast);
let toastTimer;
function flash(msg){toast.textContent=msg;toast.classList.add('up');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('up'),2850)}
function persist(){if(!persistent)return;try{localStorage.setItem(storeKey,JSON.stringify(db))}catch{persistent=false;flash('Storage full • Saves last until this tab closes')}}
function snapshot(){
 return {dc:copy(dc),where:here,values:Object.fromEntries(flags.map(f=>[f,!!get(f)])),date:Date.now(),visits:[...visits],journey:[...journey],puzzle:copy(readPuzzle())}
}
function bundle(){return {at:snapshot(),cp:copy(cp),starts:copy(beginnings)}}
function autosave(){if(!chap||here==='Ferry'||fatal.includes(here)||restoring)return;db.auto=bundle();persist()}
function loadState(s,checkpoint,starts){
 if(!s||!Object.hasOwn(places,s.where))return flash('This save is unavailable.');
 if(modal.open)modal.close();
 endShow();restoring=true;cp=copy(checkpoint);beginnings=copy(starts);visits=[...s.visits];journey=[...(s.journey||[])];
 dc=copy(s.dc||newRoute(false));for(let k of flags)set(k,!!s.values[k]);resumePuzzle=s.puzzle?copy(s.puzzle):null;
 // Replace the timeline so previous choices cannot leak across slots.
 set('trail',['Start',s.where]); 
}
function loadSlot(b){if(b)loadState(b.at,b.cp,b.starts)}
function retry(){if(cp)loadState(cp,cp,beginnings);else go('Airlock')}
function chapterStart(n){let start=beginnings[n];if(start)loadState(start,null,Object.fromEntries(Object.entries(beginnings).filter(([k])=>+k<=n)));else go('Airlock')}
function logAward(key){if(!db.awards.includes(key)){db.awards.push(key);persist();flash('Unlocked  /  '+key)}}
function record(){
 if(!chap){cp=null;beginnings={};visits=[];journey=[];restoring=false;return}
 if(here==='Ferry'){dc=newRoute(nextPlus);nextPlus=false;set('echoRun',dc.plus);cp=null;beginnings={};visits=[];journey=[];return}
 if(fatal.includes(here)){restoring=false;return}
 if(!restoring)stepWorld();
 if(!visits.includes(here))visits.push(here);
 const room=whereIs(here);if(room&&journey.at(-1)!==room)journey.push(room);
 let id={Airlock:1,'Broken Hall':1,Junction:2,Generator:2,North:3,Patrol:4,Booth:4,Stairs:5,Grate:5,Vault:6,Broadcast:7}[here];
 if(id===3&&!(get('hasKey')&&get('powerOff')))id=2;
 if((here==='Junction'||here==='Generator')&&get('hasKey')&&get('powerOff'))id=3;
 const s=snapshot();
 if(chap<5&&!beginnings[chap]){beginnings[chap]=s;db.chapters[chap]={at:s,cp:{...s,id:id||1},starts:copy(beginnings)}}
 if(id){cp={...s,id};if(!restoring)flash('Checkpoint 0'+id+'  /  '+titles[here])}
 if(here==='Evidence')logAward('On the record');
 if(here==='Monitor')logAward('Seven knocks');
 if(here==='Plate')logAward('Below the map');
 if(here==='Rescue')logAward('A hand in the dark');
 if(ending.includes(here)&&!db.ends.includes(here)){db.ends.push(here);if(db.ends.length===7)logAward('All frequencies')}
 if(ending.includes(here))db.memory={end:here,said:get('promise')?'I’ll come down.':get('contact')?'I need to understand first.':'Only the sound of breathing.'};
 restoring=false;autosave();
}
function slots(save=false){
 const list=save?db.slots:[db.auto,...db.slots];
 let rows=list.map((b,i)=>{
 let n=i+(save?1:0),l=n?'Slot 0'+n:'Continue',s=b?.at;
 const act=()=>{
 if(!save)return loadSlot(b);
 const write=()=>{db.slots[n-1]=bundle();persist();modal.close();flash('Slot 0'+n+(persistent?' saved':' saved in this tab'))};
 if(!s)write();else panel('Overwrite slot 0'+n+'?',[['Stored passage',titles[s.where]]],[btn('Overwrite',write),btn('Go back',()=>slots(true))])
 };
 let row=btn('',act,'slot');row.disabled=!s&&!save;
 row.append(el('strong','',l+'   /   '+(s?titles[s.where]:'Empty')),el('small','',s?new Date(s.date).toLocaleString()+'   ·   '+(s.values.hasKey?'Card   ':'')+(s.values.hasLog?'Reel   ':'')+'CP 0'+(b.cp?.id||1):save?'Save this route here':'No saved game'));return row
 });
 panel(save?'Save game':'Load game',[['Local saves',persistent?'Keep using this file in the same browser. Each save includes your inventory, choices and checkpoint.':'Storage is disabled. Your saves last only until this tab closes.']],rows)
}
function gallery(){
 const items=ending.map((n,i)=>['0'+(i+1)+'  /  '+(db.ends.includes(n)?titles[n]:'Unheard'),db.ends.includes(n)?engine.story.passageNamed(n).source.split(/\n\n/).filter(t=>t&&!t.startsWith('[')&&!t.startsWith('#')&&!t.includes('--')).at(-1):['Consider the price of an early departure.','Keep a memory to yourself.','Let a witness speak.','Recover the director’s order.','Wait for the last horn.','Find the hidden room, the reel and a recorded statement.','New Game+ • Trace one signal per deck, then listen between channels in the tower.'][i]]);
 panel('Endings  '+db.ends.length+' / 7',items.concat([['Achievements  '+db.awards.length+' / 5',db.awards.join('  •  ')||'Explore the station to earn your first one.']]))
}
function chapters(){
 const list=[1,2,3,4].map(n=>{let b=btn('0'+n+'  /  '+sections[n]+(db.chapters[n]?'':'   •   Locked'),()=>loadSlot(db.chapters[n]),'slot');b.disabled=!db.chapters[n];return b});
 panel('Chapters',[['Replay','Revisit an unlocked chapter with the inventory you had on arrival. Loading replaces Continue. Manual saves stay intact.']],list)
}
function options(){
 let items=[btn('Save game',()=>slots(true)),btn('Load game',()=>slots()),btn('Settings',settings),btn('Endings',gallery),btn('Chapters',chapters),btn('Credits',about),btn('Main menu',()=>{modal.close();go('Start')})];
 if(fatal.includes(here))items.shift();
 if(cp)items.splice(2,0,btn('Retry checkpoint',()=>panel('Return to checkpoint?',[['Checkpoint 0'+cp.id,titles[cp.where]]],[btn('Return now',retry)])));
 panel('Pause',[[persistent?'Autosave on':'Temporary saves',cp?'Last checkpoint / '+titles[cp.where]:'Keep this tab open.']],items)
}

const aux=el('div','tools'),lens=el('div','lens'),caption=el('div','subtitle'),spot=el('div','inspect'),cut=el('div','cut');
body.append(lens,spot,aux,caption,cut);
let showing=false,filmClock,subtitleClock,lamp=false,lastScene='';
const hotspot={
 Airlock:['Blue fish','On the airlock frame','One fin is longer. The tail points east, toward the cabinet.'],
 Notice:['Crew photo','Personnel • winter rotation','Twelve people. Mira has taken off her glasses. Someone in a yellow coat is reflected in the window.'],
 'Broken Hall':['Rubble','Upper walkway','A floor panel is hanging by a single bolt. The gap below it is clear.'],
 Generator:['Power wheel','Service plate','The wheel turns until both large reservoirs hold four measures.'],
 Stores:['Tape deck','Recording system','The little counter rolls over at midnight. The tape can survive a power cut.'],
 North:['Reader','North gate','A portrait scanner. It needs the orange pass and a dark grid.'],
 Patrol:['Paint mark','Passenger scale','The worn rectangle is exactly the size of a pair of boots.'],
 Booth:['Window','Eleven marks','The last print on the glass is the same size as yours.'],
 Grate:['Radio','Voice print','A man is talking over the noise of falling water. The bucket behind him is nearly full.'],
 Vault:['Cable','Car inspection','Six is the upper limit. The long drop after it has no stop.'],
 Broadcast:['Socket','Auxiliary channel','A crescent-shaped slot. Three small lamps indicate the plate, the tape and the witness statement.'],
 Radio:['Knob','Channel search','Listen for three groups of pulses.']
};
function applyPrefs(){body.classList.toggle('still',!pref.motion);body.classList.toggle('large',pref.big);caption.hidden=!pref.sub;mix();if(!pref.voice)stopLine();syncVisibility()}
function settings(){
 let sliders=['music','weather','fx'].map((k,i)=>{let l=el('label','slider'),s=el('input'),v=el('span');s.type='range';s.min=0;s.max=100;s.value=pref[k];v.textContent=pref[k]+'%';s.oninput=()=>{pref[k]=+s.value;v.textContent=s.value+'%';mix();persist()};s.onchange=()=>tone(420);l.append(['Music','Ambience','Effects'][i],s,v);return l});
 for(let [k,t] of [['voice','Radio voices'],['sub','Sound captions'],['motion','Motion'],['big','Large text'],['radar','Minimap']]){
 let b=btn('',()=>{pref[k]=!pref[k];sync();applyPrefs();persist()});function sync(){b.textContent=t;b.setAttribute('aria-pressed',pref[k])}sync();sliders.push(b)}
 if(document.fullscreenEnabled)sliders.push(btn(document.fullscreenElement?'Exit fullscreen':'Fullscreen',async()=>{modal.close();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{flash('Use your browser’s fullscreen command')}}));
 panel('Settings',[],sliders)
}
function inventory(){
 const items=[['hasKey','Orange pass','Mira Vale','Exit access • Portrait facing up. The card smells faintly of salt.'],['marked','Brass rubbing','Cabinet marks','Wave = 7. Bell = 2. Eye = 5.'],['hasLog','Incident reel','23:58 → 00:07','The director sealed the station at 00:00. The sleeve shows a vent behind the inspection cart.'],['plate','Enamel plate','Station 00','An original reel and a recorded witness are needed at the broadcast socket.'],['saved','Field recorder','An invitation','A bicycle, a gull and a cup hitting the floor.'],['paired','Witness tape','Eli Park','Eleven people on the ferry. One name missing.'],['trust','Time stamp','Monitoring booth','Your promise was recorded before you arrived.']];
 let rows=items.filter(([k])=>get(k)).map(([k,a,b,c])=>btn(a,()=>{panel(a,[[b,c]],[btn('Back to inventory',inventory)]);modal.classList.add('artifact');if(k==='hasLog')playLine('lock');else if(k==='saved')playLine('real');else if(k==='paired')hiss(.48,900,.18)},'slot'));
 panel('Inventory',rows.length?[]:[['','Nothing collected yet.']],rows)
}
function torch(force){
 lamp=force??!lamp;body.classList.toggle('beam',lamp);
 let b=aux.querySelector('.lamp');if(b){b.classList.toggle('active',lamp);b.dataset.tip=lamp?'Switch off':'Flashlight';b.setAttribute('aria-pressed',lamp)}
 if(here==='Junction'&&!get('found')){spot.hidden=!lamp;spot.classList.toggle('hiddenMark',lamp)}
}
document.addEventListener('pointermove',e=>{if(lamp){lens.style.setProperty('--px',e.clientX+'px');lens.style.setProperty('--py',e.clientY+'px')}});
function sceneTools(){
 spot.className='inspect';spot.hidden=false;spot.replaceChildren();aux.replaceChildren();aux.hidden=!chap||chap===5||fatal.includes(here)||here==='Ferry';
 if(aux.hidden){torch(false);return}
 aux.append(tool('bag','Inventory',inventory),tool('light','Flashlight',()=>torch(),'lamp'));
 let n=hotspot[here];
 if(here==='Junction'){
 const mark=btn(get('found')?'Chart room':'Blue fish',()=>{
 if(get('found')){go('Charts');return}
 set('found',true);go('Junction');panel('The false wall',[['Blue pencil','A long fin points to a recessed catch. The pillar swings inward, revealing the chart room. You can now enter from the junction.']])
 },'hot');spot.append(mark)
 }else if(n)spot.append(btn(n[0],()=>panel(n[0],[[n[1],n[2]]]),'hot'));
 torch(false);if(radioReady())aux.append(tool('radio','Radio',receiver,'rx','Radio · R'))
}
function titleMenu(root){
 let start=root.querySelector('passage-link'),row=start.parentElement;
 if(db.auto){
 let resume=btn('Continue',()=>loadSlot(db.auto),'resume');resume.append(el('small','',titles[db.auto.at.where]+'   →'));row.before(resume);
 start.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();panel('New game?',[['Current route','Starting over replaces Continue. Your three manual slots and discoveries are safe.']],[btn('Start new game',()=>{modal.close();go('Ferry')})])},true)
 }
 let list=el('div','coverlinks');list.append(btn('Load game',()=>slots()),btn('Chapters',chapters),btn('Endings',gallery),btn('Credits',about));row.after(list);if(db.ends.length)list.prepend(btn('New Game+',startPlus,'plus'))
}
const reels={
 Ferry:['Little fish… can you hear me?','MISSING   /   MIRA VALE','Six years without a signal.','The Abandoned Facility'], Echo:['A second set of footsteps.','Two bicycles on the pier.','The tide turns.'],
 Alone:['11 passengers','One call unanswered.'],Sunday:['Sunday   /   08:30','A bicycle by the water.'],Names:['Harbor register','Line 12  /  Mira Vale'],Witnesses:['Channel 314','Every boat answers.'],Last:['Final relay','A signal outlasts the storm.'],Zero:['Channel 000','Six years earlier.']
};
function endShow(){clearTimeout(filmClock);if(showing)stopLine();showing=false;body.classList.remove('cinema');cut.replaceChildren();cut.hidden=true;story.inert=false;$('#top').inert=false;aux.inert=false}
function cinema(name){
 if(!pref.motion||!reels[name])return;
 showing=true;cut.hidden=false;body.classList.add('cinema');story.inert=true;$('#top').inert=true;aux.inert=true;
 let lines=reels[name],line=el('div','line'),skip=btn('Skip  ›',endShow,'skip');cut.append(line,skip);let i=0;
 function tick(){if(i>=lines.length){endShow();return}cut.dataset.frame=i;line.replaceChildren(el('small','',name==='Ferry'?['NORTH SOUND   /   02:14','HARBOR OFFICE   •   FILE 12','LAST CONTACT   /   23:58','STATION   09'][i]:'EPILOGUE   /   0'+(ending.indexOf(name)+1)),el('strong','',lines[i++]));tone(name==='Zero'?196:146+i*18,1.8,.075);filmClock=setTimeout(tick,here==='Ferry'?2100:1900)}
 tick();skip.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{if(showing&&e.key==='Escape')endShow()});
function decorate(root,title,tag){
 applyPrefs();sceneTools();let dead=fatal.includes(here);
 body.classList.toggle('dead',dead);body.dataset.room=here;
 if(!chap)titleMenu(root);
 if(dead){
 tag.textContent='Signal lost    /    You died';let box=el('div','recover');
 box.append(btn('Retry checkpoint   /   '+(cp?titles[cp.where]:'Airlock'),retry,'retry'),btn('Load game',()=>slots()),btn('Restart chapter',()=>chapterStart(chap)),btn('Main menu',()=>go('Start')));root.append(box);
 foot.lastChild.textContent='Checkpoint protected'
 }
 if(chap===5){root.append(btn('Endings   /   '+db.ends.length+' of 7',gallery,'collect'))}
 if(lastScene!==chap&&chap>0&&chap<5&&!dead){tag.classList.add('newchapter')}
 lastScene=chap;stage(root);cinema(here);describeSound()
}

// Survey coordinates are local to each deck. The map never moves the player.
const decks=['Station','Gallery','Tower'],rooms={},passageRoom={};
function site(id,d,x,y,name,detail,links=''){
 rooms[id]={id,d,x,y,name,detail};
 for(let p of [id,...links.split('|').filter(Boolean)])passageRoom[p]=id
}
site('Airlock',0,300,348,'Airlock','Outer hatch sealed. Use the receiver to follow the signal.','Notice|Photo|Receiver|Channel|Voice|Reply|Promise|Silent')
site('Broken Hall',0,300,274,'Broken hall','Unstable floor. The low gap leads to the junction.','Gap|Collapse')
site('Landing',0,484,274,'Landing','Service ladder. The hatch above is blocked.')
site('Junction',0,300,200,'Junction','West to the turbine. East to Stores. The north crossing leads to the booth.')
site('Generator',0,112,200,'Turbine','Balance the reservoirs before operating the cutoff. Watch for damaged wiring.','Balance|Notebook|Switch|Cutoff|Knock|Current')
site('Stores',0,488,200,'Stores','The east wing holds a card cabinet and a tape deck.','Cabinet|Combination|Keycard|Tape|Splice|Evidence')
site('Charts',0,112,274,'Charts','A service room concealed behind the central pillar.','Plate')
site('North',0,300,126,'N. gate','The crossing requires a dark grid and an orange crew pass.','Reader')
site('Patrol',0,300,52,'Scale','Moving platform. Wait until the cart docks.','Fall|Scale|Vent')
site('Booth',0,488,52,'Booth','The stairs descend to the gallery. The pier is a one-way departure.','Depart')
site('Stairs',1,110,112,'Stairs','The booth is above. Keep to the landing to avoid the current.','Boat|Undertow')
site('Grate',1,300,112,'Grate','The listening station controls the grate. Three matched pairs or a second key release it.','Why|Pairs')
site('Monitor',1,490,112,'Monitor','A dry monitoring booth beside the grate.')
site('Rescue',1,300,211,'Gallery','A high shelf above the water. The service passage leads to the lift.','Message|Together|Date|Confession|Spare')
site('Vault',1,300,316,'Lift','The rescue lift connects to the broadcast tower. Stay off the cable.','Lift|Shaft')
site('Car',2,110,194,'Lift car','Top of the rescue shaft above the gallery.')
site('Broadcast',2,300,194,'Radio','The harbor channel is open. What you found determines what you can send.','Proof|Early|Late|Public|Private|Testimony|Check|Duet|Signal')
site('Relay',2,490,194,'Relay','Emergency relay. Holding it down means missing the last ferry.')
site('ZeroDesk',2,300,90,'Auxiliary','An original recording and a witness statement complete this circuit.')
const whereIs=p=>passageRoom[p];
const seen=id=>journey.includes(id)||visits.some(v=>whereIs(v)===id);
function visibleRoom(id){
 if(id==='Charts')return !!get('found');
 if(id==='Monitor')return seen(id)||seen('Grate')&&get('promise')&&get('witness');
 if(id==='ZeroDesk')return seen(id)||seen('Broadcast')&&get('plate');
 return true
}
function barrier(id){
 if(id==='North'&&!get('powerOff'))return 'Grid live';
 if(id==='Patrol'&&(!get('powerOff')||!get('hasKey')))return get('powerOff')?'Pass needed':'Grid locked';
 if(id==='Booth'&&!seen('Patrol'))return 'Beyond gate';
 if(id==='Rescue'&&!get('saved'))return 'Grate locked';
 if(id==='Car'&&!get('crossed'))return 'Lift below';
 if(id==='ZeroDesk'&&!(get('paired')&&get('hasLog')))return 'Media needed';
 return ''
}
function risk(id){return ['Broken Hall','Patrol','Stairs','Vault'].includes(id)||id==='Generator'&&!get('powerOff')}
function target(){
 const k=whereIs(here);
 if(k==='Airlock')return ['Voice','Reply','Promise','Silent'].includes(here)?['Broken Hall','Follow the yellow stripe.']:['Airlock','Tune the receiver in the airlock.'];
 if(['Broken Hall','Landing'].includes(k))return ['Junction','Reach the junction through the low gap.'];
 if(['Junction','Generator','Stores','North','Charts'].includes(k)){
 if(!get('hasKey')&&!get('powerOff'))return [k==='Stores'?'Stores':'Generator','Find the pass in Stores and stop the grid at the turbine.'];
 if(!get('powerOff'))return ['Generator','Shut off the grid at the west turbine.'];
 if(!get('hasKey'))return ['Stores','Retrieve the orange pass from Stores.'];
 return ['North','Use the crew pass at the north gate.']}
 if(k==='Patrol')return ['Booth','Reach the counting booth.'];
 if(k==='Booth')return ['Booth','Choose the stairs or the ferry.'];
 if(k==='Car')return ['Broadcast','Step into the broadcast room.'];
 if(['Stairs','Grate','Monitor'].includes(k))return ['Grate','Reach Eli through the listening station.'];
 if(['Rescue','Vault'].includes(k))return ['Vault','Bring the rescue lift down.'];
 return ['Broadcast','Decide what to send from the tower.']
}
const loot=()=>[['Landing','Brass rubbing',visits.includes('Landing')],['Stores','Brass rubbing',visits.includes('Cabinet')],['Stores','Orange pass',get('hasKey')],['Stores','Incident reel',get('hasLog')],['Charts','Enamel plate',get('plate')],['Monitor','Time stamp',get('trust')],['Rescue','Field recorder',get('saved')],['Rescue','Statement',get('paired')]].filter(x=>x[2]);
const radar=el('div','radar'),openChart=btn('',mapPanel,'chartOpen');radar.append(openChart);
const atlas=el('dialog','atlas');atlas.id='blueprint';atlas.setAttribute('aria-label','Station blueprint');body.append(radar,atlas);
// A click on the dimmed backdrop closes a panel; a drag that starts inside it does not.
for(const d of [modal,atlas]){let fromOutside=false;const outside=e=>{const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};d.addEventListener('pointerdown',e=>{fromOutside=e.target===d&&outside(e)});d.addEventListener('click',e=>{if(fromOutside&&e.target===d&&outside(e))d.close();fromOutside=false})}
let level=0,chosen='',zoom=1,dx=0,dy=0,lastPoint,drag=null,suppress=false;
const activeMap=()=>!!whereIs(here)&&!fatal.includes(here)&&chap>0&&chap<5;
function syncVisibility(){radar.hidden=!activeMap()||!pref.radar;if(atlas.open)syncToggle()}
function svg(tag,attrs={},value=''){
 let e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(let [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 if(value)e.textContent=value;return e
}
// The plans use shared architectural coordinates. Each space has a walkable
// center, label, perimeter, equipment drawing and, where needed, a warning.
function plan(id,x,y,lx,ly,shell,fixtures,alert){
 Object.assign(rooms[id],{x,y,lx,ly,shell,fixtures,alert})
}
function furnish(g,mini){
 const put=(tag,attrs,cls='ink')=>{const node=svg(tag,{...attrs,class:cls});g.append(node);return node};
 const p=(d,c)=>put('path',{d},c),r=(x,y,width,height,c,rx=1)=>put('rect',{x,y,width,height,rx},c),o=(cx,cy,r,c)=>put('circle',{cx,cy,r},c);
 const steps=(x,y,w,h,n=7)=>{
  r(x,y,w,h,'fixture');for(let i=1;i<n;i++)p('M'+x+' '+(y+i*h/n)+'h'+w);
  p('M'+(x+w/2)+' '+(y+h-3)+'v-'+(h-6)+'m-4 6 4 -6 4 6','marking')
 };
 const rack=(x,y,w,h,n=3)=>{r(x,y,w,h,'fixture');for(let i=1;i<n;i++)p('M'+(x+w*i/n)+' '+y+'v'+h);if(!mini)p('M'+x+' '+(y+h/2)+'h'+w)};
 const chair=(x,y)=>{o(x,y,4,'fixture');p('M'+(x-5)+' '+(y+3)+'q5 6 10 0')};
 const drum=(x,y,z)=>{o(x,y,z,'fixture');o(x,y,z*.7);p('M'+(x-z*.7)+' '+y+'h'+z*1.4)};
 const water=(x,y,w,h)=>{r(x,y,w,h,'wash',0);for(let j=5;j<h;j+=9)p('M'+x+' '+(y+j)+'q4 -4 8 0t8 0 q4 -4 8 0t8 0 q4 -4 8 0t8 0','tideLine')};
 return {p,r,o,steps,rack,chair,drum,water}
}
plan('Airlock',300,339,300,367,'M249 317H352V358L332 379H269L249 359Z',({p,r})=>{
 r(254,326,10,25,'fixture');r(337,326,10,25,'fixture');p('M270 324H330M272 328H328M267 354L274 361M333 354L326 361M288 375H312','marking')
});
plan('Broken Hall',300,259,300,286,'M215 242H268V235H331V242H385V292H345V299H255V292H215Z',({p,r})=>{
 p('M219 265L230 257L244 268L238 280L218 284ZM227 246L246 250L252 260L239 255ZM373 269L358 265L351 277L379 287Z','debris');
 p('M222 247L261 267L247 286M348 247L353 256L345 262L348 268M256 249L272 253M268 257L271 265');r(365,248,15,5,'fixture')
},[264,259]);
plan('Landing',473,253,478,286,'M423 239H466V231H524V300H423Z',({steps,p,r})=>{
 steps(429,245,22,28);r(496,238,22,34,'fixture');p('M498 240L516 270M516 240L498 270')
});
plan('Junction',300,163,300,204,'M266 140H335V150H358V204L341 220H259L242 204V150H266Z',({p,r,o})=>{
 for(let x of [254,336])for(let y of [155,192])r(x,y,9,10,'fixture');
 p('M265 177H336M283 172L276 177L283 182M318 172L325 177L318 182','marking');o(300,179,6,'fixture')
});
plan('Generator',173,172,130,216,'M37 128L64 101H157L176 119H199V216L184 232H60L37 209Z',({p,o,r,drum})=>{
 o(102,157,43,'fixture');o(102,157,37);o(102,157,13);o(102,157,6,'fixture');
 for(let a=0;a<360;a+=30)p('M102 143Q87 137 96 122L107 122Q102 132 107 143Z',get('powerOff')?'fin':'fin online').setAttribute('transform','rotate('+a+' 102 157)');
 drum(161,133,11);drum(185,133,9);r(152,187,40,13,'fixture');p('M45 132V197H61M50 132V193H59M151 151H186V145M148 156H180M68 106H131V112')
},[183,208]);
plan('Stores',463,174,464,208,'M398 114H531L555 138V205H529V222H409V201H391V153H398Z',({rack,p,r})=>{
 rack(411,123,58,14,4);rack(478,123,46,14);rack(411,143,58,12);rack(478,143,46,12);
 rack(411,181,34,15,2);rack(485,181,39,15,2);r(533,146,14,44,'fixture');p('M535 160H545M535 176H545')
});
plan('Charts',161,301,137,331,'M71 280H181L201 298V344H86L71 329Z',({r,rack,p})=>{
 rack(78,286,55,10,4);r(99,302,37,15,'fixture');p('M102 305L110 310L117 308L122 315L133 306');rack(182,306,11,27,1)
});
plan('North',300,96,300,121,'M251 82H348V127H327V132H272V127H251Z',({p,r})=>{
 r(257,88,9,25,'fixture');r(333,88,9,25,'fixture');p('M271 106H329',get('powerOff')?'marking':'beam')
},[336,96]);
plan('Patrol',278,42,325,49,'M183 17H339L363 32V68H182V34H169V23H183Z',({r,p})=>{
 r(191,25,62,35,'fixture');r(197,30,50,25);p('M201 42H243M222 33V52M259 21V63','marking')
},[201,42]);
plan('Booth',447,53,447,85,'M396 21H526V76L508 98H396Z',({p,r,steps,chair})=>{
 steps(486,30,30,43);r(403,29,69,10,'fixture');chair(421,46);chair(465,46);p('M407 64H428V50M411 69H433V50')
},[476,62]);
plan('Stairs',152,124,116,170,'M42 58H152L176 82V185H42Z',({p,steps})=>{
 steps(54,69,32,76,10);steps(93,69,31,76,10);p('M129 68V146M133 93H167')
},[151,87]);
plan('Grate',293,105,293,146,'M215 59H353L378 82V159H210V81Z',({o,p,r})=>{
 for(let x=0;x<6;x++)o(233+24*x,75,7,'fixture');
 p('M219 93H369M219 97H369M223 109V132H248M365 109V132H340');r(268,119,51,8,'fixture')
});
plan('Monitor',475,113,477,147,'M418 64H533V160H418Z',({rack,r,chair})=>{
 rack(426,71,98,13,5);r(508,89,16,43,'fixture');chair(453,95);chair(489,95)
});
plan('Rescue',291,216,292,260,'M122 189H212V180H385V189H465V269L450 285H137L122 269Z',({water,p,r,drum})=>{
 water(131,198,55,68);water(400,198,55,68);p('M196 190V274H391V190M200 195V269M387 195V269M207 231H378M207 235H378','marking');
 r(208,198,46,21,'fixture');r(336,198,38,21,'fixture');drum(219,253,9);drum(366,253,9)
},[374,210]);
plan('Vault',292,328,292,367,'M201 316L221 304H369L386 319V383H201Z',({r,p})=>{
 for(let x of [210,331]){r(x,315,46,57,'fixture');p('M'+x+' 315l46 57m0 -57l-46 57')}
 p('M267 344H319M267 349H319')
},[247,328]);
plan('Car',117,201,114,245,'M46 145H165V259H46Z',({r,p})=>{
 r(54,154,103,21,'fixture');r(55,183,16,46,'fixture');p('M60 159L151 170M60 170L151 159M79 223H147M79 227H147')
},[143,195]);
plan('Broadcast',300,204,300,245,'M190 167L244 113H356L410 167V253L357 306H243L190 253Z',({p,o,r,chair})=>{
 p('M215 174Q300 80 385 174L366 189Q300 119 234 189Z','fixture');p('M227 174Q300 97 373 174M239 151L251 167M273 134L277 152M327 134L323 152M361 151L349 167');
 chair(272,173);chair(328,173);p('M236 263H364L347 287H253Z','fixture');r(264,269,73,10);
 for(let x of [215,385]){o(x,228,13);o(x,228,5,'fixture')}
});
plan('Relay',484,204,496,252,'M446 139H536L560 163V245L538 267H446Z',({p,drum,rack})=>{
 rack(454,149,78,19,4);drum(530,194,15);drum(530,227,13);p('M456 176H505V229H456V214M461 181H500V224H461')
});
plan('ZeroDesk',300,48,300,77,'M227 24H368V91H227Z',({rack,o})=>{
 rack(235,32,37,22);rack(325,32,35,22);o(244,66,6);o(351,66,6)
},[342,46]);
// Walkway endpoints on the wall faces. A third point creates an elbow.
const halls=[
 ['Airlock','Broken Hall',[[300,317],[300,299]]],['Broken Hall','Landing',[[385,261],[423,261]]],
 ['Broken Hall','Junction',[[300,235],[300,220]]],['Junction','Generator',[[242,176],[199,176]]],
 ['Junction','Stores',[[358,176],[391,176]]],['Junction','Charts',[[258,213],[221,213],[221,315],[201,315]]],
 ['Junction','North',[[300,140],[300,132]]],['North','Patrol',[[300,82],[300,68]]],
 ['Patrol','Booth',[[363,46],[396,46]]],['Stairs','Grate',[[176,121],[210,121]]],
 ['Grate','Monitor',[[378,121],[418,121]]],['Grate','Rescue',[[293,159],[293,180]]],
 ['Rescue','Vault',[[293,285],[293,304]]],['Car','Broadcast',[[165,202],[190,202]]],
 ['Broadcast','Relay',[[410,202],[446,202]]],['Broadcast','ZeroDesk',[[300,113],[300,91]]]
];
function surveyBase(g,d,mini){
 const draw=(path,cls)=>g.append(svg('path',{d:path,class:cls}));
 for(let i=0;i<7;i++){
  let a=i*11;
  draw('M'+(64+a)+' -10 Q'+(100+a)+' 44 '+(35+a)+' 71 T'+(-15+a)+' 162 M'+(601-a)+' 255 Q'+(567-a)+' 297 '+(522-a)+' 302 T'+(452-a)+' 406 M-12 '+(370-a)+' Q33 '+(333-a)+' '+(59-a)+' 410','coastline')
 }
 if(!mini){
  let ticks='';for(let x=20;x<600;x+=10)ticks+='M'+x+' 0v'+(x%50?3:7)+'M'+x+' 400v-'+(x%50?3:7);
  for(let y=20;y<400;y+=10)ticks+='M0 '+y+'h'+(y%50?3:7)+'M600 '+y+'h-'+(y%50?3:7);draw(ticks,'ticks');
 }
 if(d===0){
  draw('M281 380V407M319 380V407M277 387H323M277 393H323M277 399H323M517 87L551 110L568 90L532 68','quay')
 }else if(d===1){
  for(let i of [0,1,2])draw('M42 '+(199+i*14)+'h68V'+(325+i*14)+'H189M476 '+(200+i*14)+'h65v98h-60v'+(24+i*14)+'H400','quay')
 }else{
  for(let radius of [123,131,142])g.append(svg('circle',{cx:300,cy:209,r:radius,class:'quay'}));
  for(let i=0;i<24;i++)g.append(svg('path',{d:'M300 67v19',class:'quay',transform:'rotate('+i*15+' 300 209)'}))
 }
}
function diagram(d,mini=false){
 const u=whereIs(here),current=rooms[u],goal=target()[0],show=id=>rooms[id].d===d&&visibleRoom(id);
 const map=svg('svg',{viewBox:'0 0 600 400',class:'survey',role:mini?'presentation':'group','aria-label':decks[d]+' deck'});
 const layer=svg('g',{class:'paper'});map.append(layer);let bounds;
 if(mini){
  const x=Math.min(206,Math.max(4,current.x-195)),y=Math.min(142,Math.max(0,current.y-129));
  map.setAttribute('viewBox',[x,y,390,260].join(' '));bounds={left:x+18,right:x+372,top:y+18,bottom:y+242};
 }
 surveyBase(layer,d,mini);
 const units=Object.values(rooms).filter(o=>show(o.id));
 for(let {x,y,id,name,shell,fixtures} of units){
  let now=u===id,visited=seen(id),lock=barrier(id),danger=risk(id);
  let g=svg('g',{class:['unit',visited?'explored':'',now?'current':'',lock?'blocked':'',danger?'hazard':'',goal===id?'goal':'',id===chosen&&!mini?'selected':''].join(' ')});
  g.dataset.room=id;g.append(svg('path',{class:'footing',d:shell}),svg('path',{class:'outline',d:shell}));
  if(!mini){
   g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-pressed',String(id===chosen));
   g.setAttribute('aria-label',name+(now?', current location':'')+(lock?', '+lock:'')+(danger?', danger':''));
   const choose=()=>{
    chosen=id;layer.querySelectorAll('.selected').forEach(n=>{n.classList.remove('selected');n.setAttribute('aria-pressed','false')});
    g.classList.add('selected');g.setAttribute('aria-pressed','true');readout();
    if(zoom>1){dx=(300-x)*zoom;dy=(200-y)*zoom;transform()}
    if(on)tone(380,.09,.05,0,590)
   };
   g.addEventListener('click',()=>{if(!suppress)choose()});
   g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}});
   g.addEventListener('focus',()=>{if(g.matches(':focus-visible')&&zoom>1){dx=(300-x)*zoom;dy=(200-y)*zoom;transform()}})
  }
  fixtures(furnish(g,mini));layer.append(g)
 }
 for(const [a,b,points] of halls){
  if(!show(a)||!show(b))continue;
  const route='M'+points.map(v=>v.join(' ')).join('L'),open=seen(a)&&seen(b);
  const hall=svg('g',{class:'hall '+(open?'passed':'')});
  for(let c of ['rim','gap','guide'])hall.append(svg('path',{d:route,class:c}));
  const [x,y]=points.at(-1),[vx,vy]=points.at(-2),turn=Math.atan2(y-vy,x-vx)*180/Math.PI;
  const jamb=svg('g',{transform:'translate('+x+' '+y+') rotate('+turn+')'});
  jamb.append(svg('path',{class:'hinge',d:'M0 -15V-9M0 9V15'}));
  if(barrier(b))jamb.append(svg('path',{class:'beam',d:'M0 -9V9M-4 -4L4 4M4 -4L-4 4'}));
  else if(!mini&&[ 'Landing','Generator','Stores','Booth','Monitor','Relay','Car','Charts'].includes(b))jamb.append(svg('path',{class:'swing',d:'M0 8H-14A14 14 0 0 1 0 -6'}));
  hall.append(jamb);layer.append(hall)
 }
 const ink=svg('g',{class:'printing','pointer-events':'none'});layer.append(ink);
 for(const {id,x,y,lx,ly,name,alert} of units){
  if(!mini){
   ink.append(svg('text',{x:lx,y:ly,class:'roomName '+(u===id?'lit':seen(id)?'seen':'')},name));
  }
  if((risk(id)||barrier(id))&&alert){
   let a=svg('g',{transform:'translate('+alert.join(' ')+')'});
   a.append(svg('path',{class:'danger',d:'M0 -9L9 7H-9Z'}),svg('path',{class:'bang',d:'M0 -4v5M0 3v2'}));ink.append(a)
  }
  if(id===goal){
   const offset=u===id?(['North','Generator'].includes(id)?-24:24):0;
   if(mini&&u!==id){
    const {left,right,top,bottom}=bounds,ax=current.x,ay=current.y,vx=x-ax,vy=y-ay;
    const k=Math.min(vx>0?(right-ax)/vx:vx<0?(left-ax)/vx:Infinity,vy>0?(bottom-ay)/vy:vy<0?(top-ay)/vy:Infinity);
    if(k<1){
     ink.append(svg('path',{class:'bearing',transform:'translate('+(ax+vx*k)+' '+(ay+vy*k)+') rotate('+(Math.atan2(vy,vx)*180/Math.PI)+')',d:'M14 0L-10 -12L-5 0L-10 12Z'}));
     continue
    }
   }
   ink.append(svg('path',{class:'diamond',transform:'translate('+(x+offset)+' '+y+')',d:'M0 -9L9 0L0 9L-9 0Z'}))
  }
 }
 if(current.d===d){
  let {x,y}=current,m=svg('g',{class:'marker',transform:'translate('+x+' '+y+')'});
  m.append(svg('circle',{r:mini?18:12,class:'ping'}),svg('circle',{r:mini?11:7,class:'core'}),svg('circle',{r:mini?4:2.6,fill:'#fff9dd'}));ink.append(m);
  if(mini&&pref.motion&&lastPoint?.d===d&&lastPoint.id!==u&&typeof m.animate==='function'){
   const edge=halls.find(h=>h.includes(u)&&h.includes(lastPoint.id));
   const points=edge?(edge[0]===u?[...edge[2]].reverse():edge[2]):[];
   const stops=[[lastPoint.x,lastPoint.y],...points,[x,y]];
   m.animate(stops.map(([a,b])=>({transform:'translate('+a+'px,'+b+'px)'})),{duration:420,easing:'ease-out'})
  }
 }
 return map
}

function trackPosition(){
 syncVisibility();if(!activeMap()){lastPoint=null;return}
 let room=rooms[whereIs(here)];
 openChart.setAttribute('aria-label','Expand map • '+room.name+' • '+decks[room.d]);openChart.title='Expand map (M)';openChart.setAttribute('aria-description',target()[1]);
 const label=el('span','radarTitle',room.name);label.prepend(el('i','','0'+(room.d+1)));label.append(icon('expand'));
 openChart.replaceChildren(label,diagram(room.d,true),el('span','radarFoot',decks[room.d]+'   /   '+(get('powerOff')?'Battery':'Grid live')));
 lastPoint=room;radar.classList.remove('noise');if(['Cutoff','Monitor','Date','ZeroDesk'].includes(here)){void radar.offsetWidth;radar.classList.add('noise')}
}
const chartHead=el('div','chartHead'),tabs=el('div','decks'),space=el('div','space'),sheet=el('div','sheet'),info=el('div','roominfo'),bar=el('div','chartbar'),key=el('div','legend'),objective=el('div','objective');
const toggle=btn('',()=>{pref.radar=!pref.radar;syncVisibility();persist()}),closeMap=tool('cross','Close map',()=>atlas.close(),'exitMap');
function syncToggle(){toggle.textContent=pref.radar?'Hide minimap':'Show minimap';toggle.setAttribute('aria-pressed',String(pref.radar))}
chartHead.append(el('h2','','Station 09'),el('span','surveyTag','Deck plans'),closeMap);
const north=el('span','compass','N');north.append(icon('north'));space.append(sheet,north);
for(let [c,label] of [['amber','You'],['teal','Visited'],['unseen','Unknown'],['red','Risk / lock'],['gold','Goal']])key.append(el('span',c,label));
const zoomIn=btn('+',()=>scaleBy(1.3)),zoomOut=btn('−',()=>scaleBy(1/1.3));
zoomIn.setAttribute('aria-label','Zoom in');zoomOut.setAttribute('aria-label','Zoom out');
bar.append(zoomOut,zoomIn,btn('Locate',()=>switchDeck(rooms[whereIs(here)].d)),toggle);
const side=el('div','mapSide'),layout=el('div','layout'),main=el('div','mapMain');
side.append(objective,info);main.append(space,bar,key);layout.append(main,side);atlas.append(chartHead,tabs,layout);
function readout(){
 info.setAttribute('aria-live','polite');
 const id=chosen,o=rooms[id],n=journey.filter(k=>k===id).length,things=loot().filter(a=>a[0]===id).map(a=>a[1]);
 const curr=rooms[whereIs(here)];
 objective.replaceChildren(el('span','','Current objective'),el('p','',target()[1]));
 info.replaceChildren(el('span','',id===curr.id?'You are here':seen(id)?'Surveyed':'Unexplored'),el('h3','',o.name));
 if(seen(id)){
 const view=el('div','roomView');view.dataset.view=places[id][0];view.setAttribute('aria-hidden','true');info.prepend(view)
 }
 if(barrier(id)||risk(id))info.append(el('b','',barrier(id)||'Caution • hazard'));
 info.append(el('p','',seen(id)||id===curr.id?o.detail:'Visit this room to unlock its field notes.'));
 if(things.length)info.append(el('p','goods','Collected  /  '+things.join(' · ')));
 const transfer=({Booth:1,Stairs:0,Vault:2,Car:1})[id];
 if(transfer!==undefined)info.append(btn('View '+decks[transfer]+' ↗',()=>switchDeck(transfer)));
 info.append(el('small','',n+' '+(n===1?'visit':'visits')+'   /   '+(get('powerOff')?'Grid off':'Grid live')),el('span','','Recent route'),el('p','recent',journey.slice(-4).map(k=>rooms[k]?.name).join(' → ')||curr.name))
}
function transform(){
 let layer=sheet.querySelector('.paper');if(!layer)return;
 let bound=(zoom-1)/2;dx=Math.max(-300*bound*2,Math.min(300*bound*2,dx));dy=Math.max(-200*bound*2,Math.min(200*bound*2,dy));
 layer.setAttribute('transform','translate('+(300+dx)+' '+(200+dy)+') scale('+zoom+') translate(-300 -200)');
 zoomOut.disabled=zoom<=1;zoomIn.disabled=zoom>=3.2;space.classList.toggle('zoomed',zoom>1)
}
function scaleBy(f){
 const old=zoom;zoom=Math.min(3.2,Math.max(1,zoom*f));
 if(old===1&&zoom>1){dx=(300-rooms[chosen].x)*(zoom-1);dy=(200-rooms[chosen].y)*(zoom-1)}
 else {dx*=zoom/old;dy*=zoom/old}transform()
}
function switchDeck(d){
 level=d;let cur=whereIs(here);chosen=rooms[cur].d===d?cur:['Junction','Stairs','Broadcast'][d];zoom=1;dx=dy=0;
 tabs.replaceChildren();decks.forEach((name,i)=>{let b=btn('0'+(i+1)+' '+name+(rooms[cur].d===i?' •':''),()=>switchDeck(i));b.setAttribute('aria-pressed',String(i===d));tabs.append(b)});
 sheet.replaceChildren(diagram(d));readout();transform();if(atlas.open)tabs.children[d].focus({preventScroll:true})
}
function mapPanel(){
 if(!activeMap()||showing||atlas.open)return;if(modal.open)modal.close();syncToggle();switchDeck(rooms[whereIs(here)].d);atlas.showModal();atlas.scrollTop=0;closeMap.focus({preventScroll:true})
}
space.addEventListener('wheel',e=>{e.preventDefault();scaleBy(e.deltaY<0?1.16:1/1.16)},{passive:false});
space.addEventListener('pointerdown',e=>{suppress=false;if(zoom>1)drag={x:e.clientX,y:e.clientY,ox:dx,oy:dy,p:e.pointerId}});
space.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.p)return;
 let x=e.clientX-drag.x,y=e.clientY-drag.y;if(!suppress&&Math.hypot(x,y)<5)return;
 suppress=true;space.setPointerCapture(e.pointerId);let f=600/space.clientWidth;dx=drag.ox+x*f;dy=drag.oy+y*f;transform()
});
for(let ev of ['pointerup','pointercancel','lostpointercapture'])space.addEventListener(ev,()=>{drag=null;setTimeout(()=>suppress=false,0)});
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if(e.key.toLowerCase()==='m'&&!modal.open&&activeMap()&&!showing){e.preventDefault();atlas.open?atlas.close():mapPanel();return}
 if(!atlas.open)return;
 if(e.key==='+'||e.key==='=')scaleBy(1.3);if(e.key==='-')scaleBy(1/1.3);
 if(e.key.startsWith('Arrow')&&zoom>1){e.preventDefault();if(e.key==='ArrowUp')dy+=36;if(e.key==='ArrowDown')dy-=36;if(e.key==='ArrowRight')dx-=36;if(e.key==='ArrowLeft')dx+=36;transform()}
})

function icon(key){
 const paths={
  volume:'M3 9h4l5-4v14l-5-4H3ZM15.5 8.5q3.6 3.5 0 7M18.5 5.6q6 6.4 0 12.8',
  muted:'M3 9h4l5-4v14l-5-4H3ZM16 9.5l5 5m0-5-5 5',
  info:'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19M12 11v5M12 7.2v.4',
  gear:'M9.9 2.5h4.2l.6 2.4 1.9.8 2.1-1.2 2.9 3-1.3 2.1.7 1.8 2.2.6v4l-2.3.6-.8 1.9 1.2 2.1-2.9 2.9-2.1-1.3-1.9.8-.5 2.2h-4l-.6-2.3-1.8-.8-2.1 1.3-3-3 1.3-2.1-.8-1.9L.7 16v-4l2.3-.6.8-1.9-1.3-2.1 3-3 2.1 1.3 1.8-.8ZM12 10.1a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 1 0 0-7.4',
  plusmark:'M12 4v16M4 12h16',
  expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  north:'M12 2L4 21L12 16L20 21ZM12 3v13',
  light:'M7 3h10v5l-2.5 4v9h-5v-9L7 8ZM7 7h10M10 12h4M12 15v1',
  bag:'M9 5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1M4 11a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM7.5 21v-7h9v7M10 9h4M14 14v2',
  radio:'M5 8h14v13H5ZM7 8V2M11 5h5v3M8 12h8M8 15h8M8 18h2M14 18h2',
  notes:'M6 3h13v18H6ZM4 7h4M4 12h4M4 17h4M11 8h5M11 12h5',
  menu:'M3 6h18M3 12h18M3 18h18',
  save:'M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-8h10v8',
  cases:'M3 7V5h7l2 2h9v13H3ZM3 10h18',
  ending:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  tune:'M4 6h5M13 6h7M4 12h10M18 12h2M4 18h2M10 18h10M9 4h4v4H9ZM14 10h4v4h-4ZM6 16h4v4H6Z',
  book:'M12 6Q6 2 2 5v14q6-3 10 0 4-3 10 0V5q-5-3-10 1V19',
  cross:'M6 6l12 12M6 18L18 6',tick:'M4 12l5 5L20 6',
  locate:'M12 2v5m0 10v5M2 12h5m10 0h5M12 5a7 7 0 1 1 0 14 7 7 0 1 1 0-14M12 11v2',
  tip:'M8 15Q2 8 9 4q8-3 10 5 0 3-4 6v2H9ZM10 21h4'
 };
 const s=svg('svg',{viewBox:'0 0 24 24',class:'glyph '+key,'aria-hidden':'true',width:18,height:18,fill:'none',stroke:'currentColor','stroke-linecap':'round','stroke-linejoin':'round','stroke-width':1.7});const path=svg('path',{d:paths[key]});if(key==='gear')path.setAttribute('transform','translate(1.44 -.23) scale(.88)');s.append(path);return s
}
bar.children[2].prepend(icon('locate'));
function respond(node,which){
 if(!pref.motion||!node?.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const frames={
  miss:[{translate:'0'},{translate:'-4px 0'},{translate:'3px 0'},{translate:'-2px 0'},{translate:'0'}],
  dial:[{opacity:.45,translate:'0 -4px'},{opacity:1,translate:'0'}],
  shift:[{opacity:.15,translate:'0 5px'},{opacity:1,translate:'0 0'}],
  tap:[{scale:'1'},{scale:'.957'},{scale:'1'}]
 };
 node.animate(frames[which],{duration:which==='miss'?280:185,easing:'ease-out'})
}
function trimScene(root){
 root.querySelectorAll('.choice').forEach((p,i)=>p.style.setProperty('--index',Math.min(5,i)));
 [...root.children].forEach((c,i)=>c.style.setProperty('--i',Math.min(8,i)));
 root.querySelectorAll('.coverlinks button').forEach(b=>{
  let k=Object.entries({Load:'cases',Chapters:'book',Endings:'ending',Credits:'info',New:'plusmark'}).find(([label])=>b.textContent.startsWith(label));
  if(k)b.prepend(icon(k[1]))
 });
 const hintButton=Array.from(root.querySelectorAll('.actions button')).find(b=>b.textContent==='Hint');
 if(hintButton)hintButton.prepend(icon('tip'));
 if(here==='Start'&&db.auto)root.classList.add('withSave');
 if(kind)root.querySelector('.puzzle')?.setAttribute('data-kind',kind);
}
function stylePanel(title){
 modal.dataset.panel=title;
 modal.querySelectorAll('button').forEach(b=>{
  const label=b.textContent;
  const mark=({'Credits':'info','Field notes':'notes','Inventory':'bag','Inspect items':'bag','Evidence board':'cases','Load game':'cases','Save game':'save','Endings':'ending','Chapters':'book','Settings':'gear','Receiver':'radio','Retry checkpoint':'locate','Main menu':'menu','Close':'cross'})[label];
  if(mark&&!b.classList.contains('slot'))b.prepend(icon(mark))
 });
 const h=modal.querySelector('h2');respond(h,'shift')
}
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('button,passage-link');if(!b||b.disabled||e.button!==0||!pref.motion)return;
 if(!b.matches('.chartOpen,.tank,.idcard,.hot'))respond(b,'tap')
},{passive:true});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'&&e.key!==' ')return;
 const b=e.target.closest('button');if(b&&!b.disabled)respond(b,'tap')
});

function newRoute(plus){
 return {plus,previous:plus?copy(db.memory):null,dial:314,log:[],tick:0,dread:0,quiet:0,encounter:'',timeline:[],sweeps:0,tide:0};
}
let dc=newRoute(false),nextPlus=false;
function startPlus(){
 panel('New Game+',[['Return crossing','The station remembers your last ending. Catch one signal per deck, then tune below channel 001 in the tower. The cabinet and listening panel have changed. Continue will be replaced. Manual saves stay intact.']],[btn('Take the return ferry',()=>{modal.close();for(const k of flags)set(k,false);set('echoRun',true);nextPlus=true;go('Ferry')})])
}
const trustLevel=()=>['contact','promise','witness','shared','repair','trust'].filter(get).length;
const integrity=()=>['hasLog','routeVent','paired','verified'].filter(get).length;
const exposure=()=>dc.log.length+Number(!!get('trust'))+Number(!!get('plate'));
function stepWorld(){
 const id=whereIs(here),revisit=journey.includes(id)&&journey.at(-1)!==id;
 if(here==='Broadcast'){set('seal',false);set('duet',false)}
 dc.encounter='';if(!id||chap===5)return;
 dc.tide=Math.max(dc.tide,({Cutoff:1,Booth:2,Stairs:3,Grate:4,Rescue:5,Car:6})[here]||0);
 if(journey.at(-1)===id)return;
 dc.tick++;dc.dread=Math.max(0,Math.min(6,dc.dread+(risk(id)?2:1)+(exposure()>=3?1:0)-(dc.quiet?3:0)));
 if(dc.quiet){dc.quiet--;return}
 if(here==='Junction'&&revisit)dc.encounter=get('powerOff')?'fish':'prints';
 else if(here==='Stairs'&&exposure()>=2)dc.encounter='mirror';
 else if(dc.dread>=4&&!kind&&!['Grate','Broadcast','Booth','Rescue','Vault'].includes(here))dc.encounter=dc.tick%2?'shadow':'motor';
 if(dc.encounter){dc.dread=1;dc.quiet=2}
}
const disturbances={
 fish:'The door you closed is open a hand’s width. The long fin on the pillar now points the other way.',
 prints:'A second trail of wet prints crosses yours. Both trails stop at the same dry patch.',
 mirror:'You stop on the step. In the water, your reflection goes down one more.',
 shadow:'Someone passes behind the frosted pane. The light on the other side has been out for years.',
 motor:'Behind the wall, a motor turns over twice. Somewhere close to your ear, a latch drops.'
};
function stage(root){
 body.dataset.event=dc.encounter;body.dataset.tide=String(dc.tide);body.classList.toggle('offGrid',!!get('powerOff')&&chap>0);
 const old=root.querySelector('p.choice')||null;
 if(dc.plus&&['Cabinet','Combination','Landing'].includes(here)){for(let p of root.querySelectorAll('p:not(.choice)'))p.innerHTML=p.innerHTML.replace('Bell / Eye / Wave','Wave / Bell / Eye').replace('Bell, eye, wave','Wave, bell, eye').replace('<strong>bell</strong>, an <strong>eye</strong>, then a <strong>wave</strong>','<strong>wave</strong>, a <strong>bell</strong>, then an <strong>eye</strong>')}
 if(activeMap()&&dc.encounter&&disturbances[dc.encounter]){
   root.insertBefore(el('aside','anomaly',disturbances[dc.encounter]),old);
   if(pref.motion&&radar.animate)radar.animate([{transform:'translateX(0)'},{transform:'translateX(3px)',filter:'contrast(1.4)'},{transform:'none'}],{duration:430})
 }
 if(here==='Voice'||here==='Message'||here==='Together'||here==='Booth'||here==='Broadcast'||here==='Evidence'){
   const clip=here==='Voice'?'call':here==='Booth'?(get('promise')?'here':'eli'):here==='Broadcast'?'answer':here==='Evidence'?'lock':'real';
   let row=btn('',()=>playLine(clip),'replay');row.append(el('span','','▶   '+(clip==='real'?'Original tape':'Play transmission')),wave());root.insertBefore(row,old)
 }
 if(here==='Booth'&&get('routeVent'))root.insertBefore(btn('Compare records',evidence,'collect'),old);
 if(here==='Rescue'||here==='Message'||here==='Together')root.insertBefore(btn('Compare the two recordings',compareTracks,'collect'),old);
 if(here==='Broadcast'){
   if(integrity()>=3)root.insertBefore(el('aside','anomaly','The dispatcher opens a case file before you finish speaking. “This is enough to make them answer.”'),old);
   root.insertBefore(btn('Review the case',evidence,'collect'),old)
 }
 if(here==='Rescue'&&trustLevel()>=3)root.insertBefore(el('aside','anomaly','Eli unclips the little earpiece and fits it into your hand. “Listen to both versions before you ask me anything.”'),old);
 if(dc.plus&&here==='Junction'&&dc.previous&&!get('powerOff')&&!get('hasKey'))root.insertBefore(el('aside','anomaly','A ferry receipt flutters in the draft. The captain has stamped it with a phrase you remember. “'+titles[dc.previous.end]+'.”'),old);
 if(chap===5){
  root.append(btn('Credits & final signal',roll,'collect'));
  if(db.ends.length)root.append(btn('New Game+',startPlus,'collect'));
 }
}
function roll(){
 const key={Alone:'keys',Names:'count',Sunday:'lastword',Witnesses:'late',Zero:'again',Last:'answer',Echo:'late'}[here];
 panel('End of transmission',[['The Abandoned Facility   /   Director’s Cut','Story and game design by Harvey Rayhanson.'],['North Sound   /   '+titles[here],dc.previous?'Previous crossing  ·  '+titles[dc.previous.end]:'The ferry clock reads 06:12.']],[btn('Play final signal',()=>{playLine(key);let p=modal.querySelector('.after');p.hidden=false}),btn('Full credits',about)]);
 const a=el('p','after',lines[key]);a.hidden=true;modal.insertBefore(a,modal.querySelector('.close'))
}
function assist(type,s,h){
 const title=story.querySelector('h1').textContent;if(type==='code'&&dc.plus)h='The new lock begins with the wave. Check the rubbing in your notes.';
 let next='',note=h;
 if(type==='water'){
  const move=pourHint(s.vol);
  if(move&&move[3]>4){
   const prev=s.prev?.at(-1),undo=prev&&pourHint(prev)?.[3]<move[3];
   note=undo?'Your last pour took you farther from balance. Undo it to keep your earlier work.':'You can still solve this, but resetting is shorter. The starting position takes only four pours.';
   next=undo?'Tap Undo once.':'Tap Reset to return to six, two and zero.';
  }else
  if(move){
   const [i,j,n]=move;
   note=s.vol[2]===2?'The jug has room for just one more. Use that space to measure a single unit.':s.vol[1]===4?'Keep B where it is. Get the remaining water back into A.':s.vol[1]===2?'The two measures already in B are useful. Keep them together in the small jug.':'A full B is one above the target. How much space would you need in the jug?';
   next=(s.sel>=0&&s.sel!==i?'Tap '+ 'ABC'[s.sel]+' again to deselect it. ':'')+'Pour '+'ABC'[i]+' → '+'ABC'[j]+'. That transfers '+n+' '+(n===1?'measure':'measures')+'.'
  }
 }else if(type==='lift'){
  function search(v,k){if(!k)return v===5?[]:null;for(let d of [3,-1,0]){if(v+d<0||v+d>6)continue;let rest=search(v+d,k-1);if(rest)return [d,...rest]}return null}
  let path=search(s.val,4-s.seq.length);
  next=path?'Try '+({'3':'+3','-1':'−1',0:'Hold'})[path[0]]+' for this move.':'Undo the last move. This position cannot reach 5 in the moves left.'
 }else if(type==='pairs'){
  let order=pairOrder(),i=s.matches.findIndex(x=>!x),j=order.lastIndexOf(order[i]);
  next='Listen to grilles '+(i+1)+' and '+(j+1)+'.'
 }else if(type==='code'||type==='signal'){
  const goal=type==='code'?cabinetCode():'314',i=s.digits.findIndex((v,j)=>v!==+goal[j]);
  next=i<0?'Your dials are ready.':'Dial '+(i+1)+' needs a '+goal[i]+'.';
 }else if(type==='tape'){
  let prefix=s.seq.join('');next='120'.startsWith(prefix)?'Next fragment  /  '+['Warning','Seal','Boat count'][prefix.length]:'Reset the reel and start before midnight.'
 }
 panel('Field hint',[[title,note]],next?[btn('Show one move',()=>panel('One move',[[title,next]]))]:[])
}
function pourHint(start){
 let queue=[[start,null,0]],seen=new Set();
 while(queue.length){
  const [v,first,depth]=queue.shift(),key=v.join('');
  if(key==='440')return first?[...first,depth]:null;if(seen.has(key))continue;seen.add(key);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
   let n=Math.min(v[i],[8,5,3][j]-v[j]);if(n<=0)continue;
   let a=v.slice();a[i]-=n;a[j]+=n;queue.push([a,first||[i,j,n],depth+1])
  }
 }
}
const pairOrder=()=>dc.plus?[2,0,1,0,2,1]:[0,1,2,1,2,0];
const cabinetCode=()=>dc.plus?'725':'257';
const radioReady=()=>activeMap()&&visits.includes('Voice');
function wave(){
 let row=el('span','trace');row.setAttribute('aria-hidden','true');
 for(let i=0;i<48;i++){
  const bar=el('i');bar.style.height=(10+75*Math.pow(Math.sin(i*.61)*Math.cos(i*.21),2))+'%';bar.style.animationDelay=(-.18*i)+'s';row.append(bar)
 }
 return row
}
const carrierData=[
 [314,'Airlock Broken_Hall Landing','Mira  /  loop','call'],
 [257,'Landing Stores','Locksmith  /  maintenance','twelve'],
 [462,'Junction Generator North','Bypass  /  six winters ago','hush'],
 [118,'Charts Patrol Booth','Lifeboat  /  evacuation','count'],
 [701,'Stairs Grate Monitor','Eli  /  live','keys'],
 [538,'Rescue Vault','Mira  /  return signal','air'],
 [902,'Car Broadcast Relay ZeroDesk','Harbor  /  live','answer'],
 [409,'Generator Junction Stores','Watch log  /  23:58','flood'],
 [612,'Grate Monitor Rescue','Repeater  /  yesterday','echoes'],
 [0,'Broadcast','Unknown  /  return crossing','again']
];
const ch=n=>String(n).padStart(3,'0');
function bearings(){return new Set(dc.log.map(x=>x.deck)).size}
function available(){
 let id=whereIs(here).replaceAll(' ','_');
 return carrierData.filter(([n,sites])=>sites.split(' ').includes(id)&&(n!==0||dc.plus&&bearings()===3)&&(n!==612||dc.plus)&&(n!==409||get('powerOff')))
}
function receiver(){
 if(!radioReady())return;
 const deck=rooms[whereIs(here)].d;
 panel('Signal receiver',[],[]);modal.classList.add('receiver');
 let pad=el('div','tuner'),freq=el('output','freq'),meter=wave(),signal=el('div','rxnote'),dial=el('input'),line=el('p','heard'),badge=el('div','badge');
 dial.type='range';dial.min=0;dial.max=999;dial.step=1;dial.value=dc.dial;dial.setAttribute('aria-label','Channel');
 const turn=n=>{dial.value=String(n);dc.dial=+dial.value;line.textContent='';render();tone(150+dc.dial*.5,.065,.027)};
 function closest(){return available().slice().sort((a,b)=>Math.abs(a[0]-dc.dial)-Math.abs(b[0]-dc.dial))[0]}
 function seek(){
  let sites=available().filter(a=>a[0]!==0),c=sites.find(a=>!dc.log.some(l=>l.n===a[0]))||sites[0];
  if(c)turn(c[0]-2);else turn(314)
 }
 function render(){
  let c=closest(),gap=c?c[0]-dc.dial:999,dist=Math.abs(gap);
  freq.textContent=ch(dc.dial);meter.style.opacity=Math.max(.13,1-dist*.072);pad.classList.toggle('locked',!dist);
  signal.textContent=!c?'No local signal':!dist?'Locked   /   '+c[2]:dist<12?(gap>0?'Turn right  +':'Turn left  −')+'   /   '+dist+' steps':'Static   /   Seek a local signal';
  badge.textContent=decks[deck]+'   •   '+bearings()+' of 3 decks'+(dc.plus?(bearings()===3?'   /   At the tower, tune 000':'   /   Return crossing'):'');
  listen.disabled=!!dist;signal.setAttribute('aria-live','polite')
 }
 function receive(){
  const c=closest();if(!c||c[0]!==dc.dial)return;
  const [n,,label,key]=c;playLine(key);
  const last=dc.previous;
  line.textContent=lines[key]+(n===257?'  /  Cabinet order  '+(dc.plus?'wave, bell, eye':'bell, eye, wave')+'.':n===612&&last?'  /  Your previous transmission  “'+last.said+'”':n===0?'  /  A reply is waiting at the broadcast console.':'');
  if(!dc.log.some(l=>l.n===n)){
   dc.log.push({n,deck,key,label,text:line.textContent});dc.sweeps++;
   if(n===0){set('rebroadcast',true);autosave();render();line.textContent+='   ·   Logged';return}
   if(n===409)set('traced',true);
   autosave();render();line.textContent+='   ·   Logged'
  }
 }
 let listen=btn('Listen',receive,'action'),controls=el('div','rxdials');
 controls.append(btn('−',()=>turn(dc.dial-1)),btn('Seek',seek),btn('+',()=>turn(dc.dial+1)),listen);
 dial.oninput=()=>turn(dial.value);dial.onchange=autosave;
 pad.append(badge,freq,meter,dial,signal,controls,line);modal.insertBefore(pad,modal.querySelector('.close'));
 modal.insertBefore(btn('Signal log',evidence),modal.querySelector('.close'));render()
}
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||showing||atlas.open)return;
 if(e.key.toLowerCase()==='r'&&radioReady()){if(!modal.open)receiver();else if(modal.classList.contains('receiver'))modal.close()}
 if(e.key.toLowerCase()==='e'&&activeMap()&&!modal.open)evidence()
});
function fileCards(){
 const cards=[];
 if(visits.includes('Notice')||dc.plus)cards.push(['Crew portrait','Twelve coats in the winter rotation. One name crossed off the count.',null,'photo']);
 if(visits.includes('Photo'))cards.push(['Company letter','Mira missed the evacuation call. The signature was traced.']);
 if(get('routeVent'))cards.push(['Carbon manifest','Passenger 12 erased. The paper carries two signatures. Compare with the incident reel.']);
 if(visits.includes('Scale'))cards.push(['Boarding stub','Seat 12   /   Mira Vale. Duplicate issued this morning.']);
 if(get('hasLog'))cards.push(['Warning   /   23:58',lines.flood,'flood'],['Order   /   00:00',lines.lock,'lock'],['Roll call   /   00:07',lines.count,'count']);
 if(get('trust'))cards.push(['Transcript','Recorded six years ago. The words you said in the airlock are here, down to the last pause.']);
 if(get('paired'))cards.push(['Witness   /   Eli Park','Signed on the ferry. The original form referred only to passengers already on board.']);
 return cards.concat(dc.log.map(l=>[ch(l.n)+'   /   '+l.label,l.text,l.key]))
}
function evidence(){
 const cards=fileCards(),list=[];
 if(visits.includes('Voice'))list.push(btn(get('linked')?'Splice identified':'Compare calls',compareTracks));
 if(get('hasLog'))list.push(btn(get('verified')?'Timeline verified':'Rebuild timeline',timeline));
 if(radioReady())list.push(btn('Receiver',receiver));
 for(let [name,description,key,photo] of cards)list.push(btn(name,()=>{
  let buttons=[btn('Back to evidence',evidence)];if(key)buttons.unshift(btn('▶ Play recording',()=>playLine(key)));
  panel(name,[['Case file   /   NS09',description]],buttons);modal.classList.add('artifact');
  if(photo){
   let pic=el('div','portrait');pic.setAttribute('aria-label','Twelve figures on a winter pier');pic.setAttribute('role','img');
   for(let i=0;i<12;i++)pic.append(el('i',i===7?'missing':''));
   modal.insertBefore(pic,modal.querySelector('p'));
   modal.insertBefore(btn('Turn over',()=>{let flipped=pic.classList.toggle('reverse');pic.setAttribute('aria-label',flipped?'We counted on the boat.':'Twelve figures on a winter pier');pic.dataset.mark=dc.plus?'You were here, too.':'We counted on the boat.'}),modal.querySelector('.close'))
  }
 },'slot'));
 panel('Evidence board',[['Case 09   /   '+cards.length+' records',!cards.length?'Inspect the crew notice or tune a local signal to collect records.':get('verified')?'The station sealed before the head count. A signed copy can corroborate the order.':'Match the passenger count with the night watch. Compare the two calls when you find the recorder.']],list)
}
function compareTracks(){
 const tracks=[['Harbor loop',lines.call+'   [cup falls]']];
 if(get('saved'))tracks.push(['Field tape',lines.real+'   [cup falls]']);
 else tracks.push(['Missing original','Find Eli’s field recorder below the booth.']);
 const buttons=[btn('▶ Loop',()=>playLine('call'))];
 if(get('saved'))buttons.push(btn('▶ Original',()=>playLine('real')));
 if(get('saved')&&!get('linked')){
  tracks.push(['Where was the cut?','Listen or compare the words.']);
  for(let s of ['Little fish','Come down','The chain'])buttons.push(btn(s,()=>{
   if(s==='Come down'){
    set('linked',true);autosave();compareTracks();chime()
   }else modal.querySelectorAll('p')[2].textContent='Find the last shared words before the cup hits the floor.'
  }))
 }else if(get('linked'))tracks.push(['Splice identified','A Sunday invitation was edited into a distress call. Eli owes you an explanation.']);
 buttons.push(btn('Evidence board',evidence));panel('Two recordings',tracks,buttons)
}
const pieces=[['00:07','Eleven aboard'],['23:58','Water reported'],['00:00','Hatches sealed']];
function timeline(){
 const list=pieces.map(([stamp,event],i)=>{
  let b=btn(stamp+'   /   '+event,()=>{
   if(i!==[1,2,0][dc.timeline.length]){modal.querySelector('p').textContent='Cross midnight. Start with the first report of water.';return}
   dc.timeline.push(i);
   if(dc.timeline.length===3){set('verified',true);chime()}
   autosave();timeline()
  },'slot');b.disabled=dc.timeline.includes(i);return b
 });
 panel('Incident timeline',[['Order the events',get('verified')?'The seal came before the count. '+(get('routeVent')?'Use the signed copy in the broadcast room.':'The signed copy was in the vent.'):'Pick the earliest entry first. The night watch spans midnight.'],['Reconstruction',dc.timeline.map(i=>pieces[i].join('   ')).join('  →  ')||'No entries pinned.']],list.concat(btn('Evidence board',evidence)));
 
}
function mediaCredits(){
 panel('Sound credits',[['Field recording','Sea waves.wav by Ganesh Mohan T. Trimmed to 20 seconds, faded and encoded as mono MP3. The adapted recording remains under CC BY-SA 4.0.'],['Voices','Original dialogue rendered locally with Kokoro-82M. Additional music and effects created for Station 09.']]);
 for(let [url,label] of [['https://commons.wikimedia.org/wiki/File:Sea_waves.wav','Recording source'],['https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'],['https://huggingface.co/hexgrad/Kokoro-82M','Kokoro']]){
  let a=el('a','source',label);a.href=url;a.rel='noreferrer';a.target='_blank';modal.insertBefore(a,modal.querySelector('.close'))
 }
}

const canvas=el('canvas','weather'),art=$('#art');art.append(canvas);
canvas.setAttribute('aria-hidden','true');
if(window.CanvasRenderingContext2D){
const g=canvas.getContext('2d');let last=0;
const tau=2*Math.PI,particles=Array.from({length:270},()=>[Math.random()*1700,Math.random()*1100,Math.random()]);
function line(x,y,u,v,c,w=1){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
function glow(x,y,r,c){let a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,'transparent');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)}
function path(t){
 if(!pref.motion||document.hidden||modal.open){if(!pref.motion)g.clearRect(0,0,canvas.width,canvas.height);return}
 let w=art.clientWidth,h=art.clientHeight,scale=Math.max(w/1600,h/1000),sm=innerWidth<=760;
 if(!w||!h)return;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 g.clearRect(0,0,w,h);g.save();
 g.translate((w-1600*scale)*(sm?.77:.7),(h-1000*scale)*.53);g.scale(scale,scale);
 const s=body.dataset.scene;
 if(s==='coast'||s==='empty'){
 for(let [x,y,p] of particles){
 let v=340+p*430,j=(y+t*v)%1100-50,k=(x+1700-((t*v*.22)%1700))%1700;
 line(k,j,k-4-p*4,j+18+p*18,'#c5eefa39',.7+p)
 }
 if(s==='coast'){glow(1148,131,46,'rgba(255,80,30,'+(.32+.27*Math.cos(t*3.2))+')');glow(1114,683,176,'rgba(255,159,63,'+(.25+.12*Math.cos(t*1.35))+')')}
 if(here==='Ferry'){
 let x=300+(t%20)*28,y=809+5*Math.sin(t*2);
 g.save();g.translate(x,y);g.rotate(Math.sin(t*1.8)*.024);
 g.fillStyle='#06131a';g.beginPath();g.moveTo(-126,-13);g.lineTo(152,-22);g.lineTo(114,13);g.lineTo(-100,17);g.fill();
 g.fillRect(-75,-56,161,44);g.fillRect(15,-84,60,35);g.fillRect(33,-130,4,55);
 for(let i=0;i<9;i++){g.fillStyle='#ffc074';g.fillRect(-68+i*17,-48,11,10)}
 glow(34,-130,30,'#ff5426');glow(90,-47,56,'#ffb157');line(-94,16,-306,20,'#d7f7ff6a',3);g.restore()
 }
 }else if(s==='engine'&&!get('powerOff')){
 g.save();g.translate(1125,486);g.rotate(t*.43);
 for(let i=0;i<24;i++){g.rotate(tau/24);g.beginPath();g.moveTo(7,53);g.quadraticCurveTo(36,89,18,158);g.lineTo(2,163);g.quadraticCurveTo(21,115,0,56);g.fillStyle='#f89b695a';g.fill()}
 g.restore();glow(1125,485,150,'rgba(255,90,36,'+(.24+.19*Math.sin(t*3))+')')
 }else if(s==='flood'||s==='mira'){
 let level=(s==='flood'?620:748)-dc.tide*12+Math.min(16,t*.24);
 g.fillStyle='#18586440';g.fillRect(530,level,1150,1000-level);
 for(let [x,y,p] of particles){let a=level+y*.4;line(x+15*Math.sin(t*2+p*6),a,x+45*p,a,'#a4eaf050',1.3)}
 }else if(s==='reel'){
 for(let x of [994,1258]){g.save();g.translate(x,450);g.rotate(t*1.24);for(let i=0;i<5;i++){g.rotate(tau/5);line(0,30,9,97,'#ffdc927c',5)}g.restore()}
 }else if(s==='tower'){glow(1140,74,112,'rgba(255,68,12,'+Math.max(0,Math.sin(t*3))*.85+')')}
 else if(s==='radio'||s==='tape'){let j=405+((t*60)%194);line(967,j,1280,j,'#fffedbb0',2);glow(1120,j,102,'#bae9ff24')}
 else if(s==='archive'){g.save();g.translate(1125,490);g.rotate(t*.8);line(0,0,187,0,'#86fbe4a3',2);g.restore()}
 else if(s==='bot'){let x=1125+245*Math.sin(t*1.1);line(1125,484,x,745,'#ff704782',2);glow(x,744,64,'#ff694877')}
 else if(s==='shaft'){for(let j=0;j<7;j++){let y=(j*175+t*75)%1150-50;line(901,y,1345,y,'#b2e8df35',5)}}
 else if(['entry','junction','vault','lift'].includes(s)){glow(1120,195,250,'rgba(165,240,255,'+(.14+.08*Math.sin(t*3.1)+.05*Math.cos(t*9))+')')}
 else if(['harbor','bike','dawn'].includes(s))for(let i=0;i<6;i++){let x=(t*25+i*55)%1500,y=350+i*18+8*Math.sin(t*.4+i);for(let j of[-1,1])line(x,y,x+j*12,y+Math.cos(t*3+i)*7,'#182938bb',2)}
 atmosphere(g,s,t,glow,line);g.restore()
}
let origin=performance.now(),prevName='';function draw(ms){if(prevName!==here){prevName=here;origin=ms}if(ms-last>42){path((ms-origin)/1000);last=ms}requestAnimationFrame(draw)}requestAnimationFrame(draw)
}
// A foreground plane in station coordinates. The view is inert with motion off.
let lookX=0,lookY=0,viewX=0,viewY=0;
document.addEventListener('pointermove',e=>{
 if(!pref.motion||innerWidth<761)return;
 lookX=e.clientX/innerWidth-.5;lookY=e.clientY/innerHeight-.5
},{passive:true});
function atmosphere(g,s,t,glow,line){
 viewX+=(lookX-viewX)*.075;viewY+=(lookY-viewY)*.075;
 if(!chap||chap===5||showing)return;
 const indoors=!['coast','dawn','harbor','bike','empty'].includes(s);
 if(!indoors)return;
 const parallax=-viewX*36;
 g.save();g.translate(parallax,-viewY*16);
 if(['entry','engine','junction','hall','store','flood','vault','shaft','tower'].includes(s)){
   for(let i=0;i<3;i++){
    g.strokeStyle=['#02090dd4','#00070bba','#264047bb'][i];g.lineWidth=[14,7,3][i];
    g.beginPath();g.moveTo(770+i*57,-56);g.quadraticCurveTo(1220,180+60*i+Math.sin(.8*t)*5,1550,-55);g.stroke()
   }
   line(1500,0,1500,1000,'#050f15bf',53);line(1474,0,1474,1000,'#39525983',2);
   for(let y of [213,712])line(1468,y,1531,y,'#070e14d9',23);
   if(get('powerOff')){glow(1398,224,140,'rgba(246,102,49,'+(.18+.06*Math.sin(t*2))+')');line(1370,219,1423,219,'#ff8a5c9e',3)}
 }
 if(dc.tide>0&&['junction','entry','hall','flood','mira','vault'].includes(s)){
  let y=948-22*dc.tide+4*Math.sin(t);let grad=g.createLinearGradient(0,y,0,1020);grad.addColorStop(0,'#40858d55');grad.addColorStop(1,'#061a22bf');g.fillStyle=grad;g.fillRect(260,y,1440,260);
  for(let j=0;j<36;j++){let x=740+(j*139)%845+10*Math.cos(t+j);line(x,y+j*4,x+30+17*Math.sin(j+t),y+j*4,'#defffe32',2)}
 }
 if(['hall','flood','vault','entry','junction','archive'].includes(s)){
  for(let i=0;i<21;i++){
   let u=(i*83+322)%855+749,v=(t*(9+i%6)+i*107)%990;
   line(u,v,u+1,v+5+i%9,'#d1ede326',1.7);glow(u,v+5,3,'#d1f6ef4a')
  }
 }
 if(dc.encounter==='shadow'||dc.encounter==='mirror'){
  if(t<4){g.save();g.globalAlpha=.36*Math.sin(Math.PI*t/4);g.fillStyle='#031014';g.filter='blur(12px)';g.translate(958+81*t,400);g.beginPath();g.arc(0,0,34,0,Math.PI*2);g.fill();g.fillRect(-48,32,96,230);g.restore()}
 }
 if(dc.encounter==='prints'||dc.encounter==='fish'){
  for(let i=0;i<7;i++){g.save();g.translate(905+28*i+26*(i%2),950-38*i);g.rotate(.46);g.fillStyle='#020f1599';g.beginPath();g.ellipse(0,0,10-i*.6,18-i,0,0,Math.PI*2);g.fill();g.restore()}
 }
 if(dc.encounter==='fish'||s==='entry'){
  g.save();g.translate(1274,579);g.scale(dc.encounter==='fish'?-1:1,1);g.strokeStyle='#63c4edcf';g.lineWidth=3;g.beginPath();g.moveTo(-27,0);g.quadraticCurveTo(0,-22,24,0);g.quadraticCurveTo(0,23,-27,0);g.lineTo(-41,-13);g.lineTo(-41,20);g.closePath();g.stroke();g.restore()
 }
 if(lamp){glow(1165+viewX*600,550+viewY*480,138,'#ffe7a832')}
 g.restore()
}

let musicBus,weatherBus,fxBus;
function mix(){if(!ctx||!musicBus)return;for(let [node,val] of [[musicBus,pref.music],[weatherBus,pref.weather],[fxBus,pref.fx]])node.gain.setTargetAtTime(val/75,ctx.currentTime,.04)}
function hiss(duration,freq,gain,delay=0,pan=0){
 if(!ctx||!noise||!on||!fxBus)return;
 let t=ctx.currentTime+delay,n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain();n.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=.8;
 a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(gain,t+duration*.16);a.gain.exponentialRampToValueAtTime(.0001,t+duration);
 n.connect(f).connect(a);if(ctx.createStereoPanner){let p=ctx.createStereoPanner();p.pan.value=pan;a.connect(p).connect(fxBus)}else a.connect(fxBus);n.start(t);n.stop(t+duration+.01)
}
function motif(){
 if(!on||!ctx||modal.open||atlas.open||document.hidden||talking||Date.now()<quietUntil)return;
 let danger=dc.dread>=4||fatal.includes(here)||['Vault','Patrol','Grate','Stairs'].includes(here);
 let chord=chap===5?endChords[here].map(f=>f*.5):danger?[82.4,87.3,123.47]:[110,164.81,220,246.94,329.63];
 chord.forEach((f,i)=>tone(f,2.3,.038,i*.31,f,'sine',musicBus));
 if(danger){for(let d of [0,1.25,2.5]){tone(79,.24,.19,d,46);tone(71,.18,.13,d+.25,52)}hiss(1.1,680,.105,.55,-.4)}
}
setInterval(motif,4900);
function describeSound(){
 clearTimeout(subtitleClock);caption.textContent='';if(here==='Start')return;
 let note=({coast:'Waves against the pier',radio:'Static on the line',bot:'Wheels on steel',engine:get('powerOff')?'The turbine slows':'A low mechanical rumble',flood:'Water moving under the steps',mira:'Water drips from the grate',tower:'Wind through the aerials',reel:'Tape passing over the heads',dawn:'A ferry horn',shaft:'The lift shudders',archive:'A second radio answers',entry:'Footsteps on wet tile',junction:'Footsteps through the hall'})[scene];
 if(fatal.includes(here)){note='A low impact. Silence.';tone(120,1.25,.35,0,32);hiss(.62,220,.55)}
 else if(here==='Knock')note='Two knocks, then five';
 else if(['entry','junction','shaft','flood'].includes(scene)){for(let i=0;i<3;i++){hiss(.28,scene==='flood'?880:360,.33,.33*i,i%2?.45:-.4);hiss(.33,620,.08,.33*i+.16,.3)}}
 else if(['radio','tape','reel','archive'].includes(scene)){hiss(.65,1940,.18,0,-.3);hiss(.25,1120,.11,.46,.4)}
 else if(scene==='bot'){tone(275,.55,.11,0,410,'triangle');hiss(.7,540,.18)}
 else if(scene==='coast'||scene==='dawn'){tone(110,2,.24,0,107);tone(147,2,.11,0,145)}
 if(note&&!showing){caption.textContent='[ '+note+' ]';subtitleClock=setTimeout(()=>caption.textContent='',3300)}
}

const tracks=["answer","here","late","sea","again","flood","hush","call","count","real","eli","lastword","twelve","wake","lock","echoes","air","keys"];
const lines={
 wake:'Little fish. Can you hear me?',call:'Little fish. If you’re hearing this, I need you to come down.',
 real:'Little fish. If you’re hearing this, I need you to come down to the harbor on Sunday. I finally fixed the chain. Bring that blue bike. I won’t let go this time.',
 eli:'Whoever just tuned in, can you hear me? I’m below the tide room. The water’s up to the bench.',
 count:'Eleven. Wait. Where’s Mira? We’re missing one.',lock:'Seal the lower gallery. Keep those instruments running.',
 flood:'Water coming through the south wall. I’m still down here.',here:'You said you’d come. I’ve got the recorder. Her last message is still on it.',
 late:'You always look down at the pedals. Look at me instead.',keys:'Three knocks. That’s me. Anything after that, don’t answer.',
 answer:'Station nine. We are receiving you. Tell me who is still down there.',hush:'Keep the pump on. Let the grid go dark.',
 air:'There’s a ship on the other side of the glass. I can see you waving.',again:'You already came for me. This time let me come for you.',
 twelve:'Count the coats, little fish. Now count the people.',lastword:'I can hold the seat if you want.',
 echoes:'I heard your voice in here yesterday. You said the same words.'
};
const endChords={Alone:[220,207,155,110],Names:[196,247,294,392],Sunday:[247,330,415,494,660],Last:[165,196,247,330,294],Zero:[220,330,466,659,440],Witnesses:[220,330,392,494,659],Echo:[330,494,554,659,988]};
let talking=null,seaNode,seaGain,voiceToken=0,fadeTimer,quietUntil=0;
const buffers=new Map();
function buffer(key){
 if(!buffers.has(key)){
  // Sounds load on first use; a missing file or blocked fetch just means silence.
  buffers.set(key,(tracks.includes(key)?fetch('media/audio/'+key+'.mp3'):Promise.reject()).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ctx.decodeAudioData(b)).catch(()=>null))
 }
 return buffers.get(key)
}
function stopLine(){
 voiceToken++;clearTimeout(fadeTimer);
 if(talking){try{talking.stop()}catch{}talking=null}
 body.classList.remove('speaking')
}
async function playLine(key){
 stopLine();let id=voiceToken;
 if(!modal.open&&!showing&&pref.sub){
  clearTimeout(subtitleClock);caption.textContent=lines[key];subtitleClock=setTimeout(()=>caption.textContent='',Math.max(4200,lines[key].length*75))
 }
 if(!ctx||!on||!pref.voice||!pref.fx||!ctx.decodeAudioData)return;
 let buf=await buffer(key);if(!buf||id!==voiceToken||!on||!pref.voice)return;
 talking=ctx.createBufferSource();talking.buffer=buf;let boost=ctx.createGain();boost.gain.value=1.32;
 talking.connect(boost).connect(fxBus);talking.onended=()=>{if(voiceToken===id){body.classList.remove('speaking');talking=null}};
 body.classList.add('speaking');hiss(.29,1710,.055);talking.start(ctx.currentTime+.07)
}
async function surf(){
 if(!ctx||!ctx.decodeAudioData)return;
 if(!seaNode){
  let buf=await buffer('sea');if(!buf||seaNode)return;
  seaNode=ctx.createBufferSource();seaNode.buffer=buf;seaNode.loop=true;seaGain=ctx.createGain();seaGain.gain.value=0;
  seaNode.connect(seaGain).connect(weatherBus);seaNode.start()
 }
 seaGain.gain.setTargetAtTime(['coast','dawn','harbor','empty','bike'].includes(scene)?.54:dc.tide>1&&chap===3?.19:0,ctx.currentTime,.65)
}
function hush(){
 quietUntil=Date.now()+3700;
 if(!ctx||!on)return;
 const t=ctx.currentTime;for(let bus of [weatherBus,musicBus,fxBus]){
  bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,.19)
 }
}
function sceneAudio(){
 stopLine();quietUntil=0;mix();surf();let s=sceneSerial;
 if(here==='Cutoff'){
  hush();setTimeout(()=>{if(s!==sceneSerial)return;mix();if(!on)return;for(let d of [0,.36,.72]){tone(195,.21,.33,d,62,'triangle');hiss(.12,220,.26,d,.52)}},3100)
 }
 if(dc.encounter&&activeMap()){
  hiss(.85,320,.19,.3,-.8);hiss(.53,425,.13,1.05,.72);tone(98,.95,.07,.55,55)
 }
 const key=({Ferry:'wake',Voice:'call',Booth:get('promise')?'here':null,Message:'real',Together:'real',Broadcast:'answer',Signal:'again',Evidence:'lock',ZeroDesk:'air'})[here];
 if(key){playLine(key);if(here==='Voice')fadeTimer=setTimeout(()=>{if(sceneSerial===s&&!modal.open&&!atlas.open)playLine('eli')},3720)}
}
modal.addEventListener('close',()=>{
 if(modal.open)return;
 if(talking)stopLine();
 if(here==='Broadcast'&&((get('verified')&&get('routeVent')&&!story.querySelector('[to="Check"]'))||(get('rebroadcast')&&!story.querySelector('[to="Signal"]'))))go('Broadcast')
});

function journal(){
 let task=chap===1?'Tune the receiver and reach the junction.':chap===2?(!get('hasKey')?'Find the exit card in east Stores. ':'' )+(!get('powerOff')?'Balance the west turbine tanks. ':'')+(get('hasKey')&&get('powerOff')?'Go north. The incident reel in Stores is optional.':''):chap===3?'Decide whether to descend. Find the listening room to reach Eli.':chap===4?'Bring the rescue lift down and reach the harbor transmitter.':'Choose another route to change the ending.';
 let data=[['Current objective',task]];
 if(chap>=2)data.push(['Station map','West — Generator  /  East — Stores  /  North — Counting booth. Stairs below the booth lead to the listening room.']);
 if(get('marked'))data.push(['Brass rubbing','Wave 7  •  Bell 2  •  Eye 5']);
 if(get('hasKey'))data.push(['Exit card','Mira Vale • Orange crew pass']);
 if(get('powerOff'))data.push(['Power','Wheel stopped. Emergency battery active.']);
 if(get('hasLog'))data.push(['Incident reel','23:58 warning  /  00:00 seal order  /  00:07 boat count. Vent diagram on sleeve.']);
 if(get('promise'))data.push(['Radio','You promised Eli you would come down.']);
 if(get('saved'))data.push(['Survivor','Eli is with you. You have Mira’s recorder.']);
 if(get('paired'))data.push(['Statement','Eli recorded his account.']);
 panel('Field notes',data,[btn('Evidence board',evidence),...(!pref.radar&&activeMap()?[btn('Deck plans',mapPanel)]:[]),btn('Inspect items',inventory)])
}
function consoleGame(slot,type){
 let box=el('div','puzzle'),controls=el('div','controls'),read=el('div','read'),status=el('div','status',''),actions=el('div','actions'),solved=false;
 const old=resumePuzzle||{};resumePuzzle=null;let state=()=>({});readPuzzle=()=>({...state(),done:solved});slot.replaceWith(box);box.addEventListener('click',()=>queueMicrotask(()=>{if(box.isConnected)autosave()}));box.append(read,controls,status,actions);status.setAttribute('aria-live','polite');
 let next=story.querySelector('passage-link').parentNode;next.hidden=true;
 const fail=msg=>{status.textContent=msg;respond(box,'miss');tone(190,.33,.15,0,99)};
 const win=msg=>{solved=true;status.textContent=msg;status.classList.add('good');box.classList.add('cleared');next.hidden=false;next.classList.add('primary');box.querySelectorAll('button').forEach(b=>b.disabled=true);actions.hidden=true;chime();next.querySelector('passage-link').focus({preventScroll:true});next.scrollIntoView({block:'nearest'})};
 const hintBtn=btn('Hint',()=>assist(type,state(),hint));actions.append(hintBtn);
 if(type==='switch'){
 let pump=old.pump??true,grid=old.grid??true;state=()=>({pump,grid});controls.classList.add('vertical');
 const p=btn('',()=>{pump=!pump;toggle()},'throw'),g=btn('',()=>{grid=!grid;toggle()},'throw');
 function toggle(initial=false){
  for(let [b,name,value] of [[p,'Sump pump',pump],[g,'Grid',grid]]){b.textContent=name+'   /   '+(value?'On':'Off');b.classList.toggle('down',!value);b.setAttribute('aria-pressed',String(value))}
  read.textContent=pump?'Pressure stable':'Warning   /   Rising water';
  if(!initial){tone(115,.3,.22,0,55,'triangle');if(!pump)fail('Water is rising. Restore the pump.');else if(!grid)win('Grid offline  /  Pump running');else status.textContent=''}
 }
 controls.append(p,g);toggle(true);
 }else if(type==='reader'){
 let front=!!old.front;state=()=>({front});
 let card=btn('',()=>{front=!front;draw()},'idcard');
 function draw(){card.textContent=front?'▣   M. VALE    /    09':'▥   NORTH SOUND   ▥';read.textContent=front?'Portrait up':'Magnetic strip up';card.classList.toggle('front',front)}
 controls.append(card);draw();actions.prepend(btn('Turn card',()=>card.click()),btn('Slide card',()=>front?win('Identity accepted'):fail('No portrait. Turn the card first.'),'go'))
 }else if(type==='signal'||type==='code'){
 let target=type==='signal'?'314':cabinetCode(),digits=old.digits||(type==='code'&&(visits.includes('Landing')||dc.log.some(l=>l.n===257))?[+cabinetCode()[0],0,0]:[0,0,0]),busy=false;state=()=>({digits});
 if(type==='signal'){
 const play=btn('▶  Play signal',()=>{
 if(busy||solved)return;busy=true;play.disabled=true;let serial=sceneSerial;let t=0;read.replaceChildren();
 for(let k of [3,1,4]){let cluster=el('span','cluster');read.append(cluster);for(let j=0;j<k;j++){let flash=el('i','pulse');cluster.append(flash);let wait=t;setTimeout(()=>{if(serial!==sceneSerial||solved)return;tone(704,.18,.15);flash.classList.add('lit')},wait);t+=310}t+=480}
 setTimeout(()=>{busy=false;play.disabled=solved;play.textContent='▶  Replay'},t-490)
 });actions.prepend(play);read.textContent='Waiting for signal';
 }else read.textContent=dc.plus?'WAVE   /   BELL   /   EYE':'BELL     /     EYE     /     WAVE';
 function draw(){controls.replaceChildren();digits.forEach((v,i)=>{let col=el('div','digit');for(let delta of [1,0,-1]){
 if(!delta){col.append(el('strong','',v));continue}
 let b=btn(delta>0?'+':'−',()=>{digits[i]=(digits[i]+delta+10)%10;col.querySelector('strong').textContent=digits[i];respond(col.querySelector('strong'),'dial');status.textContent='';tone(260+digits[i]*33,.13,.075)});b.setAttribute('aria-label',(delta>0?'Increase ':'Decrease ')+'digit '+(i+1));col.append(b)
 }controls.append(col)})}draw();
 actions.append(btn(type==='signal'?'Tune':'Unlock',()=>digits.join('')===target?win(type==='signal'?'Channel 314  /  Connected':'Card cabinet unlocked'):fail('No match. Adjust the digits and try again.'),'go'))
 }else if(type==='water'){
 let vol=old.vol||[6,2,0],cap=[8,5,3],sel=old.sel??-1,prev=old.prev||[];state=()=>({vol,sel,prev});
 let oldVol=vol.slice();function draw(){read.textContent='Goal   A 4   /   B 4   /   C 0';controls.replaceChildren();vol.forEach((v,i)=>{
 let b=btn('ABC'[i]+'   '+v+' / '+cap[i],()=>{
 if(sel<0){if(!v)return fail('This tank is empty.');sel=i;status.textContent='From '+'ABC'[sel]+'   /   Choose a destination.'}
 else if(sel===i){sel=-1;status.textContent='Choose a source.'}
 else{let amt=Math.min(cap[i]-vol[i],vol[sel]);if(!amt)return fail('Full tank. Choose another destination.');prev.push([...vol]);vol[i]+=amt;vol[sel]-=amt;sel=-1;status.textContent='Moved '+amt+'. Choose a source.';tone(190,.48,.12,0,450)}
 draw();controls.children[sel>=0?sel:i].focus({preventScroll:true});if(vol.join('')==='440')win('Balanced  /  Cutoff available')
 },'tank'+(sel===i?' picked':''));b.setAttribute('aria-pressed',sel===i);b.setAttribute('aria-label','Tank '+'ABC'[i]+', '+v+' of '+cap[i]+', goal '+[4,4,0][i]);b.style.setProperty('--level',100*v/cap[i]+'%');b.style.setProperty('--lastLevel',100*oldVol[i]/cap[i]+'%');oldVol[i]=v;controls.append(b)
 })}draw();
 actions.prepend(btn('Reset',()=>{prev=[];vol=[6,2,0];sel=-1;status.textContent='';draw()}),btn('Undo',()=>{vol=prev.pop()||vol;sel=-1;status.textContent='';draw()}))
 }else if(type==='tape'){
 let seq=[];state=()=>({seq});read.textContent='1  —     2  —     3  —';let list=['00:07 • Boat count','23:58 • Warning','00:00 • Seal'];controls.classList.add('vertical');
 list.forEach((label,i)=>{let b=btn(label,()=>{seq.push(i);playLine(['count','flood','lock'][i]);b.disabled=true;read.textContent=seq.map(n=>list[n].slice(0,5)).join('   →   ');if(seq.length===3){if(seq.join('')==='120')win('Reel restored');else fail('The tape jumps in time. Reset and try again.')}});controls.append(b)});
 actions.prepend(btn('Reset',()=>{seq=[];read.textContent='1  —     2  —     3  —';status.textContent='';[...controls.children].forEach(b=>b.disabled=false)}))
 ;(old.seq||[]).forEach(i=>controls.children[i].click());
 }else if(type==='pairs'){
 let a=null,count=0,hold=false;state=()=>({matches:[...controls.children].map(b=>b.classList.contains('match'))});let order=pairOrder();read.textContent='0 / 3 pairs';controls.classList.add('pairs');
 order.forEach((v,i)=>{let b=btn(String(i+1),()=>{if(hold||a===i)return;let f=[247,330,494,660][v];tone(f,.65,.22);b.textContent=['▂▅▇','▇▅▂','▂▇▂','▇▂▇'][v];b.classList.add('picked');
 if(a===null){a=i;return}let other=controls.children[a];
 if(v===order[a]){count++;other.disabled=b.disabled=true;other.className=b.className='match';a=null;read.textContent=count+' / 3 pairs';if(count===3)win('All three matched. The latch releases.')}
 else{hold=true;setTimeout(()=>{b.textContent=i+1;other.textContent=a+1;b.classList.remove('picked');other.classList.remove('picked');hold=false;a=null},1180)}
 });if(visits.includes('Boat')&&v===order[0]){b.classList.add('salt');b.title='Salt mark';b.setAttribute('aria-description','Salt mark')}controls.append(b)})
 ;(old.matches||[]).forEach((m,i)=>{if(m){let b=controls.children[i];b.className='match';b.disabled=true;b.textContent=['▂▅▇','▇▅▂','▂▇▂','▇▂▇'][order[i]];count+=.5}});read.textContent=count+' / 3 pairs';
 }else if(type==='lift'){
 let val=old.val||0,seq=old.seq||[];state=()=>({val,seq});function draw(){read.textContent='Level '+val+' / 5     •     Moves '+seq.length+' / 4';status.textContent=seq.join('   →   ')}
 draw();[3,-1,0].forEach((v,i)=>{let label=['+3','−1','Hold'][i];controls.append(btn(label,()=>{if(seq.length===4)return fail('Undo a move or reset the levers.');if(val+v<0||val+v>6)return fail('Outside the shaft. Try a different lever.');val+=v;seq.push(label);draw();tone(100+val*60,.39);if(seq.length===4){if(val===5)win('Car aligned  /  Doors open');else fail('Missed the landing. Undo a move to adjust.')}}))});actions.prepend(btn('Reset',()=>{val=0;seq=[];draw()}),btn('Undo',()=>{if(seq.length)val-=({'+3':3,'−1':-1,Hold:0})[seq.pop()];draw()}))
 }
 if(old.done&&!solved)win('Restored  /  Complete');
}
function refresh(){
 let name=get('passage.name'),root=story.firstElementChild;
 if(!root||root.dataset.ready||!places[name]||!root.querySelector('h1'))return;
 endShow();readPuzzle=()=>null;root.dataset.ready='1';sceneSerial++;here=name;[scene,chap,kind,hint]=places[name];
 const artNode=$('#art'),was=getComputedStyle(artNode).backgroundImage;
 body.dataset.scene=(name==='North'&&get('powerOff'))?'entry':scene;
 // The old picture dissolves from the top down over the new one, like a signal coming in.
 if(pref.motion&&was!=='none'&&was!==getComputedStyle(artNode).backgroundImage){const fade=el('div','was');fade.style.setProperty('--was',was);artNode.prepend(fade);setTimeout(()=>fade.remove(),700)}body.dataset.chapter=chap;body.classList.toggle('cover',!chap);
 notes.hidden=!chap;gear.hidden=!!chap;menu.hidden=!chap;
 let title=root.querySelector('h1'),tag=el('div','tag',!chap?'Director’s Cut   /   Harvey Rayhanson':chap===5?'Ending  0'+(ending.indexOf(name)+1)+'  /  07':'0'+chap+'   /   '+sections[chap]);
 title.before(tag);if(!chap)title.innerHTML='<small>The</small>Abandoned<br>Facility<span>.</span>';
 let choices=[...root.querySelectorAll('passage-link')];choices.forEach((a,i)=>{a.dataset.no='0'+(i+1);a.parentElement.classList.add('choice');if(!i&&(!chap||choices.length===1))a.parentElement.classList.add('primary')});
 foot.replaceChildren();
 if(!chap){foot.append(el('span','','North Atlantic    /    Station 09    •    3.2'),el('span','','Headphones recommended'))}
 else{let steps=el('div','steps');for(let i=1;i<5;i++)steps.append(el('i',i<=chap?'done':''));foot.append(steps,el('span','',chap===5?'End of transmission':chap===1?'Channel 314   /   Station 09'.replace('Channel 314',visits.includes('Voice')||name==='Voice'?'Channel 314':'Receiver'):[get('hasKey')?'Card ✓':'No card',get('powerOff')?'Grid off':'Grid on',get('hasLog')?'Reel ✓':'',get('saved')?'Eli ✓':''].filter(Boolean).join('   /   ')))}
 let slot=root.querySelector('.console-slot');if(slot)consoleGame(slot.parentElement,kind);
 record();decorate(root,title,tag);trimScene(root);trackPosition();ambience();effect();sceneAudio();window.scrollTo(0,0);
}
new MutationObserver(refresh).observe(story,{childList:true,subtree:true});refresh();
})();
