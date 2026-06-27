import 'dotenv/config'
import prisma from '../src/db/client'

const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ1c2VyLXdlYi0wMDIiLCJlbWFpbCI6IndlYjJAcGFjZWNvYWNoLmFwcCIsImlhdCI6MTc4MjUwMjQ0M30.Bnv7lg9X1-hjjQpmW0KaUNyBopQZaMh63aVOBBeFoSw'
const BASE = 'http://localhost:3000/api/v1'

async function req(method: string, path: string, body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${JSON.stringify(data)}`)
  return data
}

async function main() {
  // 1. Upsert user
  await prisma.user.upsert({
    where: { id: 'user-web-002' },
    update: {},
    create: { id: 'user-web-002', email: 'web2@pacecoach.app', passwordHash: 'seeded' },
  })
  console.log('✓ User created')

  // 2. Start onboarding
  await req('POST', '/onboarding/start', {})
  console.log('✓ Onboarding started')

  // 3. Answer steps 1–3 (skip step 4 since strength_trains=false, go straight to 5)
  await req('PATCH', '/onboarding/progress', { step: 1, answer: { experience_level: 'OCCASIONALLY' } })
  await req('PATCH', '/onboarding/progress', { step: 2, answer: { available_days_per_week: 4 } })
  await req('PATCH', '/onboarding/progress', { step: 3, answer: { strength_trains: false } })
  await req('PATCH', '/onboarding/progress', { step: 5, answer: { goal_race_date: '2026-12-31' } })
  console.log('✓ Steps answered')

  // 4. Complete onboarding → triggers plan generation
  const plan = await req('POST', '/onboarding/complete', {})
  console.log('✓ Plan created:', plan.plan_id, `(${plan.total_weeks} weeks)`)

  await prisma.$disconnect()
}

main().catch((err) => { console.error(err); process.exit(1) })
