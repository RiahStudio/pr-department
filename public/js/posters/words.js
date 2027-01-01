// Turns one real Hevy workout into the words a poster prints. Every number comes straight from the log.

const LB = 2.20462;
const KIT = /^(barbell|dumbbell|machine|cable|smith machine|kettlebell|band|weighted|plate|bodyweight|assisted|trap bar|lever|suspension)$/i;
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const spell = (n) => ONES[n] || String(n);

export function shortName(name) {
  const raw = String(name || 'Lift').trim();
  const inside = raw.match(/\(([^)]*)\)/)?.[1]?.trim();
  if (inside && /pec deck/i.test(inside)) return 'Pec Deck';
  return raw.replace(/\s*\([^)]*\)/g, '').trim() || (inside && !KIT.test(inside) ? inside : raw);
}

/** "1 · Upper A" and "Heavy · Modified Upper · 2026-12-28" are filing labels. Posters want the name. */
export function cleanTitle(title) {
  const t = String(title || '')
    .replace(/[\s·|,-]*\b\d{4}-\d{2}-\d{2}\b/g, '')
    .replace(/^\s*(day\s*)?\d+\s*[·.:)-]\s*/i, '')
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t || 'Workout';
}

const num = (kg, units) => (units === 'lb' ? Math.round(kg * LB) : Math.round(kg * 10) / 10);

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 'S'}`;

/** What a poster says. show.as is a name typed in by hand, used instead of the username. show.name, show.link and show.amounts are the lifter's own switches: off means it is nowhere on the poster. */
export function facts(wk, units = 'kg', { name: named = true, as = '', link = '', amounts = true } = {}) {
  const lb = units === 'lb';
  const U = lb ? 'LB' : 'KG';
  const at = wk.startTime ? new Date(wk.startTime) : new Date();
  const day = (o) => at.toLocaleDateString('en-US', o);
  const lifts = (wk.exercises || []).map((ex) => {
    const mins = ex.durationSeconds ? Math.max(1, Math.round(ex.durationSeconds / 60)) : 0;
    const w = ex.bestWeightKg ? num(ex.bestWeightKg, units) : null;
    const km = ex.distanceMeters ? (lb ? `${(ex.distanceMeters / 1609.34).toFixed(1)} MI` : `${(ex.distanceMeters / 1000).toFixed(1)} KM`) : null;
    return {
      id: ex.templateId || ex.name,
      name: shortName(ex.name),
      sets: ex.setsCount,
      reps: (amounts && ex.bestReps) || null,
      weight: amounts ? w : null,
      load: w && amounts ? `${w} ${U}` : mins ? `${mins} MIN` : km || (ex.bestReps && amounts ? `${ex.bestReps} REPS` : count(ex.setsCount, 'SET')),
      detail: w && ex.bestReps && amounts ? `${w} ${U} × ${ex.bestReps}` : mins ? `${mins} MIN` : km || (ex.bestReps && amounts ? `${ex.setsCount} × ${ex.bestReps}` : count(ex.setsCount, 'SET')),
      cardio: !w && !ex.bestReps && Boolean(mins || km),
      mins,
      metres: ex.distanceMeters || 0,
      pr: Boolean(ex.pr),
    };
  });
  // how much of the workout each lift was: by weight moved, or by sets when weights are off
  const byWeight = amounts && wk.volumeKg > 0;
  (wk.exercises || []).forEach((ex, i) => { lifts[i].share = byWeight ? (ex.volumeKg || 0) / wk.volumeKg : (ex.setsCount || 0) / Math.max(1, wk.totalSets || 1); });
  const topName = wk.topLift ? shortName(wk.topLift.name) : null;
  const main = (topName && lifts.find((l) => l.name === topName)) || lifts.find((l) => l.weight) || lifts.find((l) => !l.cardio) || [...lifts].sort((a, b) => b.metres - a.metres || b.mins - a.mins)[0] || { name: 'Workout', load: '', detail: '', sets: 0 };
  const top = wk.topLift && amounts ? { name: topName, weight: num(wk.topLift.weightKg, units), reps: wk.topLift.reps } : null;
  const total = Math.round((wk.volumeKg || 0) * (lb ? LB : 1));
  const hasWeight = total > 0 && amounts, reps = amounts ? wk.totalReps || 0 : 0;
  // a run has no weights and no reps, so the poster counts how far it went
  const metres = wk.volumeKg || wk.totalReps ? 0 : lifts.reduce((n, l) => n + l.metres, 0), moving = metres >= 50;
  const far = (metres / (lb ? 1609.34 : 1000)).toFixed(1), s = (n, word) => (n === 1 ? word : `${word}S`);
  const [amount, unit, long] = hasWeight ? [total.toLocaleString('en-US'), U, lb ? 'POUNDS' : 'KILOS'] : moving ? [far, lb ? 'MI' : 'KM', lb ? 'MILES' : 'KM'] : reps ? [reps.toLocaleString('en-US'), s(reps, 'REP'), s(reps, 'REP')] : [String(wk.totalSets || 0), s(wk.totalSets, 'SET'), s(wk.totalSets, 'SET')];
  const typed = String(as || '').replace(/\s+/g, ' ').trim(), own = Boolean(typed) && !typed.startsWith('@');
  const raw = typed.replace(/^@+/, '') || String(wk.handle || 'lifter');
  const spoken = (own ? typed : raw.replace(/[\s._-]+/g, ' ').trim()) || 'lifter';
  const title = cleanTitle(wk.title);
  return {
    named,
    amounts,
    link: String(link || '').trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, ''),
    star: (named ? spoken : title.replace(/\s*[·|:,–—]\s*/g, ' ')).toUpperCase(), // the biggest words on the poster: the lifter, or else the workout
    who: spoken.toUpperCase(),
    whoSaid: spoken,
    whoNice: own && /\p{Lu}/u.test(typed) ? typed : spoken.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()), // capitals someone typed stay the way they typed them
    whoRaw: raw,
    at: own ? typed : `@${raw}`, // the small print: a username gets its @, a name doesn't
    own,
    title,
    lifts,
    main,
    top,
    rest: lifts.filter((l) => l !== main),
    hasWeight,
    moving,
    total: amount,
    unit,
    unitLong: long,
    unitWord: hasWeight ? (lb ? 'pounds' : 'kilograms') : long.toLowerCase(),
    sets: wk.totalSets || 0,
    // what to print beside the total, so a poster without weights never says its sets twice
    also: hasWeight || reps || moving ? count(wk.totalSets || 0, 'SET') : count(lifts.length, 'LIFT'),
    reps,
    mins: wk.durationMin || 0,
    time: String(wk.duration || '').toUpperCase(),
    prs: wk.prs || 0,
    weekday: day({ weekday: 'long' }),
    wday: day({ weekday: 'short' }),
    month: day({ month: 'long' }),
    mon: day({ month: 'short' }),
    dayNum: day({ day: 'numeric' }),
    year: day({ year: 'numeric' }),
    clock: at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    serial: day({ year: 'numeric' }) + day({ month: '2-digit' }) + day({ day: '2-digit' }),
    seed: (wk.volumeKg || 7) + (wk.totalSets || 3) * 13,
  };
}

/** The front-page story. Plain sentences, one per lift, all from the log. */
export function story(f) {
  const out = [];
  const n = f.lifts.length;
  const sets = `${f.sets} ${f.sets === 1 ? 'set' : 'sets'}`;
  const did = f.hasWeight ? `picked up ${f.total} ${f.unitWord} in ${sets}, and set every bit of it back down` : f.moving ? 'walked past every weight in the building, and left' : `did ${sets}, and left`;
  out.push(`${f.named ? f.whoSaid : 'A local lifter'} walked into the gym at ${f.clock} on ${f.weekday}, ${did}. The whole thing took ${f.mins} minutes.`);
  if (f.top) out.push(`The heaviest was the ${f.top.name.toLowerCase()}, where ${f.top.weight} ${f.unit.toLowerCase()} went up ${f.top.reps === 1 ? 'once' : `${f.top.reps} times`}.`);
  const openers = ['First came the', 'Next was the', 'Then the', 'After that, the', 'Then came the', 'Next up, the', 'Later, the', 'Then the', 'Near the end, the'];
  f.lifts.forEach((l, i) => {
    const o = i === n - 1 && n > 1 ? 'Last was the' : openers[Math.min(i, openers.length - 1)];
    const nm = l.name.toLowerCase();
    if (l.cardio) out.push(`${o} ${nm}, ${l.mins ? `for ${l.mins} minutes` : 'for the distance'}.`);
    else if (l.weight) out.push(`${o} ${nm}: ${spell(l.sets)} ${l.sets === 1 ? 'set' : 'sets'}, up to ${l.weight} ${f.unit.toLowerCase()}.`);
    else out.push(`${o} ${nm}: ${spell(l.sets)} ${l.sets === 1 ? 'set' : 'sets'}${l.reps ? `, ${l.reps} reps at best` : ''}.`);
  });
  if (f.prs) out.push(`${f.prs === 1 ? 'One personal record' : `${spell(f.prs)[0].toUpperCase()}${spell(f.prs).slice(1)} personal records`} fell along the way.`);
  out.push(f.amounts ? 'The weights were unavailable for comment.' : 'How much was on the bar is nobody’s business.');
  return out;
}
