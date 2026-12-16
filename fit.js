(()=>{
 // Skill rules: shared rules from studio.js plus extras, de-duplicated by name.
 const extraRules=[
 ['Power BI',/\bpower\s?bi\b/i],['Tableau',/\btableau\b/i],['Python',/\bpython\b/i],['SAP',/\bsap\b/i],['Salesforce',/\bsalesforce\b/i],['VBA',/\bvba\b/i],['Azure',/\bazure\b/i],['Finance',/financ(e|ial)|accounting/i],['Project management',/project management|project coordination/i],['Automation',/automat(ion|ing|ed)/i],['JavaScript',/javascript/i],['Databases',/database|postgres|mysql/i],['Power Query',/power query/i],['Jira',/\bjira\b/i],
 ['Data governance',/data (governance|quality|management)/i],['Business analysis',/business (analyst|analysis|process)|process (mapping|improvement)/i],['Data visualization',/dashboard|business intelligence|\bBI\b|visuali[sz]/i],['AI',/\bAI\b|machine learning|artificial intelligence/i]
 ];
 const rules=[...new Map([...skillRules,...extraRules].map(rule=>[rule[0],rule])).values()];
 const find=text=>rules.filter(([,test])=>test.test(text)).map(([name])=>name);
 const el=id=>document.getElementById(id);
 const e=escapeHtml;
 const regions=[['All locations','all'],['Ontario','ontario'],['NY, PA, OH, IN','northeast'],['Austin area','austin'],['Remote','remote']];
 el('fitLaunch').onclick=()=>{
 openDesk('Résumé match',`<div id="fitDesk"><p>Paste a skills section or select skills you can demonstrate. Text stays in this tab and clears when you close the dialog.</p>
 <label>Résumé or project highlights<textarea autocomplete="off" spellcheck="false" rows="3" id="fitText" placeholder="Excel, SQL, Power BI…"></textarea></label>
 <p id="fitDetected"><small>Skills found in your text are added to the buttons you pick below.</small></p>
 <div class="tools" id="fitSkills">${rules.map(([name],i)=>'<button type="button" data-fit="'+i+'" aria-pressed="false">'+e(name)+'</button>').join('')}</div>
 <div class="tools"><label>Region <select id="fitRegion">${regions.map(([label])=>'<option>'+e(label)+'</option>').join('')}</select></label><label><input type="checkbox" id="fitVerify"> Include leads to verify</label><button type="button" id="fitCopy">Copy shortlist</button><button type="button" id="fitReset">Clear</button></div>
 <p id="fitCount" role="status"></p><div id="fitResults"></div></div>`);
 const input=el('fitText'),region=el('fitRegion'),verify=el('fitVerify'),buttons=[...desk.querySelectorAll('[data-fit]')];
 // Skills you toggle by hand persist while you type; text detection only adds.
 let manual=new Set(),detected=new Set(),limit=6,matches=[];
 const selected=()=>new Set([...manual,...detected]);
 function score(hits,gaps){return Math.round(100*hits.length/(hits.length+gaps.length))}
 function refresh(){
 const chosen=selected();
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(chosen.has(rules[i][0]))));
 el('fitDetected').innerHTML=detected.size?'<small>Found in your text · '+[...detected].map(e).join(', ')+'</small>':'<small>Skills found in your text are added to the buttons you pick below.</small>';
 matches=[];
 const area=regions[region.selectedIndex][1];
 for(const row of deskRows()){
 const {job,record,deadline,closing}=row,status=record.posting||job[4];
 if(record.archived||!pending(record)||!(status==='Open'||verify.checked&&status==='To verify'))continue;
 if(deadlineExpired(deadline,closing)||!inRegion(job[2],area))continue;
 const names=find(job[1]+' '+job[5]),hits=names.filter(x=>chosen.has(x)),gaps=names.filter(x=>!chosen.has(x));
 if(hits.length)matches.push({row,status,hits,gaps,pct:score(hits,gaps)});
 }
 matches.sort((a,b)=>Number(a.status!=='Open')-Number(b.status!=='Open')||b.pct-a.pct||b.hits.length-a.hits.length||(a.row.deadline||'9999').localeCompare(b.row.deadline||'9999'));
 el('fitCount').textContent=chosen.size?chosen.size+' skills · '+matches.length+' pending roles with shared keywords. Open listings first, then highest keyword overlap. Check requirements and availability with each employer.':'Select a skill or paste your résumé to see matching roles.';
 el('fitCopy').disabled=!matches.length;
 el('fitResults').innerHTML=matches.slice(0,limit).map(({row:r,status,hits,gaps,pct})=>{
 const [company,title,place,,,,,url]=r.job;
 const due=r.deadline?e(r.deadline)+' '+urgency(r.deadline):'Deadline unknown';
 return '<section><strong>'+e(company)+' · '+e(place)+'</strong><h3>'+e(title)+'</h3><p>'+e(status)+' on file · '+due+'</p><p><label>Keyword overlap '+pct+'% <meter min="0" max="100" low="40" high="70" optimum="100" value="'+pct+'">'+pct+'%</meter></label></p><p><b>Shared</b> · '+hits.map(e).join(', ')+'</p><p>To build or highlight · '+(gaps.map(e).join(', ')||'None detected')+'</p><div class="tools"><button type="button" data-reveal="'+e(r.id)+'">View card</button>'+compareControl(r.id)+'<a href="'+e(safeUrl(url))+'" target="_blank" rel="noreferrer">Check source</a></div></section>'}).join('')+(matches.length>limit?'<button type="button" id="fitMore">Show more ('+(matches.length-limit)+' left)</button>':'');
 if(el('fitMore'))el('fitMore').onclick=()=>{limit+=6;refresh();desk.querySelectorAll('#fitResults section h3')[limit-6]?.setAttribute('tabindex','-1');desk.querySelectorAll('#fitResults section h3')[limit-6]?.focus()};
 }
 input.oninput=()=>{detected=new Set(find(input.value));limit=6;refresh()};
 buttons.forEach((b,i)=>b.onclick=()=>{
 const name=rules[i][0];
 // Un-toggling a detected skill removes it until the text changes again.
 if(selected().has(name)){manual.delete(name);detected.delete(name)}else manual.add(name);
 limit=6;refresh()});
 region.onchange=verify.onchange=()=>{limit=6;refresh()};
 el('fitCopy').onclick=async()=>{
 const text=matches.slice(0,limit).map(({row:r,pct,hits})=>r.job[0]+' · '+r.job[1]+' ('+r.job[2]+')\n  Overlap '+pct+'% · '+hits.join(', ')+(r.deadline?' · Due '+r.deadline:'')+'\n  '+safeUrl(r.job[7])).join('\n\n');
 try{await navigator.clipboard.writeText(text);el('fitCount').textContent='Copied '+Math.min(limit,matches.length)+' roles to the clipboard.'}
 catch{el('fitCount').textContent='Copy unavailable in this browser. Select the results to copy them.'}
 };
 el('fitReset').onclick=()=>{input.value='';region.selectedIndex=0;verify.checked=false;manual.clear();detected.clear();limit=6;refresh()};
 desk.addEventListener('close',()=>{input.value='';manual.clear();detected.clear();matches=[];el('fitDesk')?.remove()},{once:true});
 refresh()
 };
})();
