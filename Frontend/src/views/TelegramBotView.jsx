import { useEffect, useState } from 'react'
import { expertApi } from '../api/expertClient'
import TelegramBotPanel from '../components/TelegramBotPanel'

/**
 * Dedicated Telegram Bot Control Center (/telegram-bot).
 * Lets admins connect their @BotFather token, test commands, send Expert System reports, and view live chat activity.
 */
export default function TelegramBotView() {
  const [sampleFacts, setSampleFacts] = useState([])
  const [knownGoals, setKnownGoals] = useState([])

  useEffect(() => {
    Promise.all([
      expertApi.getSampleFacts().catch(() => ({ facts: [] })),
      expertApi.listRules().catch(() => ({ rules: [] })),
    ]).then(([fRes, rRes]) => {
      setSampleFacts(fRes.facts || [])
      const map = new Map()
      for (const r of rRes.rules || []) {
        if (!r.conclusionKey) continue
        if (!map.has(r.conclusionKey)) map.set(r.conclusionKey, new Set())
        if (r.conclusionValue) map.get(r.conclusionKey).add(r.conclusionValue)
      }
      setKnownGoals([...map.entries()].map(([key, vals]) => ({ key, values: [...vals] })))
    })
  }, [])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>Telegram Bot Control Center</h2>
          <p className="mt-0.5 text-xs text-secondary">
            Connect your NineCafe Expert System to Telegram — manage bot token, test commands, push reports, and inspect live chats.
          </p>
        </div>
      </div>

      <TelegramBotPanel facts={sampleFacts} knownGoals={knownGoals} />
    </>
  )
}
