// usage: node tools/play.mjs tools/check.mjs <out> <w> <h> "" with CASE=storage|keys|touch|charms|balance:<skill>
const C = process.env.CASE || 'charms';
export default async ({ p, shot, ev }) => {
  const [c, a] = C.split(':');
  if (c === 'balance') { // run lengths and outcomes for one kind of player
    const r = []; for (let i = 0; i < 5; i++) r.push(await ev(sk => { G.game.begin(0); const b = new Bot({ skill: sk, boom: sk < .7 ? .07 : sk < .9 ? .02 : 0 }); const t = run(330, b, g => g.over, 1 / 40), g = G.game; return [Math.round(t) + 's', g.why, 'table' + (g.ti + 1), g.pile.count + 'k', Object.entries(g.st.by).map(([k, v]) => k + Math.round(v)).join(',')].join(' '); }, +a));
    console.log('skill', a, '\n  ' + r.join('\n  '));
  }
  if (c === 'charms') { // every house rule survives a stretch of play
    const ids = ['chalk', 'moustache', 'belt', 'tongue', 'second', 'pepper', 'black', 'soup', 'steady', 'big', 'magnet', 'deaf', 'double', 'fork'].filter((_, i) => i % 2 === +(a || 0));
    for (const id of ids) console.log(id, await ev(id => { G.Save.d.worn = [id]; G.ui.show(null); G.game.begin(0); const b = new Bot({ skill: .9 }); run(26, b, null, 1 / 40); const g = G.game; return `${g.pile.count} knots, shirt ${Math.round(g.shirt)}`; }, id));
  }
};
