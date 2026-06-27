export interface Exercise {
  name: string
  sets: number
  reps: number
  notes: string
  description: string
}

const BEGINNER_EXERCISES: Exercise[] = [
  {
    name: 'Glute Bridge',
    sets: 3, reps: 12,
    notes: 'Keep hips level and squeeze at the top',
    description: 'Lie on your back with knees bent and feet flat on the floor, hip-width apart. Press your feet into the ground and lift your hips until your body forms a straight line from shoulders to knees. Squeeze your glutes at the top, hold for a moment, then lower slowly back down.',
  },
  {
    name: 'Bodyweight Squat',
    sets: 3, reps: 15,
    notes: 'Push knees out, chest tall',
    description: 'Stand with feet shoulder-width apart, toes turned out slightly. Send your hips back and bend your knees, lowering until your thighs are parallel to the floor (or as low as comfortable). Keep your chest tall and knees tracking over your toes. Drive through your heels to stand back up.',
  },
  {
    name: 'Single-Leg Deadlift',
    sets: 3, reps: 10,
    notes: 'Use a wall for balance if needed',
    description: 'Stand on one leg with a soft bend in the knee. Hinge forward at the hip, letting your opposite leg extend straight behind you for balance, until your torso is roughly parallel to the floor. Keep your back flat and hips square. Drive through the standing heel to return upright. Complete all reps on one side before switching.',
  },
  {
    name: 'Calf Raise',
    sets: 3, reps: 20,
    notes: 'Slow and controlled — 2 seconds up, 2 down',
    description: 'Stand with feet hip-width apart, holding a wall or chair lightly for balance. Slowly rise up onto the balls of your feet over 2 seconds, pause at the top, then lower back down over 2 seconds. For more challenge, perform on one leg at a time.',
  },
  {
    name: 'Side-Lying Hip Abduction',
    sets: 3, reps: 15,
    notes: 'Keep hips stacked, small controlled movement',
    description: 'Lie on your side with your body in a straight line, hips stacked directly on top of each other. Keeping your top leg straight and toes pointing slightly downward, lift it to about 45 degrees. Pause, then lower slowly. Avoid rolling your hips backward — the movement should be small and controlled.',
  },
  {
    name: 'Dead Bug',
    sets: 3, reps: 10,
    notes: 'Press lower back into floor throughout',
    description: 'Lie on your back with arms pointing straight up toward the ceiling and knees bent at 90 degrees above your hips. Press your lower back firmly into the floor. Slowly lower your right arm overhead and extend your left leg toward the floor at the same time, stopping just above the ground. Return to start, then repeat on the opposite side. That is one rep.',
  },
  {
    name: 'Reverse Lunge',
    sets: 3, reps: 10,
    notes: 'Step back, lower slowly, front knee over ankle',
    description: 'Stand tall with feet together. Step one foot directly back and lower your back knee toward the floor, keeping your front shin vertical and front knee tracking over your ankle. Lower until your back knee is just above the ground, then drive through your front heel to return to standing. Alternate legs or complete all reps on one side.',
  },
  {
    name: 'Bird Dog',
    sets: 3, reps: 10,
    notes: 'Keep back flat — no rotation in the hips',
    description: 'Start on all fours with wrists under shoulders and knees under hips. Brace your core and simultaneously extend your right arm forward and your left leg back until both are parallel to the floor. Hold for 2 seconds, keeping your back flat and hips level — imagine balancing a glass of water on your lower back. Return to start and repeat on the opposite side.',
  },
  {
    name: 'Wall Sit',
    sets: 3, reps: 1,
    notes: 'Hold for 30–45 seconds, thighs parallel to floor',
    description: 'Stand with your back flat against a wall and walk your feet out until your knees are at a 90-degree angle, thighs parallel to the floor. Keep your back pressed against the wall and arms relaxed at your sides or resting on your thighs. Hold the position for 30–45 seconds, breathing steadily throughout.',
  },
  {
    name: 'Step-Up',
    sets: 3, reps: 12,
    notes: 'Use a step or sturdy box, drive through the heel',
    description: 'Stand facing a step or sturdy box (roughly knee height). Place your right foot fully on the step. Drive through your right heel to lift your body up, bringing your left foot up to meet it. Step back down with your left foot first. Complete all reps leading with the right leg, then switch sides.',
  },
]

export function getStrengthSessionExercises(sessionIndex: number): Exercise[] {
  // Alternate between two exercise groupings across sessions
  const groupA = [0, 1, 2, 3, 4]   // indices in BEGINNER_EXERCISES
  const groupB = [5, 6, 7, 8, 9]
  const group = sessionIndex % 2 === 0 ? groupA : groupB
  return group.map((i) => BEGINNER_EXERCISES[i])
}
