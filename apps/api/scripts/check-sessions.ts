import 'dotenv/config'
import prisma from '../src/db/client'

async function main() {
  const plan = await prisma.trainingPlan.findUnique({
    where: { id: 'f220486b-bd35-4acd-a1a1-7b5f9d5cc9dd' },
    include: {
      weeks: {
        take: 1,
        include: { sessions: { orderBy: { dayOfWeek: 'asc' } } }
      }
    }
  })

  const week = plan?.weeks[0]
  if (!week) { console.log('No weeks found'); return }
  console.log('Week start:', week.startDate.toISOString().slice(0,10))
  for (const s of week.sessions) {
    console.log(`  day ${s.dayOfWeek} ${s.sessionType.padEnd(12)} sessionDate=${s.sessionDate?.toISOString().slice(0,10) ?? 'NULL'} id=${s.id}`)
  }
  await prisma.$disconnect()
}

main().catch(console.error)
