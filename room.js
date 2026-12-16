(()=>{
const room=document.createElement('dialog'),e=escapeHtml;
room.id='room';room.setAttribute('aria-labelledby','roomTitle');document.body.append(room);
const get=id=>room.querySelector('#'+id);
let role,step,left,until,tick,delay,rows,round;
const fields=['Situation','Task','Action','Result'];
const labels=['Set the scene','What was your goal?','What did you personally do?','What changed? Include a real number if available.'];
const empty=()=>Array.from({length:4},()=>['','','','']);
function questions(){
 const [company,title,,,,fit]=jobById(role);
 const data=/analytics|data|report|sql/i.test(title+' '+fit);
 return [
 ['Introduction','Why does this role at '+company+' fit your MIS background?','Connect one requirement to a project. Finish with what you want to learn.'],
 ['Project',data?'Tell me about a time you found a problem in a dataset. How did you verify your fix?':'Tell me about a process you mapped. Where was the bottleneck and what would you change?',data?'Consider a budget spreadsheet, a SQL query or a dashboard.':'Use a Miro map. Explain the handoff and how you would test a change.'],
 ['Teamwork','Describe a time you explained a technical or budget decision to someone who disagreed.','Describe the tradeoff, the evidence you showed and what the team decided.'],
 ['First week','How would you approach your first '+(data?'report with conflicting totals':'request to improve a business system')+' at '+company+'?',data?'Clarify the metric, check duplicates and reconcile totals with the source.':'Identify users, document requirements and agree on one success measure.']
 ]
}
function read(key){
 try{return JSON.parse(state.entries[role]?.[key]||'null')}catch{return null}
}
function storeRoom(key,value){
 const rec=state.entries[role]??={};rec[key]=JSON.stringify(value);
 try{if(!save())throw Error();return true}catch{get('roomMsg').textContent='Browser save failed. Export your answers from the tracker before leaving.';return false}
}
function flush(){
 if(!delay)return;clearTimeout(delay);delay=null;
 if(storeRoom('practiceDraft',rows))get('roomMsg').textContent='Draft saved in this browser.'
}
function stop(){clearInterval(tick);tick=null}
function paint(){
 get('digits').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
 get('clock').style.setProperty('--left',left/round*100+'%');
 get('timer').textContent=tick?'Pause':left===round?'Start timer':'Resume';
 if(!left){stop();get('timer').textContent='Restart';get('roomMsg').textContent='Time is up. Keep writing or move to the next question.'}
}
function reset(){stop();left=round;paint()}
function progressRoom(){
 const n=rows.filter(a=>a.some(x=>x.trim())).length;
 get('completion').value=n;get('answered').textContent=n+' of 4 answered';
 get('words').textContent=rows[step]?.join(' ').trim().split(/\s+/).filter(Boolean).length+' words'
}
function notes(){
 return questions().map((q,i)=>q[1]+'\n'+rows[i].map((x,j)=>x.trim()?((i===1||i===2)?fields[j]+': ':'')+x:'').filter(Boolean).join('\n')).join('\n\n')
}
function history(){
 const h=read('practiceHistory');return Array.isArray(h)?h.filter(v=>typeof v==='string'):[]
}
function showHistory(){
 get('past').innerHTML=history().map(x=>'<details><summary>'+e(x.split('\n')[0])+'</summary><pre>'+e(x)+'</pre></details>').join('')||'No sessions saved for this role yet.'
}
function draw(){
 stop();const [name,prompt,tip]=questions()[step],star=step===1||step===2;
 get('work').innerHTML='<div class="tools">'+questions().map((q,i)=>'<button class="quiet" aria-pressed="'+(i===step)+'" data-step="'+i+'">'+(i+1)+' · '+q[0]+'</button>').join('')+'</div>'+
 '<div class="stage"><div><small>QUESTION '+(step+1)+' / 4</small><h3 tabindex="-1" id="prompt">'+e(prompt)+'</h3></div><div class="clock" id="clock"><b id="digits"></b></div></div>'+
 '<div class="tools"><button id="timer">Start timer</button><button id="reset" class="quiet">Reset</button><button class="quiet" id="duration">'+round+' seconds · change</button><span id="words"></span></div>'+
 '<details><summary>Show a coaching hint</summary>'+e(tip)+'</details><section>'+(star?'<strong>Build a STAR answer</strong><div class="answers">':'')+
 (star?fields:['Your answer']).map((f,i)=>'<label>'+f+'<textarea data-answer="'+i+'" placeholder="'+(star?labels[i]:'Write your answer or notes here…')+'" rows="'+(star?3:5)+'">'+e(rows[step][i])+'</textarea></label>').join('')+(star?'</div>':'')+
 '</section><div class="tools"><button id="advance">'+(step===3?'Review answers':'Next question →')+'</button><button class="quiet" id="archiveRound">Save session</button><button class="quiet" id="newRound">New draft</button></div><details id="review"><summary>Review all answers</summary><pre id="transcript"></pre></details>';
 get('review').ontoggle=()=>{if(get('review')?.open)get('transcript').textContent=notes()};
 reset();progressRoom()
}
function loadRole(){
 step=0;const r=read('practiceDraft');
 rows=Array.isArray(r)&&r.length===4&&r.every(a=>Array.isArray(a)&&a.length===4&&a.every(x=>typeof x==='string'))?r:empty();
 get('roomMsg').textContent='Practice in writing or ASL. No camera or microphone needed.';
 get('contextFit').textContent=jobById(role)[5];draw();showHistory()
}
function launch(id){
 const roles=allJobs().filter(r=>r.id===id||!state.entries[r.id]?.archived);
 const rank=r=>state.entries[r.id]?.progress==='Interview'?0:state.entries[r.id]?.favorite?1:r.job[4]==='Open'?2:3;
 roles.sort((a,b)=>rank(a)-rank(b));if(!roles.length)return alert('Restore or add a role to practice.');
 role=id||roles[0].id;round=90;
 room.innerHTML='<button style="float:right" id="leave">Close ×</button><h2 id="roomTitle">Interview room</h2><label>Practice for a role<select id="chooseRole">'+roles.map(r=>'<option value="'+e(r.id)+'">'+e(r.job[0]+' · '+r.job[1])+'</option>').join('')+'</select></label><details><summary>Role summary</summary><p id="contextFit"></p></details><div class="tools"><strong id="answered"></strong><span id="roomMsg" role="status"></span></div><progress id="completion" max="4" aria-label="Questions answered"></progress><div id="work"></div><section><h3>Practice history</h3><small>Last 10 saved sessions for this role · Included in Export Data</small><div id="past"></div></section><section id="case"></section>';
 get('chooseRole').value=role;get('chooseRole').onchange=()=>{flush();role=get('chooseRole').value;loadRole()};
 loadRole();challenge();room.showModal();room.scrollTop=0
}
room.onclose=()=>{flush();stop()};
room.oninput=ev=>{
 const i=ev.target.dataset.answer;if(i===undefined)return;
 rows[step][i]=ev.target.value;progressRoom();get('transcript').textContent=notes();
 clearTimeout(delay);delay=setTimeout(flush,500);get('roomMsg').textContent='Saving…'
};
window.addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
room.onclick=ev=>{
 const b=ev.target.closest('button');if(!b)return;
 if(b.id==='leave'){room.close();return}
 if(b.id==='timer'){
 if(tick){stop();paint();return}
 if(!left)left=round;until=Date.now()+left*1000;
 tick=setInterval(()=>{left=Math.max(0,Math.ceil((until-Date.now())/1000));paint()},250);paint();return
 }
 if(b.id==='reset')return reset();
 if(b.id==='duration'){round=round===90?120:round===120?60:90;return reset()}
 flush();
 if(b.dataset.step!==undefined||b.id==='advance'){
 if(b.id==='advance'&&step===3){stop();paint();get('review').open=true;get('review').scrollIntoView();return}
 step=b.id==='advance'?step+1:Number(b.dataset.step);draw();get('prompt').focus()
 }
 if(b.id==='archiveRound'){
 if(!rows.flat().some(x=>x.trim())){get('roomMsg').textContent='Write an answer first.';return}
 if(storeRoom('practiceHistory',[new Date().toLocaleString()+'\n'+notes(),...history()].slice(0,10))){
 showHistory();get('roomMsg').textContent='Session saved.';b.textContent='✓ Session saved'}
 }
 if(b.id==='newRound'&&confirm('Clear this draft? Saved sessions will stay in your history.')){
 rows=empty();storeRoom('practiceDraft',rows);loadRole()
 }
};
function challenge(){
 const data=['Catering','Supplies','Venue'].map(x=>[x,100+Math.floor(Math.random()*10)*25]);
 const high=Math.floor(Math.random()*3);
 data.forEach((a,i)=>a.push(a[1]+(i===high?1:-1)*(10+5*Math.floor(Math.random()*9))));
 const amount=data.reduce((n,a)=>n+a[2]-a[1],0);
 get('case').innerHTML='<h3>Bonus case · Event budget</h3><p>Which team overspent? Calculate total actual minus total planned, including savings.</p><table><tr><th>Team</th><th>Planned ($)</th><th>Actual ($)</th></tr>'+data.map(a=>'<tr>'+a.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table><label>Team<select id="team"><option value="">Choose team</option>'+data.map(a=>'<option>'+a[0]+'</option>').join('')+'</select></label><label>Total variance ($) <input type="number" id="variance"></label><div class="tools"><button id="gradeCase">Check answer</button><button id="shuffleCase" class="quiet">New case</button></div><p role="status" id="feedback"></p><details><summary>See solution and SQL</summary><p>'+data[high][0]+' exceeded its budget. Net variance = '+data.map(a=>'('+a[2]+' − '+a[1]+')').join(' + ')+' = '+amount+'.</p><code>SELECT SUM(actual) - SUM(planned) AS variance FROM budget</code></details>';
 get('shuffleCase').onclick=challenge;
 get('gradeCase').onclick=()=>{const a=get('team').value===data[high][0],b=get('variance').valueAsNumber===amount;
 get('feedback').textContent=a&&b?'Correct! Now explain the result to an event organizer.':!a?'Look for the row where actual exceeds planned.':'Team correct. Subtract the full planned column from the full actual column.'}
}
document.getElementById('practice').onclick=()=>launch();
jobs.addEventListener('click',ev=>{if(ev.target.closest('[data-practice]'))launch(ev.target.closest('article').dataset.index)})
})();
