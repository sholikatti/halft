import request from 'supertest'
import { FastifyInstance } from 'fastify'
import { buildTestApp, createTestJwt, resetDatabase, createTestUser } from './setup.js'

let app: FastifyInstance
let token: string

const VALID_RACE_DATE = '2027-01-01'

beforeAll(async () => {
  app = await buildTestApp()
})

afterAll(async () => {
  await app.close()
})

beforeEach(async () => {
  await resetDatabase()
  const user = await createTestUser()
  token = createTestJwt(app, user.id)
})

describe('Strength training plan integration — US2', () => {
  it('generates zero STRENGTH sessions for a user who trains 3+ days per week', async () => {
    await setupOnboarding(app, token, { strengthTrains: true, strengthDaysPerWeek: 3 })

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(202)

    const allSessions = res.body.weeks.flatMap((w: { sessions: { session_type: string }[] }) => w.sessions)
    const strengthSessions = allSessions.filter((s: { session_type: string }) => s.session_type === 'STRENGTH')

    expect(strengthSessions).toHaveLength(0)
  })

  it('generates STRENGTH sessions for a user who does not strength train', async () => {
    await setupOnboarding(app, token, { strengthTrains: false, strengthDaysPerWeek: null })

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(202)

    const week1 = res.body.weeks[0]
    const strengthSessions = week1.sessions.filter((s: { session_type: string }) => s.session_type === 'STRENGTH')

    expect(strengthSessions.length).toBeGreaterThanOrEqual(1)
  })

  it('generates 1 optional STRENGTH session for occasional trainer (1 day/week)', async () => {
    await setupOnboarding(app, token, { strengthTrains: true, strengthDaysPerWeek: 1 })

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(202)

    const week1 = res.body.weeks[0]
    const strengthSessions = week1.sessions.filter((s: { session_type: string }) => s.session_type === 'STRENGTH')

    expect(strengthSessions).toHaveLength(1)
  })
})

async function setupOnboarding(
  app: FastifyInstance,
  token: string,
  opts: { strengthTrains: boolean; strengthDaysPerWeek: number | null }
) {
  await request(app.server).post('/api/v1/onboarding/start').set('Authorization', `Bearer ${token}`)

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 1, answer: { experience_level: 'REGULARLY_5K' } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 2, answer: { available_days_per_week: 5 } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 3, answer: { strength_trains: opts.strengthTrains } })

  if (opts.strengthTrains && opts.strengthDaysPerWeek != null) {
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 4, answer: { strength_days_per_week: opts.strengthDaysPerWeek } })
  }

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 5, answer: { goal_race_date: VALID_RACE_DATE } })
}
