import 'dotenv/config'
import prisma from '../src/db/client'

async function backfill() {
  const sessions = await prisma.session.findMany({
    where: { sessionDate: null },
    include: { week: { select: { startDate: true } } },
  })

  console.log(`Found ${sessions.length} sessions with null sessionDate`)

  let updated = 0
  for (const session of sessions) {
    const sessionDate = new Date(session.week.startDate)
    sessionDate.setDate(sessionDate.getDate() + (session.dayOfWeek - 1))

    await prisma.session.update({
      where: { id: session.id },
      data: { sessionDate },
    })
    updated++
  }

  console.log(`Updated ${updated} sessions`)
  await prisma.$disconnect()
}

backfill().catch((err) => {
  console.error(err)
  process.exit(1)
})
