// Pure real-workout formatter: computes EXACT tonnage, sets, best lift, duration, and genuine PRs
// strictly from real Hevy `/v1/workouts` payloads — never invents fake weights or fake PRs.

function epley1RM(weightKg, reps) {
  const w = Number(weightKg);
  const r = Number(reps);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r <= 0) return 0;
  return r === 1 ? w : w * (1 + r / 30);
}

function formatDuration(startIso, endIso) {
  if (!startIso || !endIso) return { label: '—', minutes: 0 };
  const mins = Math.max(1, Math.round((new Date(endIso) - new Date(startIso)) / 60000));
  if (!Number.isFinite(mins)) return { label: '—', minutes: 0 };
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return {
    minutes: mins,
    label: h > 0 ? `${h}h ${m}m` : `${m}m`,
  };
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function round1(n) {
  return Math.round(Number(n || 0) * 10) / 10;
}

/**
 * Normalize an array of Hevy `/v1/workouts` into poster-ready real workout summaries,
 * computing authentic PRs by comparing each workout against ALL older workouts in the history.
 * With only part of the history (wholeHistory: false) nothing is called a PR: an older best could be missing.
 */
export function buildRealWorkoutSummaries(rawWorkouts = [], username = 'lifter', { wholeHistory = true } = {}) {
  const sorted = [...rawWorkouts].sort((a, b) => new Date(b.start_time) - new Date(a.start_time));

  // Walk chronologically (oldest -> newest) so PR checks strictly compare against real prior workouts
  const chrono = [...sorted].reverse();
  const priorBestE1rm = new Map();
  const priorBestWeight = new Map();
  const summariesById = new Map();

  for (const w of chrono) {
    const dur = formatDuration(w.start_time, w.end_time);
    let totalVolumeKg = 0;
    let totalWorkingSets = 0;
    let totalReps = 0;
    let prCount = 0;
    let topLift = { name: '', weightKg: 0, reps: 0, e1rm: 0 };

    const exercises = [];

    for (const ex of w.exercises || []) {
      const allSets = Array.isArray(ex.sets) ? ex.sets : [];
      const working = allSets.filter((s) => (s.type || 'normal') !== 'warmup');
      const setsToUse = working.length ? working : allSets;
      if (!setsToUse.length) continue;

      let exVolumeKg = 0;
      let exBestWeight = 0;
      let exBestRepsAtWeight = 0;
      let exBestE1rm = 0;
      let exTotalReps = 0;
      let exTotalDurationSec = 0;
      let exTotalDistanceM = 0;

      const setList = [];
      for (const s of setsToUse) {
        const wKg = Number(s.weight_kg || 0);
        const reps = Number(s.reps || 0);
        const sec = Number(s.duration_seconds || 0);
        const dist = Number(s.distance_meters || 0);

        if (wKg > 0 && reps > 0) {
          exVolumeKg += wKg * reps;
          const e1 = epley1RM(wKg, reps);
          if (e1 > exBestE1rm) exBestE1rm = e1;
          if (wKg > exBestWeight || (wKg === exBestWeight && reps > exBestRepsAtWeight)) {
            exBestWeight = wKg;
            exBestRepsAtWeight = reps;
          }
          if (e1 > topLift.e1rm) {
            topLift = { name: ex.title || 'Lift', weightKg: wKg, reps, e1rm: e1 };
          }
        }
        if (reps > 0) exTotalReps += reps;
        if (sec > 0) exTotalDurationSec += sec;
        if (dist > 0) exTotalDistanceM += dist;

        setList.push({
          weightKg: wKg > 0 ? round1(wKg) : null,
          reps: reps > 0 ? reps : null,
          durationSeconds: sec > 0 ? sec : null,
          distanceMeters: dist > 0 ? dist : null,
          rpe: s.rpe != null ? Number(s.rpe) : null,
        });
      }

      totalVolumeKg += exVolumeKg;
      totalWorkingSets += setsToUse.length;
      totalReps += exTotalReps;

      // Authentic PR check against prior workouts in fetched history
      const tid = ex.exercise_template_id || ex.title;
      const prevE1 = priorBestE1rm.get(tid);
      const prevW = priorBestWeight.get(tid);
      let isPr = false;
      if (!wholeHistory) {
        // unknown, so say nothing
      } else if (prevE1 !== undefined && exBestE1rm > prevE1 + 0.25) {
        isPr = true;
        prCount += 1;
      } else if (prevW !== undefined && exBestWeight > prevW + 0.1) {
        isPr = true;
        prCount += 1;
      }
      if (exBestE1rm > (prevE1 || 0)) priorBestE1rm.set(tid, exBestE1rm);
      if (exBestWeight > (prevW || 0)) priorBestWeight.set(tid, exBestWeight);

      exercises.push({
        templateId: ex.exercise_template_id || null,
        name: ex.title || 'Exercise',
        setsCount: setsToUse.length,
        bestWeightKg: exBestWeight > 0 ? round1(exBestWeight) : null,
        bestReps: exBestRepsAtWeight || (setList[0]?.reps ?? null),
        volumeKg: Math.round(exVolumeKg),
        durationSeconds: exTotalDurationSec || null,
        distanceMeters: exTotalDistanceM || null,
        pr: isPr,
        sets: setList,
      });
    }

    summariesById.set(w.id, {
      id: w.id,
      title: w.title || 'Workout',
      handle: username || 'lifter',
      date: formatDate(w.start_time),
      startTime: w.start_time,
      duration: dur.label,
      durationMin: dur.minutes,
      volumeKg: Math.round(totalVolumeKg),
      totalSets: totalWorkingSets,
      totalReps,
      prs: prCount,
      topLift: topLift.weightKg > 0
        ? { name: topLift.name, weightKg: round1(topLift.weightKg), reps: topLift.reps }
        : null,
      exercises,
    });
  }

  return sorted.map((w) => summariesById.get(w.id)).filter(Boolean);
}
