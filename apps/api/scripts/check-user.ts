import 'dotenv/config'
import prisma from '../src/db/client'

async function main() {
  const user = await prisma.user.findUnique({ where: { id: 'user-web-002' } })
  console.log('user:', JSON.stringify(user))

  const plan = await prisma.trainingPlan.findFirst({
    where: { userId: 'user-web-002', status: 'ACTIVE' },
    include: { weeks: { include: { sessions: { take: 3 } }, take: 2 } },
  })
  console.log('active plan:', JSON.stringify(plan, null, 2))

  await prisma.$disconnect()
}

main().catch(console.error)
