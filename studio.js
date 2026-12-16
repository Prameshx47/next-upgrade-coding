const desk=document.getElementById('studio'), deskBody=document.getElementById('studioBody'), picked=new Set();
const skillRules=[
 ['Excel',/\bexcel\b/i,'Show a budget variance calculation and explain how you checked the totals.'],
 ['SQL',/\bsql\b/i,'Prepare a query that groups expenses by category and flags overspending.'],
 ['GitHub',/\bgit(hub)?\b/i,'Link a project README with a screenshot and setup steps.'],
 ['Miro / process mapping',/\bmiro\b|process mapping|systems mapping/i,'Walk through a process map and identify one bottleneck.'],
 ['Data analysis',/analytics|data analy|reporting|dashboards?/i,'Explain how you turned a spreadsheet into a recommendation.'],
 ['MIS',/\bmis\b|information systems|business systems/i,'Describe how a system change affects people, data and workflow.']
];
function skillsIn(t){return skillRules.filter(x=>x[1].test(t))}
function skillChips(t){return skillsIn(t).map(x=>'<span class="chip">'+x[0]+'</span>').join('')}
function candidates(rows,region=''){
 return rows.filter(({job,record,deadline,track})=>!record.archived && pending(record) &&
 (record.posting??job[4])==='Open' && (!deadline||!isOverdue(deadline)) &&
 (!region||new RegExp(region,'i').test(job[2])) &&
 (['MIS and IT','Analytics'].includes(track)||/information systems|business analyst|data analy|\bmis\b|business systems|IT intern/i.test(job[1]+' '+job[5])))
 .map(r=>{
 const t=r.job[1]+' '+r.job[5], local=/, (ON|NY|PA|OH|IN)\b|Austin|Toronto|Brampton|Ontario\b/i.test(r.job[2]);
 return {...r,local,score:skillsIn(t).length*2+Number(local)*2+Number(!!r.record.favorite)+Number(daysLeft(r.deadline)<8)}
 }).sort((a,b)=>b.score-a.score||(a.deadline||'9999').localeCompare(b.deadline||'9999'))
}
function studioPulse(rows){
 document.getElementById('pulse').textContent=candidates(rows).length+' open MIS-related matches on file · '+rows.filter(r=>r.record.favorite&&!r.record.archived).length+' favorites';
 const f=document.getElementById('funnel-counts');
 f.innerHTML=stagesForBoard.map((s,i)=>'<span><b>'+Number(f.textContent.split(' · ')[i]?.split(' ')[1]||0)+'</b>'+s+'</span>').join('');
}
function compareControl(id){return '<button type="button" class="pair" aria-pressed="'+picked.has(id)+'" data-pick="'+escapeHtml(id)+'">'+(picked.has(id)?'✓ Selected':'+ Compare')+'</button>'}
function syncPicked(){
 document.querySelectorAll('[data-pick]').forEach(b=>{const on=picked.has(b.dataset.pick);b.textContent=on?'✓ Selected':'+ Compare';b.setAttribute('aria-pressed',on)});
 document.getElementById('compareBtn').textContent='Compare ('+picked.size+')';
 const go=document.getElementById('goCompare');if(go)go.textContent='Compare ('+picked.size+')';
}
function openDesk(title,markup){
 document.getElementById('studioTitle').textContent=title;deskBody.innerHTML=markup;
 if(!desk.open)desk.showModal();desk.scrollTop=0;
}
function roleTile(r,n){
 const [company,title,place,term,status,fit,access,url]=r.job,e=escapeHtml,id=e(r.id),rec=r.record;
 return '<section>'+compareControl(r.id)+'<p class="tag">'+(n?'#'+n+' · ':'')+e(company)+'</p><h3>'+e(title)+'</h3><p>'+e(place)+' · '+e(term)+'</p>'+skillChips(title+' '+fit)+'<p>'+e(fit)+'</p><p><b>Deadline</b> '+e(r.deadline||'Check posting')+'<br><b>My target</b> '+e(rec.date||'Unset')+'<br><b>Listing</b> '+e(r.deadline&&isOverdue(r.deadline)?'Deadline passed':rec.posting||status)+'</p><p><b>Accessibility</b> '+e(access||'Check with employer')+'</p><div class="tools"><button data-reveal="'+id+'">View card</button><button data-analyze="'+id+'">Prep tips</button><a target="_blank" rel="noopener" href="'+e(safeUrl(url))+'">Source ↗</a></div></section>'
}
function deskRows(){return allJobs().map(r=>({...r,record:state.entries[r.id]||{}}))}
function ranking(){
 openDesk('Top matches','<p>Open MIS-related roles on file, across all filters. Check the source before applying. Each skill group adds 2 points, preferred locations add 2, favorites and deadlines within a week add 1 each. Eligibility still needs review.</p><div class="tools"><select aria-label="Match region" id="deskArea"><option value="">All locations</option><option value="Austin|Round Rock">Austin area</option><option value="Toronto|Brampton|Ontario|, ON">Ontario</option><option value=", (NY|PA|OH|IN)|New York|Ohio|Pennsylvania|Indiana">NY, PA, OH, IN</option><option value="remote">Remote</option></select><button id="goCompare"></button></div><div id="rankTiles"></div>');
 const area=document.getElementById('deskArea');
 area.onchange=()=>{document.getElementById('rankTiles').innerHTML=candidates(deskRows(),area.value).slice(0,10).map((r,i)=>roleTile(r,i+1)).join('')||'<p>No open matches here. Try all locations.</p>'};
 area.onchange();syncPicked();document.getElementById('goCompare').onclick=compareNow
}
function compareNow(){
 const rows=deskRows().filter(r=>picked.has(r.id));
 openDesk('Compare roles','<p>Select up to three roles with + Compare. Selections stay until you reload.</p><div class="tools"><button id="moreRoles">Browse matches</button><button id="clearPairs">Clear selection</button></div><div class="compareGrid">'+rows.map(r=>roleTile(r)).join('')+'</div>');
 document.getElementById('moreRoles').onclick=ranking;
 document.getElementById('clearPairs').onclick=()=>{picked.clear();syncPicked();compareNow()}
}
function skillLab(t=''){
 openDesk('Skill check','<label>Paste the job description or edit the summary below. This check runs in your browser.<textarea rows="6" id="skillText"></textarea></label><div id="skillResults" aria-live="polite"></div>');
 const input=document.getElementById('skillText');input.value=t;
 input.oninput=()=>{
 const v=input.value,found=skillsIn(v),extra=['Power BI','Tableau','Python','SAP','Salesforce','Snowflake','VBA','Azure'].filter(x=>v.toLowerCase().includes(x.toLowerCase()));
 document.getElementById('skillResults').innerHTML=!v.trim()?'': '<section><h3>'+found.length+' of 6 skill groups mentioned</h3>'+skillChips(v)+'<ul>'+found.map(x=>'<li>'+x[2]+'</li>').join('')+'</ul>'+(extra.length?'<p><b>Other tools to review</b> '+extra.join(', ')+'</p>':'')+'<small>Keyword matches only. Check required skills, graduation dates and work authorization in the original posting.</small></section>'
 };input.oninput()
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 const {pick,reveal,analyze}=b.dataset;
 if(pick!==undefined){
 if(picked.has(pick))picked.delete(pick);else if(picked.size<3)picked.add(pick);else{alert('Remove one selected role to compare another.');return}
 syncPicked();if(desk.open&&desk.querySelector('.compareGrid'))compareNow()
 }
 if(reveal){desk.close();showJob(reveal)}
 if(analyze){const j=jobById(analyze);skillLab(j[1]+'\n'+j[5])}
});
document.getElementById('closeStudio').onclick=()=>desk.close();
document.getElementById('ranked').onclick=ranking;
document.getElementById('skillsLab').onclick=()=>skillLab();
document.getElementById('compareBtn').onclick=compareNow;
document.querySelector('.launch a').onclick=()=>{
 document.getElementById('add').closest('details').open=true;
 document.getElementById('quick-posting').focus()
};
