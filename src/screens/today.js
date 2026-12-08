import { html } from '../core/html.js';
import { Icon } from '../ui/icons.js';
import { Shell } from '../ui/shell.js';
import { Button, Section, LRow, Play, Notice } from '../ui/components.js';
import { C, item, clip, unitLessons, isBuilt, timeGreeting } from '../engine/content.js';
import { todayPlan, nextLesson, lessonStatus, unitDone } from '../engine/plan.js';
import { vocabulary, activity, mistakes, dueItems, profile } from '../engine/learner.js';
import { isYoung } from '../engine/builder.js';
import { store } from '../core/store.js';
import { hour, now, dayKey, daysBetween } from '../core/clock.js';
import { can } from '../speech/registry.js';
import { voiceIssue } from '../speech/voice.js';
import { REASON_TEXT } from '../engine/check.js';

const pad = (n) => String(n).padStart(2, '0');
function ago(t) { const d = daysBetween(dayKey(t), dayKey()); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; }
const greetEn = (h) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

export function VoiceNotice() {
  const tts = can('tts');
  const issue = voiceIssue();
  if (tts.available && !issue) return null;
  return html`<${Notice} tone="warn"><strong>${issue ? 'Voice is unavailable.' : 'Voice is not connected.'}</strong> ${issue || tts.reason} Lessons still work: phrases are shown as text, and listening exercises switch to reading. <a href="#/settings/status">Details</a><//>`;
}

export function Today({ learner }) {
  if (isYoung(learner)) return html`<${TodayYoung} learner=${learner}/>`;
  const lid = learner.id, h = hour();
  const plan = todayPlan(learner);
  const lessonEntry = plan.find((p) => p.kind === 'lesson');
  const rest = plan.filter((p) => p.kind !== 'lesson');
  const p = store.progress(lid);
  const last = p.last;
  const v = vocabulary(lid);
  const week = activity(lid, 7);
  const weekMin = Math.round(week.reduce((s, d) => s + d.s, 0) / 60);
  const activeDays = week.filter((d) => d.s > 0).length;
  const maxS = Math.max(60, ...week.map((d) => d.s));
  const mis = mistakes(lid)[0];
  const g = timeGreeting(h);
  const first = !last;
  return html`<${Shell} active="today" wide>
    <div class="today-top"><span class="wordmark" lang="ig">nnọọ.</span><a class=${'avatar' + (learner.kind === 'child' ? ' child' : '')} href="#/profiles" aria-label=${'Profile: ' + (learner.name || 'learner')}>${(learner.name || '?').slice(0, 1)}</a></div>
    <header class="page-head">
      <p class="eyebrow"><span lang="ig">${g.ig}</span> · Your learning space</p>
      <h1 class="d-xl">${greetEn(h)}${learner.name ? ', ' + learner.name : ''}.</h1>
      <p class="lede">${first ? 'Your plan for today is below. Start with the first lesson.' : `Welcome back. Last time: ${last.title}, ${ago(last.at)}.`}</p>
    </header>
    <${VoiceNotice}/>
    <div class="today-grid">
      <div class="today-main">
        ${lessonEntry ? html`<${ContinueCard} e=${lessonEntry} lid=${lid}/>` : html`<div class="continue"><p class="eyebrow">Course</p><h2 class="d-m">You have finished every lesson written so far.</h2><p class="meta">More units are in preparation. Keep your phrases alive with review and conversation.</p></div>`}
        ${rest.length ? html`<${Section} title="Today's practice">
          <div class="list">${rest.map((e) => html`<${PlanRow} e=${e}/>`)}</div>
        <//>` : null}
        ${lessonEntry ? html`<section class="objective" aria-label="Next objective"><p class="eyebrow">Next objective</p><p class="d-s">${lessonEntry.lesson.canDo}</p></section>` : null}
      </div>
      <aside class="today-side">
        <${Section} title="This week" action=${{ href: '#/progress', label: 'Progress' }}>
          <div class="week" role="img" aria-label=${`${activeDays} active days, ${weekMin} minutes this week`}>${week.map((d, i) => html`<div class=${'day' + (i === 6 ? ' today' : '')}><i><b style=${`height:${Math.round((d.s / maxS) * 100)}%`}></b></i><span>${'SMTWTFS'[new Date(d.day + 'T12:00:00').getDay()]}</span></div>`)}</div>
          <p class="small">${activeDays} active ${activeDays === 1 ? 'day' : 'days'} · ${weekMin} ${weekMin === 1 ? 'minute' : 'minutes'}</p>
        <//>
        <${Section} title="What you know">
          <div class="facts">
            <a class="fact" href="#/library"><span class="num">${v.met.length}</span><span class="small">Phrases met</span></a>
            <a class="fact" href="#/library?f=recall"><span class="num">${v.recalled.length}</span><span class="small">Produced from memory</span></a>
            <a class="fact" href="#/library?f=spoken"><span class="num">${v.spoken.length}</span><span class="small">Said without the model</span></a>
          </div>
          ${mis ? html`<p class="small">Keeps coming up: <span class="ig" lang="ig">${item(mis.item).ig}</span> (${mis.n} times${mis.reason === 'dots' ? ', dotted letters' : mis.reason === 'order' ? ', word order' : ''}).</p>` : null}
        <//>
      </aside>
    </div>
  <//>`;
}

