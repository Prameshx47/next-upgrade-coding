const stagesForBoard = ['Saved','Applied','Assessment','Interview','Offer'];
let smartView = '';
const workflowControl = id => document.getElementById(id);
const tracked = record => Boolean(record.favorite || record.pinned || record.progress && record.progress !== 'To apply');
const pending = record => ['To apply','Preparing'].includes(record.progress ?? 'To apply');
function pipelineStage(record) {
  if (stagesForBoard.includes(record.progress)) return record.progress;
  return pending(record) && tracked(record) ? 'Saved' : '';
}
function dueWithin(record, deadline, days) {
  return [record.date,deadline].some(date => {
    const remaining = daysLeft(date);
    return remaining >= 0 && remaining < days;
  });
}
function passesSmart(status, record, deadline) {
  switch (smartView) {
    case 'week': return status === 'Open' && pending(record) && dueWithin(record, deadline, 7);
    case 'verify': return status === 'To verify';
    case 'savedVerify': return status === 'To verify' && tracked(record);
    case 'interviews': return ['Assessment','Interview','Offer'].includes(record.progress);
    case 'favorites': return Boolean(record.favorite);
    default: return true;
  }
}
function boardView() { return workflowControl('pipeline-view').value === 'board'; }
function arrangeBoard() {
  const cards = [...jobs.querySelectorAll('article')];
  const lanes = new Map();
  jobs.replaceChildren();
  for (const stage of stagesForBoard) {
    const lane = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = stage;
    lane.append(heading);
    jobs.append(lane);
    lanes.set(stage,lane);
  }
  for (const card of cards) {
    const stage = pipelineStage(state.entries[card.dataset.index] ?? {});
    lanes.get(stage)?.append(card);
  }
  for (const lane of lanes.values()) {
    if (lane.children.length > 1) continue;
    const empty = document.createElement('p');
    empty.textContent = 'No roles in this stage.';
    lane.append(empty);
  }
}
function renderWorkflow(rows) {
  jobs.classList.toggle('pipeline',boardView() && !linkedOpportunity);
  const live = rows.filter(row => !row.record.archived);
  const counts = Object.fromEntries(stagesForBoard.map(stage=>[stage,0]));
  for (const {record} of live) {
    const stage = pipelineStage(record);
    if (stage) counts[stage]++;
  }
  workflowControl('funnel-counts').textContent = stagesForBoard.map(stage=>stage+' '+counts[stage]).join(' · ');
  const goal = Number(state.weeklyGoal) || 5;
  const monday = new Date(today()+'T00:00:00Z');
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay()+6)%7));
  const mondayKey = monday.toISOString().slice(0,10);
  const submitted = rows.filter(({record})=>record.appliedOn >= mondayKey && record.appliedOn <= today()).length;
  workflowControl('weekly-goal').value = goal;
  workflowControl('weekly-count').textContent = submitted+' of '+goal+' applications recorded this week (Mon–Sun)';
  workflowControl('weekly-bar').max = goal;
  workflowControl('weekly-bar').value = Math.min(goal,submitted);
  const due = live.filter(({record,job,deadline})=>pending(record) &&
    (record.posting ?? job[4]) === 'Open' && !(deadline && isOverdue(deadline)) && dueWithin(record,deadline,7)).length;
  const verify = live.filter(({record,job})=>tracked(record) && (record.posting ?? job[4]) === 'To verify').length;
  const follow = live.filter(({record})=>record.progress==='Applied' && daysLeft(record.appliedOn)<=-14).length;
  workflowControl('action-queue').innerHTML = [
    due && '<li><button type="button" data-queue-view="week">'+due+' open roles due in the next 7 days</button></li>',
    verify && '<li><button type="button" data-queue-view="savedVerify">'+verify+' saved leads to verify</button></li>',
    follow && '<li>'+follow+' applications recorded 14+ days ago and still marked Applied. Review for follow-up.</li>'
  ].filter(Boolean).join('') || '<li>No deadline or follow-up actions in your queue.</li>';
  const active = [...Object.values(extra)].filter(el=>el.multiple ? el.selectedOptions.length : el.value).length +
    quick.size + Number(Boolean(locationFilter.value.trim())) + Number(Boolean(tagFilter.value)) +
    Number(dated.checked) + Number(showArchived.checked) + Number(track.value!=='mis') +
    Number(region!=='priority') + Number(!smartView && filter.value!=='Open');
  workflowControl('filter-summary').textContent = 'Filters ('+active+' active)';
  renderBackupNudge();
}
function renderBackupNudge() {
  const date = Date.parse(state.dirtySince);
  workflowControl('backup-nudge').hidden = !Number.isFinite(date) || Date.now()-date < 259200000;
}
function opportunityExtras(record) {
  if (record.progress !== 'Interview') return '';
  return '<div class="fields"><label>Interview date <input type="date" data-field="interviewDate" value="'+escapeHtml(record.interviewDate)+'"></label>'+
    '<label class="accommodation-badge"><input type="checkbox" data-field="accommodation"'+(record.accommodation?' checked':'')+
    '> Accommodation confirmed</label></div><p><small>Send access requests 5–7 business days ahead when possible.</small></p>';
}
function selectSmart(value) {
  smartView = value;
  const active = Boolean(value);
  selectRegion(active?'all':'priority');
  q.value = '';
  locationFilter.value = '';
  order.value = 'rank';
  track.value = active?'':'mis';
  filter.value = active?'All':'Open';
  tagFilter.value = '';
  dated.checked = false;
  showArchived.checked = false;
  extraControls.forEach(el=>{el.value='';});
  quick.clear();
  quickButtons.forEach(button=>button.setAttribute('aria-pressed','false'));
  document.querySelectorAll('[data-smart]').forEach(button=>button.setAttribute('aria-pressed',String(Boolean(value)&&button.dataset.smart===value)));
  workflowControl('smart-status').textContent = ({
    week:'Open, unapplied roles with a deadline or personal target in the next 7 days.',
    verify:'Directory leads still marked To verify.',
    savedVerify:'Saved roles still marked To verify.',
    interviews:'Roles at Assessment, Interview, or Offer.',
    favorites:'Roles you marked as a favorite.'
  })[value] ?? '';
  render();
}
function accessTemplate(kind) {
  const prefs = state.communication ?? {};
  const method = prefs.method || 'video with captions or written chat';
  const extra = prefs.notes?.trim();
  const asl = prefs.asl ? 'Could you please arrange an ASL interpreter?' : '';
  const scripts = {
    phone:['Hello, thank you for reaching out about the role. Could we switch the phone screen to '+method.toLowerCase()+'?', asl],
    interview:['Hello, thank you for inviting me to interview.', asl, 'My preferred communication method is '+method.toLowerCase()+'. Please let me know what arrangements you can confirm.'],
    followup:['Hello, thank you for your time and for discussing the opportunity with me. I’m still interested and would appreciate any update on next steps. Please feel free to follow up by '+method.toLowerCase()+'.']
  };
  return [...scripts[kind],extra,'Thank you,','[Your name]'].filter(Boolean).join('\n\n');
}
function exportDeadlines() {
  const escape = value => String(value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([;,])/g,'\\$1');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MIS Internship Tracker//EN'];
  for (const {id,job,deadline} of allJobs()) {
    const record = state.entries[id] ?? {};
    if (record.archived) continue;
    for (const [kind,date] of [['Employer deadline',deadline],['My apply-by',record.date],['Interview',record.interviewDate]]) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || isOverdue(date)) continue;
      if (kind === 'Interview' && record.progress!=='Interview') continue;
      if (kind !== 'Interview' && isOverdue(deadline)) continue;
      if (kind !== 'Interview' && hideFinished.checked && !pending(record)) continue;
      if (kind !== 'Interview' && ['Unavailable','Deadline passed'].includes(record.posting ?? job[4])) continue;
      const ymd = date.replace(/-/g,'');
      lines.push('BEGIN:VEVENT','UID:'+id+'-'+kind.replaceAll(' ','-')+'-'+ymd+'@mis-tracker','DTSTAMP:'+stamp,
        'DTSTART;VALUE=DATE:'+ymd,'SUMMARY:'+escape(kind+' · '+job[0]),'DESCRIPTION:'+escape(job[1]),'END:VEVENT');
    }
  }
  const result = workflowControl('calendar-status');
  if (lines.length===3) {result.textContent='No upcoming dates to export.';return;}
  lines.push('END:VCALENDAR','');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  link.download='internship-dates.ics';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  result.textContent='Calendar file downloaded.';
}
function fillPosting() {
  const input = workflowControl('quick-posting').value;
  const form = workflowControl('add');
  const link = input.match(/https?:\/\/[^\s<>]+/i)?.[0]?.replace(/[),.;]+$/,'');
  const filled = [];
  for (const [field,pattern] of [['company',/^(?:company|employer)\s*:\s*(.+)$/im],['role',/^(?:role|job title|title)\s*:\s*(.+)$/im],['place',/^location\s*:\s*(.+)$/im]]) {
    const value = input.match(pattern)?.[1].trim();
    if (value && !form.elements[field].value) {form.elements[field].value=value;filled.push(field);}
  }
  if (link && !form.elements.url.value) {form.elements.url.value=link;filled.push('URL');}
  if (link && !form.elements.company.value) {
    try {
      const url=new URL(link);
      const board = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com)$/.test(url.hostname);
      const workday = url.hostname.endsWith('.myworkdayjobs.com');
      const company = board ? url.pathname.split('/')[1] : workday ? url.hostname.split('.')[0] : '';
      if (company) {form.elements.company.value=company;filled.push('company');}
    } catch {}
  }
  workflowControl('paste-status').textContent = filled.length
    ? 'Filled '+filled.join(', ')+'. Review the fields before adding.'
    : 'Use lines beginning Company:, Role:, and Location:, or paste a posting URL.';
}
function initWorkflow() {
  workflowControl('pipeline-view').addEventListener('change',render);
  workflowControl('weekly-goal').addEventListener('change',event=>{
    const goal=Number(event.target.value);
    if (Number.isInteger(goal) && goal>=1 && goal<=100) {state.weeklyGoal=goal;save();}
    render();
  });
  document.querySelectorAll('[data-smart]').forEach(button=>button.addEventListener('click',()=>selectSmart(button.dataset.smart)));
  workflowControl('action-queue').addEventListener('click',event=>{
    const button=event.target.closest('[data-queue-view]');
    if (button) {selectSmart(button.dataset.queueView);document.querySelector('#roles').scrollIntoView();}
  });
  document.querySelectorAll('[data-access-template]').forEach(button=>button.addEventListener('click',async ()=>{
    const draft=accessTemplate(button.dataset.accessTemplate);
    try {await navigator.clipboard.writeText(draft);planStatus.textContent='Template copied.';}
    catch {planStatus.textContent=draft;}
  }));
  workflowControl('export-calendar').addEventListener('click',exportDeadlines);
  workflowControl('fill-posting').addEventListener('click',fillPosting);
}
