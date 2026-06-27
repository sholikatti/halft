import { Worker } from 'bullmq'
import { redisConnection, SESSION_DESCRIPTION_QUEUE } from './queue-config.js'
import { generateSessionDescription } from '../llm/llm-service.js'
import prisma from '../../db/client.js'

export interface DescriptionJobData {
  sessionId: string
  sessionType: string
  title: string
  targetDurationMinutes: number | null
  targetDistanceKm: number | null
  weekNumber: number
  totalWeeks: number
  experienceLevel: string
  strengthTrains: boolean
  strengthDaysPerWeek: number | null
}

interface Logger {
  info(obj: object, msg: string): void
  error(obj: object, msg: string): void
}

export function startDescriptionWorker(logger: Logger) {
  const worker = new Worker<DescriptionJobData>(
    SESSION_DESCRIPTION_QUEUE,
    async (job) => {
      const { sessionId, ...input } = job.data

      try {
        const result = await generateSessionDescription(input)

        await prisma.session.updateMany({
          where: { id: sessionId },
          data: {
            description: result.description,
            coachingTip: result.coachingTip,
            descriptionStatus: 'READY',
          },
        })

        logger.info({ sessionId, sessionType: input.sessionType }, 'Session description ready')
      } catch (err) {
        await prisma.session.updateMany({
          where: { id: sessionId },
          data: {
            description: getFallbackDescription(input.sessionType),
            coachingTip: 'Take it at your own pace and enjoy the process.',
            descriptionStatus: 'FAILED',
          },
        })

        logger.error(
          { sessionId, sessionType: input.sessionType, err: (err as Error).message },
          'Session description failed — fallback written'
        )
        throw err
      }
    },
    { connection: redisConnection, concurrency: 5 }
  )

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, 'Session description job exhausted retries')
  })

  return worker
}

function getFallbackDescription(sessionType: string): string {
  const fallbacks: Record<string, string> = {
    WALK_RUN: 'Alternate between walking and running. Start easy and build your confidence.',
    EASY_RUN: 'A comfortable run at a conversational pace. You should be able to speak in full sentences.',
    LONG_RUN: 'Your longest run of the week. Go slow — this builds your endurance foundation.',
    FARTLEK: 'Alternate between faster and slower efforts at your own feel. Push harder for a bit, then ease off and recover — repeat throughout the run.',
    TEMPO_RUN: 'A sustained comfortably-hard effort — around 80–85% of your maximum. You can say a few words but not hold a full sentence.',
    INTERVAL_RUN: 'Structured fast repetitions with recovery between each. Push hard for each rep, then walk or jog easy to recover before the next one.',
    STRENGTH: 'Bodyweight exercises to strengthen the muscles that support your running.',
    REST: 'Rest and recovery are just as important as training. Take it easy today.',
  }
  return fallbacks[sessionType] ?? 'A training session designed for your level.'
}
