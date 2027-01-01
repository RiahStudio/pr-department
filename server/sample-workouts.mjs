// Clearly-labeled sample Hevy workouts for preview before connecting a real Hevy account.
// Runs through the exact same `buildRealWorkoutSummaries()` math as real Hevy API payloads.

export function createSampleHevyWorkouts() {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const span = (daysAgo, mins) => ({
    start_time: new Date(now - daysAgo * dayMs).toISOString(),
    end_time: new Date(now - daysAgo * dayMs + mins * 60000).toISOString(),
  });
  const sets = (arr) =>
    arr.map(([w, r], index) => ({
      index,
      type: 'normal',
      weight_kg: w,
      reps: r,
      distance_meters: null,
      duration_seconds: null,
      rpe: null,
    }));

  return [
    // Latest sample workout
    {
      id: 'sample_upper_latest',
      title: 'Heavy · Modified Upper',
      ...span(0, 101),
      exercises: [
        { title: 'Bench Press (Barbell)', exercise_template_id: 'T_BENCH', sets: sets([[90, 8], [90, 8], [90, 7], [85, 8]]) },
        { title: 'Weighted Chin Up', exercise_template_id: 'T_CHIN', sets: sets([[85, 8], [85, 8], [85, 7]]) },
        { title: 'Incline Bench Press (Dumbbell)', exercise_template_id: 'T_INCDB', sets: sets([[32.5, 10], [32.5, 10], [32.5, 9]]) },
        { title: 'Seated Row (Machine)', exercise_template_id: 'T_MROW', sets: sets([[75, 12], [75, 12], [75, 11]]) },
        { title: 'Lateral Raise (Dumbbell)', exercise_template_id: 'T_LAT', sets: sets([[14, 15], [14, 15], [14, 14], [14, 14]]) },
        { title: 'Cable Fly Crossovers', exercise_template_id: 'T_FLY', sets: sets([[17.5, 14], [17.5, 14], [17.5, 12]]) },
        { title: 'Triceps Rope Pushdown', exercise_template_id: 'T_TRI', sets: sets([[32.5, 12], [32.5, 12], [32.5, 11]]) },
        { title: 'Hammer Curl (Dumbbell)', exercise_template_id: 'T_CURL', sets: sets([[18, 12], [18, 12], [18, 10]]) },
      ],
    },
    // Second sample workout (Legs)
    {
      id: 'sample_legs_recent',
      title: 'Lower A · Heavy',
      ...span(3, 76),
      exercises: [
        { title: 'Squat (Barbell)', exercise_template_id: 'T_SQUAT', sets: sets([[125, 6], [125, 6], [125, 6], [120, 6]]) },
        { title: 'Romanian Deadlift (Barbell)', exercise_template_id: 'T_RDL', sets: sets([[110, 8], [110, 8], [110, 8]]) },
        { title: 'Leg Press (Machine)', exercise_template_id: 'T_LPRESS', sets: sets([[210, 12], [210, 12], [210, 10]]) },
        { title: 'Seated Leg Curl (Machine)', exercise_template_id: 'T_LCURL', sets: sets([[60, 14], [60, 13], [60, 12]]) },
        { title: 'Standing Calf Raise (Machine)', exercise_template_id: 'T_CALF', sets: sets([[75, 15], [75, 15], [75, 15]]) },
      ],
    },
    // Older baseline workout so real PR detection catches genuine improvements
    {
      id: 'sample_upper_prev',
      title: 'Heavy · Modified Upper',
      ...span(7, 94),
      exercises: [
        { title: 'Bench Press (Barbell)', exercise_template_id: 'T_BENCH', sets: sets([[87.5, 8], [87.5, 7], [85, 8], [85, 7]]) },
        { title: 'Weighted Chin Up', exercise_template_id: 'T_CHIN', sets: sets([[82.5, 8], [82.5, 7], [82.5, 7]]) },
        { title: 'Incline Bench Press (Dumbbell)', exercise_template_id: 'T_INCDB', sets: sets([[32.5, 10], [32.5, 9], [32.5, 9]]) },
        { title: 'Seated Row (Machine)', exercise_template_id: 'T_MROW', sets: sets([[70, 12], [70, 12], [70, 10]]) },
        { title: 'Lateral Raise (Dumbbell)', exercise_template_id: 'T_LAT', sets: sets([[14, 15], [14, 14], [14, 14]]) },
        { title: 'Cable Fly Crossovers', exercise_template_id: 'T_FLY', sets: sets([[15, 14], [15, 14], [15, 12]]) },
        { title: 'Triceps Rope Pushdown', exercise_template_id: 'T_TRI', sets: sets([[32.5, 12], [32.5, 11], [32.5, 11]]) },
        { title: 'Hammer Curl (Dumbbell)', exercise_template_id: 'T_CURL', sets: sets([[16, 12], [16, 12], [16, 10]]) },
      ],
    },
  ];
}
