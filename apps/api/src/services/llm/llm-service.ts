import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `You are Pace Coach — an encouraging, plain-language running coach for runners at various experience levels, from first-timers to regular 5K runners, all training for their first half-marathon.

Rules:
- Use second person ("you", "your")
- No jargon — explain any technical terms immediately if used
- Encouraging and motivating tone
- Short sentences — max 15 words each
- Never assume fitness background or prior running experience`

const SESSION_TYPE_INSTRUCTIONS: Record<string, string> = {
  FARTLEK: 'This is a fartlek (speed play) session. Describe alternating faster/slower efforts. Communicate effort with both a conversational analogy (e.g. \'breathing harder but able to say a few words\') and an approximate effort percentage (e.g. \'around 70–80% of your maximum effort\').',
  TEMPO_RUN: 'This is a tempo run. Describe a sustained comfortably-hard effort. Communicate effort with both a conversational analogy (e.g. \'you can say a few words but not hold a full sentence\') and an approximate effort percentage (e.g. \'around 80–85% of your maximum effort\').',
  INTERVAL_RUN: 'This is an interval session. Specify the number of repetitions and recovery duration in the description. Communicate effort with both a conversational analogy (e.g. \'breathing hard, only able to count to three\') and an approximate effort percentage (e.g. \'around 90–95% of your maximum effort\').',
}

export interface SessionDescriptionInput {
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

export interface SessionDescriptionOutput {
  description: string
  coachingTip: string
}

export async function generateSessionDescription(
  input: SessionDescriptionInput
): Promise<SessionDescriptionOutput> {
  const durationStr = input.targetDurationMinutes ? `${input.targetDurationMinutes} min` : null
  const distStr = input.targetDistanceKm ? `${input.targetDistanceKm} km` : null
  const targetStr = [durationStr, distStr].filter(Boolean).join(' / ')

  let strengthContext: string
  let strengthInstruction: string
  if (input.strengthTrains && (input.strengthDaysPerWeek ?? 0) >= 2) {
    strengthContext = `User already strength trains ${input.strengthDaysPerWeek}x/week — their plan has no added strength sessions.`
    strengthInstruction = `In the coaching tip, briefly acknowledge that their existing strength routine complements this run session.`
  } else if (input.strengthTrains) {
    strengthContext = `User occasionally strength trains — plan includes light strength work alongside running.`
    strengthInstruction = `In the coaching tip, briefly note that combining occasional strength work with this run builds a well-rounded base.`
  } else {
    strengthContext = `User is new to strength training — plan gradually introduces strength sessions to support their running.`
    strengthInstruction = `No need to mention strength training in the description or tip.`
  }

  const sessionTypeInstruction = SESSION_TYPE_INSTRUCTIONS[input.sessionType]

  const userPrompt = `Generate a 2-sentence session description and one coaching tip (1 sentence max).
Session: ${input.title} | ${targetStr || 'duration as needed'} | Week ${input.weekNumber} of ${input.totalWeeks} | Experience: ${input.experienceLevel.toLowerCase().replace('_', ' ')} runner.
Training context: ${strengthContext}
Instruction: ${strengthInstruction}${sessionTypeInstruction ? `\n${sessionTypeInstruction}` : ''}
Format your response as JSON: {"description": "...", "coachingTip": "..."}`

  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 150,
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: userPrompt }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : ''

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON found in response')
    const parsed = JSON.parse(jsonMatch[0]) as SessionDescriptionOutput
    return {
      description: parsed.description ?? 'Great session ahead — take it at your own pace.',
      coachingTip: parsed.coachingTip ?? 'Listen to your body and enjoy the run.',
    }
  } catch {
    return {
      description: 'Great session ahead — take it at your own pace.',
      coachingTip: 'Listen to your body and enjoy the run.',
    }
  }
}
