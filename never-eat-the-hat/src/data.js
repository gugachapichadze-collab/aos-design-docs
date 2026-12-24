// Tables of the night, ranks, missions and house rules. Pure data: tune here.
export const TABLES = [
  { id: 'tavern', name: 'The Basement', geo: 'სარდაფი', line: 'Tbilisi. A brick cellar, one lamp, no menu.', quota: 6, boss: 'tourist', bpm: 100, key: 0, weather: 0, wcol: [1, .8, .5],
    look: { key: [1, .76, .47], rim: [.42, .58, 1], amb: [.19, .145, .13], fog: [.02, .012, .01], fogD: .025, backAmb: [.62, .47, .40], lamp: 1, rimPos: [5, 6, -5], flicker: .05 },
    guests: [['tamada', -2.95, -1.4], ['aunt', 2.95, -1.4], ['cousin', -5.3, -1.9], ['oldman', 5.3, -1.9], ['poet', -4.15, -3.1], ['neighbour', 4.15, -3.1], ['child', 1.62, -2.5]], kinds: { kalakuri: 5, mtiuluri: 2, kartopili: 1.4, soko: 1 }, cool: 15, events: ['mystery', 'soup', 'lamp', 'butter'], zone: .175, combo: 8.5 },
  { id: 'mountain', name: 'The Pass', geo: 'მთა', line: 'A stone terrace in a snowstorm. They set the table outside, for the view.', quota: 6, boss: 'bebia', bpm: 92, key: -2, weather: 1, wcol: [.86, .93, 1], wind: 1,
    look: { key: [1, .66, .34], keyPos: [-3.6, 4.6, 5.0], rim: [.62, .82, 1.35], amb: [.16, .20, .30], fog: [.10, .16, .28], fogD: .035, backAmb: [1.0, 1.05, 1.2], rimPos: [4, 7, -4], flicker: .16, wind: 1, tint: [.97, 1, 1.05], backEm: .12 },
    guests: [['tamada', -2.95, -1.4], ['shepherd', 2.95, -1.4], ['highlander', -5.3, -1.9], ['oldman', 5.3, -1.9], ['child', 1.62, -2.5], ['cousin', 4.2, -3.1]], kinds: { mtiuluri: 6, kalakuri: 2, kveli: 1.6 }, cool: 6.5, events: ['butter', 'gust', 'soup', 'mystery', 'gust'], zone: .155, combo: 7.5 },
  { id: 'wedding', name: 'The Wedding', geo: 'ქორწილი', line: 'Four hundred guests. You know one of them. Slightly.', quota: 6, boss: 'toast', bpm: 118, key: 2, weather: 2, wcol: [1, 1, 1], wob: 1,
    look: { key: [1, .80, .54], keyPos: [-1.8, 6.6, 5.4], rim: [1.2, .55, .42], amb: [.26, .17, .15], fog: [.16, .07, .05], fogD: .030, backAmb: [.85, .65, .55], rimPos: [4.5, 6, -5], flicker: .03, crowd: 1, tint: [1.03, 1, .97] },
    guests: [['tamada', -2.95, -1.4], ['bride', 2.75, -1.5], ['groom', 4.7, -1.8], ['aunt', -5.2, -1.9]], kinds: { kalakuri: 5, mtiuluri: 3, soko: 1, kveli: 1 }, cool: 12, events: ['wobble', 'toast', 'soup', 'butter', 'toast', 'mystery'], zone: .140, combo: 7 },
  { id: 'moon', name: 'The Moon', geo: 'მთვარე', line: 'Everyone who ever sat at this table is still sitting at it.', quota: 4, boss: 'moon', bpm: 84, key: 5, weather: 3, wcol: [.8, .9, 1.3],
    look: { key: [.80, .88, 1.05], keyPos: [-1.6, 7.2, 4.6], rim: [.5, .72, 1.6], amb: [.13, .17, .32], fog: [.02, .04, .12], fogD: .012, backAmb: [1.05, 1.1, 1.35], rimPos: [3.5, 7, -4], flicker: 0, nightCloth: 1, tint: [.96, .99, 1.07], backEm: .5, sat: 1.12 },
    guests: [['star3', -2.95, -1.4], ['star2', 2.95, -1.4], ['star1', -5.2, -1.9], ['star4', 5.2, -1.9]], kinds: { kalakuri: 4, mtiuluri: 4 }, cool: 20, events: ['soup', 'gust'], zone: .130, combo: 8, lowG: 1 },
];
export const RANKS = [[0, 'Fork User', 'We do not discuss it.'], [5, 'Tourist', 'You took a photograph. It was blurry.'], [12, 'Guest', 'You may sit nearer the bread.'], [20, 'Second Cousin', 'By marriage. It still counts.'], [30, 'Nephew', 'You carry chairs now.'], [42, 'Uncle', 'You may give advice nobody asked for.'], [56, 'Godfather', 'Three children are named after you.'], [72, 'Tamada', 'You speak. They wait. It goes cold.'], [98, 'The One in the Painting', 'They have hung you by the window.'], [135, 'He Who Ate the Moon', 'And left the hat.']];
export const rankFor = k => { let r = 0; RANKS.forEach((x, i) => { if (k >= x[0]) r = i; }); return r; };

