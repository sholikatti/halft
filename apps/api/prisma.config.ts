import { defineConfig } from 'prisma/config'
import { config } from 'dotenv'

config({ override: true })

export default defineConfig({
  earlyAccess: true,
  schema: 'src/db/schema.prisma',
  datasource: {
    url: process.env.DATABASE_URL,
  },
})
