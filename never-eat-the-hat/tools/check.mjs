// usage: node tools/play.mjs tools/check.mjs <out> <w> <h> "" with CASE=finish|tonight|charms:0|charms:1|balance:<skill>. Real-time input checks live in env.mjs
const C = process.env.CASE || 'charms';
export default async ({ p, shot, ev }) => {
  const [c, a] = C.split(':');
  if (c === 'balance') { // run lengths and outcomes for one kind of player
    const r = []; for (let i = 0; i < 5; i++) r.push(await ev(sk => { G.game.begin(0); const b = new Bot({ skill: sk, boom: sk < .7 ? .07 : sk < .9 ? .02 : 0 }); const t = run(330, b, g => g.over, 1 / 40), g = G.game; return [Math.round(t) + 's', g.why, 'table' + (g.ti + 1), g.pile.count + 'k', Object.entries(g.st.by).map(([k, v]) => k + Math.round(v)).join(',')].join(' '); }, +a));
    console.log('skill', a, '\n  ' + r.join('\n  '));
  }
  if (c === 'tonight') { // a real click on the title, a full run, then restart keeps the same rules
    await ev(() => G.step(120)); await p.click('#bTon'); console.log('worn', await ev(() => G.game.worn.join('+'))); console.log(await ev(() => { const b = new Bot({ skill: .9 }); const t = run(330, b, g => g.mode === 'results', 1 / 40); return Math.round(t) + 's ' + G.game.why + ' ' + G.game.pile.count + ' knots'; })); await p.waitForTimeout(900); await shot('tonight'); console.log('saved', JSON.stringify(await ev(() => G.Save.d.tonight))); await p.click('#res .go'); console.log('again', await ev(() => G.game.worn.join('+') + ' ' + G.game.mode));
  }
  if (c === 'finish') { // no dumpling may need more than six lifts, and nothing may stand still for 12 s
    for (let i = 0; i < 3; i++) console.log(await ev(() => { G.game.begin(0); const b = new Bot({ skill: .95 }); let ph = '', e = 0, lifts = 0, n = 0, last = 0, bad = ''; const t = run(300, b, g => { n++; if (g.eaten !== e) { e = g.eaten; lifts = 0; } if (g.phase !== ph) { ph = g.phase; last = n; if (ph === 'held') lifts++; } if (lifts > 6) bad = 'LOOP'; if (n - last > 480) bad = 'STUCK'; return bad || g.over; }, 1 / 40); return `${bad || 'ok'} ${Math.round(t)}s ${G.game.def.id} ${G.game.phase} ${G.game.why}`; }));
  }
  if (c === 'drift') { // after a whole run nobody's head, face or body may have wandered from its resting size and place
    console.log(await ev(() => { const g = G.game, bad = new Set(); let n = 0; g.begin(0); const b = new Bot({ skill: .95 }); run(300, b, g => { if (++n % 20) return g.over; for (const q of [...g.guests, g.you]) { q.headG.parent.updateWorldMatrix(true, true); const s = q.headG.scale; if ([s.x, s.y, s.z].some(v => !(v > .55 && v < 1.6))) bad.add(`${q.name || 'you'} head ${s.toArray().map(v => v.toFixed(2))} at ${g.def.id}`); q.headG.children.forEach(m => { const p = m.position; if (!(Math.abs(p.x) < 1.2 && Math.abs(p.y) < 1.4 && Math.abs(p.z) < .2)) bad.add(`${q.name || 'you'} feature at ${p.toArray().map(v => v.toFixed(2))}`); }); } return g.over; }, 1 / 40); return bad.size ? 'DRIFT ' + [...bad].slice(0, 6).join(' | ') : 'faces ok ' + n; }));
  }
  if (c === 'charms') { // every house rule survives a stretch of play
    const ids = ['chalk', 'moustache', 'belt', 'tongue', 'second', 'pepper', 'black', 'soup', 'steady', 'big', 'magnet', 'deaf', 'double', 'fork'].filter((_, i) => i % 2 === +(a || 0));
    for (const id of ids) console.log(id, await ev(id => { G.Save.d.worn = [id]; G.ui.show(null); G.game.begin(0); const b = new Bot({ skill: .9 }); run(26, b, null, 1 / 40); const g = G.game; return `${g.pile.count} knots, shirt ${Math.round(g.shirt)}`; }, id));
  }
};