// House rules. Each changes how you play. Wear up to two.
export const CHARMS = [
  { id: 'chalk', name: 'Chalked Fingers', desc: 'Your grip on the knot is wider. Butter does nothing.', mission: 'first' },
  { id: 'moustache', name: 'Grandfather’s Moustache', desc: 'Catches half of every drip. Hides the slurp dial. Listen.', mission: 'ear' },
  { id: 'belt', name: 'Uncle’s Belt', desc: 'Two extra notches. Every pop throws a knot in.', mission: 'pop2' },
  { id: 'tongue', name: 'Blacksmith’s Tongue', desc: 'Burns cost you nothing. Cold khinkali cost you the song.', mission: 'burn5' },
  { id: 'second', name: 'The Second Shirt', desc: 'Ruin the first one and there is another underneath. Once.', mission: 'ruin' },
  { id: 'pepper', name: 'Pocket Pepper', desc: 'Everything arrives peppered: +1 knot on perfect. Every seventh, you sneeze.', mission: 'sneeze' },
  { id: 'black', name: 'The Black Shirt', desc: 'Stains do not show. Nor does how close you are to losing. Perfects pay +1.', mission: 'clean' },
  { id: 'soup', name: 'Rainy Season', desc: 'Every khinkali is all soup. Three knots each. God help you.', mission: 'soup3' },
  { id: 'steady', name: 'Steady Hands', desc: 'Broth hardly sloshes. The perfect zone is a third smaller.', mission: 'streak6' },
  { id: 'big', name: 'The Wide Platter', desc: 'Five to choose from. They all cool while you choose.', mission: 'variety' },
  { id: 'magnet', name: 'Old Man’s Friendship', desc: 'He catches one knot in three and throws back two.', mission: 'catch' },
  { id: 'deaf', name: 'Deaf in One Ear', desc: 'You may chew through toasts. The combo clock runs faster.', mission: 'toastwin' },
  { id: 'double', name: 'Eat for Two', desc: 'Khinkali come half again as big and count double. So does the belly.', mission: 'moon' },
  { id: 'fork', name: 'The Golden Fork', desc: 'You never miss a grab. Nobody at the table will ever help you again.', mission: 'forks' },
];
export const MISSIONS = [
  { id: 'first', text: 'Finish a khinkali without spilling a drop', stat: 'perfects', n: 1 }, { id: 'ear', text: 'Land 3 perfect slurps in a row', stat: 'bestCombo', n: 3 }, { id: 'pop2', text: 'Pop 2 belt notches in one run', stat: 'pops', n: 2 }, { id: 'burn5', text: 'Burn your tongue 5 times', stat: 'burns', n: 5, total: 1 },
  { id: 'ruin', text: 'Completely ruin a shirt', stat: 'ruined', n: 1 }, { id: 'sneeze', text: 'Use far too much pepper', stat: 'sneezes', n: 1 }, { id: 'clean', text: 'Leave the Basement with a spotless shirt', stat: 'cleanTavern', n: 1 }, { id: 'soup3', text: 'Survive 3 all-soup khinkali in one run', stat: 'soups', n: 3 },
  { id: 'streak6', text: 'Make the table sing: 6 in a row', stat: 'bestCombo', n: 6 }, { id: 'variety', text: 'Eat all five kinds', stat: 'kinds', n: 5, total: 1 }, { id: 'catch', text: 'Flick a knot to the old man', stat: 'catches', n: 1 }, { id: 'toastwin', text: 'Outlast the Endless Toast', stat: 'toastwins', n: 1 }, { id: 'moon', text: 'Eat the moon', stat: 'moonEaten', n: 1 }, { id: 'forks', text: 'Pick up the fork. Three times. We dare you', stat: 'forks', n: 3 },
];
export const GAGS = ['fork', 'hat', 'sneeze', 'lamp', 'portrait', 'fish', 'poke', 'catch', 'hiccup', 'cat', 'hatback', 'wipe', 'face', 'moustache', 'jug', 'wineglass', 'creep'];

const KEY = 'never-eat-the-hat.v1';
const fresh = () => ({ best: 0, runs: 0, total: {}, done: {}, worn: [], reached: 0, gags: {}, learned: {}, set: { music: .8, sfx: 1, mute: false, calm: false }, gallery: [] });
export const Save = { d: fresh(), ok: true, load() { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') this.d = { ...fresh(), ...s, set: { ...fresh().set, ...(s.set || {}) } }; } catch { this.ok = false; } return this.d; }, put() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { this.ok = false; } }, reset() { this.d = fresh(); this.put(); } };

// Tonight's table: the same two house rules for everybody, chosen by the calendar. Locked rules count too.
export const tonight = (now = new Date()) => {
  const d = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-'); let h = 2166136261; for (const c of d) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  const A = ['soup', 'double', 'big', 'deaf', 'pepper', 'magnet', 'fork'], B = ['moustache', 'steady', 'tongue', 'black', 'chalk', 'belt']; const worn = [A[h % A.length], B[Math.floor(h / 97) % B.length]]; return { d, worn, names: worn.map(w => CHARMS.find(c => c.id === w).name) };
};
