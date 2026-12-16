(() => {
  const e = escapeHtml;
  const valid = value => /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(daysLeft(value));
  function actions(rows) {
    const list = [];
    for (const row of rows) {
      const {record:r,job,deadline,closing} = row;
      if (r.archived || r.progress === 'Passed') continue;
      const add = (type, priority, date, note, draft='') => list.push({row,type,priority,date,note,draft});
      if (r.progress === 'Interview') {
        const date = valid(r.interviewDate) ? r.interviewDate : '';
        if (date && daysLeft(date)<0) {
          add('Follow up',2,date,'Check your notes and update the stage if you heard back.',
            'Hello, thank you for discussing the '+job[1]+' role at '+job[0]+' with me. I’m still interested and would appreciate any update on next steps.');
        } else {
          add('Interview',date && daysLeft(date)<=1 ? 0 : 2,date,
            (date?'Practice one example with a measurable result. ':'Add your interview date. ')+
            (r.accommodation?'Access confirmed.':'Confirm the interview format and any access needs.'));
        }
      } else if (r.progress === 'Assessment') {
        add('Assessment',1,'','Check your invitation for the exact cutoff, time zone and format. Practice a timed case in the interview room.');
      } else if (r.progress === 'Offer') {
        add('Offer',1,'','Confirm the reply deadline, pay, work location and start date in writing.');
      } else if (r.progress === 'Applied') {
        if (valid(r.appliedOn) && daysLeft(r.appliedOn)<=-14) {
          add('Follow up',3,r.appliedOn,'Applied '+(-daysLeft(r.appliedOn))+' days ago. Check for replies and any employer instructions first.',
            'Hello, I applied for the '+job[1]+' position at '+job[0]+' on '+dateLabel(r.appliedOn)+'. I’m still interested and would appreciate any update on the hiring timeline. Thank you!');
        }
      } else if (pending(r)) {
        const status = r.posting ?? job[4];
        if (!['Open','To verify'].includes(status) ||
          (valid(deadline) && (daysLeft(deadline)<0 || (closing==='11:59 p.m. Central' && Date.now()>=Date.parse(deadline+'T23:59:00-06:00'))))) continue;
        const dates = [deadline,r.date].filter(valid).sort();
        const date = dates[0];
        const due = date && daysLeft(date)<7;
        if (!due && !tracked(r)) continue;
        const timing = [valid(deadline) && 'Employer deadline '+dateLabel(deadline),valid(r.date) && 'Personal target '+dateLabel(r.date)].filter(Boolean).join(' · ');
        const verify = status==='To verify';
        add(verify?'Verify':'Apply',due?(daysLeft(date)<=1?0:2):4,date,
          (timing?timing+'. ':'')+(verify?'Check whether the employer is still accepting applications.':'Check the source, tailor your résumé and record your application.'));
      }
    }
    return list.sort((a,b)=>a.priority-b.priority || (a.date||'9999').localeCompare(b.date||'9999') || a.row.job[0].localeCompare(b.row.job[0]));
  }

  document.getElementById('dailyQueue').onclick=()=>{
    const items = actions(deskRows());
    const types = ['All', ...new Set(items.map(a=>a.type))];
    const subset = type=>items.filter(a=>type==='All'||a.type===type);
    openDesk('Daily queue','<p>'+e(dateLabel(today()))+' · Across all filters. Upcoming deadlines and personal targets within seven days appear alongside saved roles and active applications.</p>'+
      '<div class="tools"><label>Action <select id="dailyType">'+types.map(type=>'<option value="'+type+'">'+type+' ('+subset(type).length+')</option>').join('')+'</select></label></div><div id="dailyList"></div>');
    const filter=document.getElementById('dailyType');
    const output=document.getElementById('dailyList');
    function draw(){
      const filtered=subset(filter.value);
      output.innerHTML=filtered.map(({row,type,date,note,draft})=>{
        const [company,role,place,,,,,url]=row.job;
        const id=e(row.id);
        const due=['Apply','Verify','Interview'].includes(type) && date;
        return '<section><span class="chip">'+type+'</span> '+(due?urgency(date):'')+
          '<h3>'+e(company)+' · '+e(role)+'</h3><small>'+e(place)+(type==='Interview'&&date?' · '+e(dateLabel(date)):'')+'</small><p>'+e(note)+'</p>'+
          (draft?'<details><summary>Review follow-up draft</summary><label>Edit before copying<textarea rows="5">'+e(draft)+'</textarea></label><button data-daily-copy>Copy draft</button><span role="status"></span></details>':'')+
          '<div class="tools"><button data-reveal="'+id+'">View card</button><button data-analyze="'+id+'">Prep tips</button>'+
          (safeUrl(url)!=='#'?'<a href="'+e(safeUrl(url))+'" target="_blank" rel="noopener noreferrer">Employer source</a>':'')+'</div></section>';
      }).join('') || '<p>No tasks due. Save a role in Top matches or set a personal target on an opportunity.</p>';
    }
    output.onclick=async ev=>{
      const btn=ev.target.closest('[data-daily-copy]');
      if(!btn)return;
      const field=btn.closest('details').querySelector('textarea');
      try {await navigator.clipboard.writeText(field.value);btn.nextElementSibling.textContent=' Copied';}
      catch {field.focus();field.select();btn.nextElementSibling.textContent=' Select Copy on your device.';}
    };
    filter.onchange=draw;
    draw();
  };
})();
