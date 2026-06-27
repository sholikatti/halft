import fp from 'fastify-plugin'
import { FastifyInstance, FastifyError } from 'fastify'

export default fp(async (app: FastifyInstance) => {
  app.setErrorHandler((error: FastifyError, _request, reply) => {
    const statusCode = error.statusCode ?? 500
    app.log.error({ err: error, statusCode }, error.message)

    reply.status(statusCode).send({
      error: {
        code: error.code ?? 'INTERNAL_ERROR',
        message: statusCode < 500 ? error.message : 'Internal server error',
      },
    })
  })
})
