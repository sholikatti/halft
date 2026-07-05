import { Queue, Worker, QueueOptions } from 'bullmq'

const redisConnection = {
  host: process.env.REDIS_HOST ?? 'localhost',
  port: parseInt(process.env.REDIS_PORT ?? '6379'),
}

const SESSION_DESCRIPTION_QUEUE = process.env.SESSION_DESCRIPTION_QUEUE ?? 'session-descriptions'

const defaultQueueOptions: QueueOptions = {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: true,
    removeOnFail: false,
  },
}

export { redisConnection, SESSION_DESCRIPTION_QUEUE, defaultQueueOptions, Queue, Worker }
