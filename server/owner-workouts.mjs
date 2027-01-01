// The owner's own workouts for the local preview, kept in data/ (gitignored, never deployed).
import fs from 'node:fs';

export function loadOwnerWorkouts(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const workouts = (raw.workouts || []).map((w) => ({
      ...w,
      exercises: w.exercises.map((ex) => ({
        ...ex,
        sets: ex.sets.map((s, index) => (Array.isArray(s) ? { index, type: 'normal', weight_kg: s[0], reps: s[1] } : { index, type: 'normal', ...s })),
      })),
    }));
    return workouts.length ? { username: raw.username || 'lifter', workouts } : null;
  } catch {
    return null;
  }
}