function ContinueCard({ e, lid }) {
  const u = e.unit, l = e.lesson;
  const ls = unitLessons(u).filter(isBuilt);
  const done = ls.filter((x) => ['done', 'tested-out'].includes(lessonStatus(lid, x.id))).length;
  const resume = e.pos > 0;
  return html`<a class="continue" href=${e.href} aria-label=${`${resume ? 'Continue' : 'Start'}: ${l.title}`}>
    <p class="eyebrow">${resume ? 'Continue learning' : done ? 'Next lesson' : 'Start here'}</p>
    <div class="stack-s"><h2 class="d-l">${l.title}</h2><p class="meta">Unit ${pad(u.n)} · ${u.title} · ${l.mode === 'checkpoint' ? 'Unit check' : 'Lesson ' + l.n + ' of ' + ls.length}</p></div>
    <div class="stack-s"><div class="bar"><span style=${`width:${resume ? Math.round((e.pos / e.total) * 100) : Math.round((done / ls.length) * 100)}%`}></span></div>
      <p class="meta">${resume ? `${e.pos} of ${e.total} activities done` : `${done} of ${ls.length} lessons in this unit done`}</p></div>
    <div class="continue-foot"><span class="meta">About ${e.min} min</span><span class="btn btn-inverse">${resume ? 'Continue' : 'Start lesson'}<${Icon} name="next" size=${20}/></span></div>
  </a>`;
}

function PlanRow({ e }) {
  const m = { review: ['practise', 'Review', `${e.count} ${e.count === 1 ? 'phrase' : 'phrases'} due today`], conversation: ['speak', 'Conversation: ' + (e.conv && e.conv.title), e.conv && e.conv.setting], speaking: ['mic', 'Speaking', 'Say phrases from memory'], listening: ['headphones', 'Listening', 'Phrases at normal and slower speed'] }[e.kind];
  return html`<${LRow} href=${e.href} icon=${m[0]} title=${m[1]} detail=${m[2]} meta=${e.min + ' min'}/>`;
}

function TodayYoung({ learner }) {
  const lid = learner.id;
  const next = nextLesson(lid);
  const due = dueItems(lid).length;
  const g = timeGreeting(hour());
  return html`<${Shell} active="today">
    <div class="today-top"><span class="wordmark" lang="ig">nnọọ.</span><a class="btn btn-s btn-ghost" href="#/family"><${Icon} name="lock" size=${16}/>Grown-ups</a></div>
    <header class="page-head"><div class="row nowrap" style="gap:14px"><p class="ig ig-xl" lang="ig" style="font-family:var(--serif)">${g.ig}${learner.name ? ', ' + learner.name : ''}!</p></div>
      <div class="row"><${Play} clip=${clip.item(g.id)} label="Hear it" showStatus=${false}/></div></header>
    <${VoiceNotice}/>
    ${next ? html`<a class="continue" href=${'#/lesson/' + next.id}><p class="eyebrow">Today's lesson</p><h2 class="d-l" style="font-family:var(--young)">${next.title}</h2><span class="btn btn-inverse btn-l" style="align-self:flex-start">Start<${Icon} name="next"/></span></a>` : null}
    <div class="list">
      <${LRow} href=${due ? '#/review' : '#/practise/speaking'} icon="mic" title="Practise words" detail=${due ? `${due} words to practise` : 'Say the words you know'}/>
      <${LRow} href="#/learn" icon="learn" title="All lessons"/>
    </div>
  <//>`;
}
