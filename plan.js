const planRoot = document.querySelector('#plan-content');
const deadlineRoot = document.querySelector('#upcoming');
const hideFinished = document.querySelector('#hide-completed-deadlines');
const communication = document.querySelector('#communication');
const requestASL = document.querySelector('#request-asl');
const accessNotes = document.querySelector('#access-notes');
const focusNotes = document.querySelector('#weekly-focus');
const planStatus = document.querySelector('#plan-status');
let showMoreDeadlines = false;

function starterPlan() {
  return [
    {title:'Check Uline’s junior-standing requirement and tailor your résumé', job:'0', done:'', sub:[{title:'Highlight Excel and finance experience',done:false},{title:'Include your Miro workflow map',done:false}]},
    {title:'Review American Family’s Python or Java requirement', job:'1', done:'', sub:[{title:'Prepare a GitHub sample showing SQL skills',done:false}]},
    {title:'Search RIT Career Connect for MIS, business systems, and analytics roles', job:'', done:'', sub:[{title:'Add promising roles to the tracker and set apply-by dates',done:false}]},
    {title:'Review your communication preferences before interviews', job:'', done:'', sub:[]}
  ];
}
function planItems() {
  return state.plan ??= starterPlan();
}
function validPlanBackup(value) {
  const validStep = step => isRecord(step) && typeof step.title === 'string' &&
    typeof step.job === 'string' && typeof step.done === 'string' && Array.isArray(step.sub) &&
    step.sub.every(sub => isRecord(sub) && typeof sub.title === 'string' && typeof sub.done === 'boolean');
  const prefs = value.communication;
  return (value.plan === undefined || (Array.isArray(value.plan) && value.plan.every(validStep))) &&
    (value.weeklyFocus === undefined || typeof value.weeklyFocus === 'string') &&
    (prefs === undefined || (isRecord(prefs) && typeof prefs.method === 'string' &&
      typeof prefs.asl === 'boolean' && typeof prefs.notes === 'string'));
}
function stepCard(step, index, opportunityOptions) {
  const linked = jobById(step.job);
  const field = (name, label) => '<button type="button" data-plan-action="' + name + '">' + label + '</button>';
  const sub = step.sub.map((item, i) =>
    '<label><input type="checkbox" data-sub="' + i + '"' + (item.done?' checked':'') + '> ' + escapeHtml(item.title) + '</label>').join('');
  const editorOptions = opportunityOptions.replace('value="' + escapeHtml(step.job) + '"','value="' + escapeHtml(step.job) + '" selected');
  return '<li class="plan-step" data-step="' + index + '"><label><input type="checkbox" data-plan-field="done"' +
    (step.done?' checked':'') + '> ' + escapeHtml(step.title) + '</label>' +
    (step.done?'<small>Completed ' + escapeHtml(step.done) + '</small>':'') +
    (linked?'<div>' + field('open',escapeHtml(linked[0]) + ' opportunity') + '</div>':'') + sub +
    '<details><summary>Edit step</summary><form data-step-editor><label>Step <input name="title" required maxlength="250" value="' + escapeHtml(step.title) +
    '"></label><label>Linked opportunity <select name="job">' + editorOptions + '</select></label>' +
    '<label>Sub-steps (one per line) <textarea name="sub" rows="3">' + escapeHtml(step.sub.map(item=>item.title).join('\n')) + '</textarea></label>' +
    '<div class="plan-actions"><button>Save changes</button>' + field('up','Move up') + field('down','Move down') + field('delete','Delete step') +
    '</div></form></details></li>';
}
function renderPlan() {
  const plan = planItems();
  const done = plan.filter(step=>step.done).length;
  const options = '<option value="">No linked opportunity</option>' + allJobs().map(({id,job}) =>
    '<option value="' + escapeHtml(id) + '">' + escapeHtml(job[0] + ' · ' + job[1]) + '</option>').join('');
  const cards = plan.map((step,index)=>stepCard(step,index,options));
  planRoot.innerHTML = '<p><strong>' + done + ' of ' + plan.length + ' steps complete</strong></p><progress aria-label="Plan completion" value="' +
    done + '" max="' + Math.max(1,plan.length) + '"></progress><ol>' +
    cards.filter((_,i)=>!plan[i].done).join('') + '</ol>' +
    (done?'<details><summary>Completed (' + done + ')</summary><ol>' + cards.filter((_,i)=>plan[i].done).join('') + '</ol></details>':'');
  document.querySelector('#weekly-suggestions').innerHTML = plan.filter(step=>!step.done).slice(0,4)
    .map(step=>'<li>' + escapeHtml(step.title) + '</li>').join('');
  focusNotes.value = state.weeklyFocus ?? '';
  const prefs = state.communication ?? {};
  communication.value = prefs.method ?? '';
  requestASL.checked = prefs.asl ?? false;
  accessNotes.value = prefs.notes ?? '';
}
function showJob(id, editDate = false) {
  if (!jobById(id)) return;
  // Reveal an explicitly linked card regardless of which browsing filters are active.
  linkedOpportunity = id;
  render();
  const card = jobs.querySelector('[data-index="' + CSS.escape(id) + '"]');
  if (!card) return;
  card.classList.add('linked-card');
  card.scrollIntoView({block:'center'});
  (editDate?card.querySelector('[data-field="date"]'):card.querySelector('h3')).focus();
}
let linkedOpportunity = '';
planRoot.addEventListener('change', event => {
  const input = event.target;
  if (input.dataset.planField !== 'done' && input.dataset.sub === undefined) return;
  const step = planItems()[Number(input.closest('[data-step]').dataset.step)];
  if (input.dataset.sub !== undefined) {
    step.sub[Number(input.dataset.sub)].done = input.checked;
    save();
    return;
  }
  step.done = input.checked ? today() : '';
  save();
  renderPlan();
  const section = input.checked ? planRoot.querySelector(':scope > details:last-child') : null;
  if (section) section.open = true;
  planRoot.querySelector('[data-step="' + planItems().indexOf(step) + '"] input').focus();
});
planRoot.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.target);
  const step = planItems()[Number(event.target.closest('[data-step]').dataset.step)];
  const title = data.get('title').trim();
  if (!title) return;
  step.title = title;
  step.job = data.get('job');
  const previous = new Map(step.sub.map(item=>[item.title,item.done]));
  step.sub = [...new Set(data.get('sub').split('\n').map(line=>line.trim()).filter(Boolean))]
    .map(title=>({title,done:previous.get(title) ?? false}));
  save();
  renderPlan();
});
planRoot.addEventListener('click', event => {
  const button = event.target.closest('[data-plan-action]');
  if (!button) return;
  const index = Number(button.closest('[data-step]').dataset.step);
  const plan = planItems();
  const action = button.dataset.planAction;
  if (action === 'open') {showJob(plan[index].job);return;}
  if (action === 'delete') {
    if (!window.confirm('Delete this plan step and its sub-steps?')) return;
    plan.splice(index,1);
  } else {
    const next = index + (action==='up'?-1:1);
    if (next<0 || next>=plan.length) return;
    [plan[index],plan[next]] = [plan[next],plan[index]];
  }
  save();
  renderPlan();
});
document.querySelector('#plan-add').addEventListener('submit', event => {
  event.preventDefault();
  const title = new FormData(event.target).get('step').trim();
  if (!title) return;
  planItems().push({title,job:'',done:'',sub:[]});
  event.target.reset();
  save();
  renderPlan();
});
focusNotes.addEventListener('input', () => {state.weeklyFocus=focusNotes.value;save();});
function savePreferences() {
  state.communication = {method:communication.value, asl:requestASL.checked, notes:accessNotes.value};
  save();
}
communication.addEventListener('change',savePreferences);
requestASL.addEventListener('change',savePreferences);
accessNotes.addEventListener('input',savePreferences);
function renderDeadlines(rows) {
  const dates = rows.flatMap(({id,job,record,deadline}) => {
    if (hideFinished.checked && (record.archived || !pending(record))) return [];
    if (isOverdue(deadline) || ['Unavailable','Deadline passed'].includes(record.posting ?? job[4])) return [];
    return [[deadline,'Employer deadline'],[record.date,'My apply-by']].filter(([date]) => daysLeft(date) >= 0)
      .map(([date,type])=>({id,job,date,type}));
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if (!dates.length) {deadlineRoot.innerHTML='<p>Add a personal apply-by date to see it here.</p>';return;}
  deadlineRoot.innerHTML='<ul>'+dates.slice(0,showMoreDeadlines?undefined:6).map(({id,job,date,type})=>
    '<li><strong>'+escapeHtml(job[0])+'</strong> · '+escapeHtml(job[1])+'<br>'+type+' · '+dateLabel(date)+' '+urgency(date)+
    '<div class="plan-actions"><button type="button" data-date-job="'+escapeHtml(id)+'">Set personal date</button>'+
    '<button type="button" data-calendar="'+escapeHtml(id)+'" data-date="'+escapeHtml(date)+'" data-kind="'+type+'">Add to calendar (.ics)</button></div></li>'
  ).join('')+'</ul>'+(dates.length>6?'<button type="button" data-more-deadlines>'+ (showMoreDeadlines?'Show fewer':'Show more')+'</button>':'');
}
hideFinished.addEventListener('change',render);
deadlineRoot.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-more-deadlines')) {showMoreDeadlines=!showMoreDeadlines;render();deadlineRoot.querySelector('[data-more-deadlines]')?.focus();return;}
  if (button.dataset.dateJob) {showJob(button.dataset.dateJob,true);return;}
  const {calendar,date,kind}=button.dataset;
  if (!calendar) return;
  const job=jobById(calendar);
  const icsEscape=value=>value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([;,])/g,'\\$1');
  const ymd=date.replace(/-/g,'');
  const eventId=kind.startsWith('Employer')?'employer':'personal';
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MIS Internship Tracker//EN','BEGIN:VEVENT',
    'UID:'+calendar+'-'+eventId+'-'+ymd+'@mis-tracker','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d{3}/g,''),
    'DTSTART;VALUE=DATE:'+ymd,'SUMMARY:'+icsEscape(kind+' · '+job[0]),'DESCRIPTION:'+icsEscape(job[1]),
    'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='internship-deadline.ics';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
restoreLocal();
initWorkflow();
renderPlan();
render();
renderLog();
