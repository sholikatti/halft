import fp from 'fastify-plugin'
import { FastifyInstance } from 'fastify'

export default fp(async (app: FastifyInstance) => {
  app.addHook('onRequest', async (request) => {
    request.log.info(
      { method: request.method, url: request.url },
      'Incoming request'
    )
  })
})
