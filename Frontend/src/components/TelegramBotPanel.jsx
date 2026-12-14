import { useCallback, useEffect, useState } from 'react'
import { expertApi } from '../api/expertClient'

const QUICK_COMMANDS = [
  '/start',
  '/status',
  '/facts',
  '/rules',
  '/forward',
  '/backward Action.RestockBeans Urgent',
  '/report',
]

/**
 * Reusable Telegram Bot management interface:
 * - Connect / test / pause / disconnect @BotFather token
 * - Send Forward Chaining, Backward Chaining, or custom messages
 * - Simulate slash commands & inspect live incoming chat activity with 1-click Chat ID capture
 */
export default function TelegramBotPanel({
  facts = [],
  firingThreshold = 0.2,
  knownGoals = [],
  onStatusChange = null,
}) {
  const [status, setStatus] = useState(null)
  const [serverOnline, setServerOnline] = useState(false)

  // Config form
  const [botToken, setBotToken] = useState('')
  const [defaultChatId, setDefaultChatId] = useState('')
  const [allowedChatIds, setAllowedChatIds] = useState('')
  const [enabled, setEnabled] = useState(true)

  // Send message / report form
  const [sendMode, setSendMode] = useState('forward') // 'forward' | 'backward' | 'custom'
  const [sendChatId, setSendChatId] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [backwardGoal, setBackwardGoal] = useState('Action.RestockBeans')
  const [backwardVal, setBackwardVal] = useState('Urgent')

  // Simulator
  const [simCmd, setSimCmd] = useState('/forward')
  const [simReply, setSimReply] = useState('')

  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadStatus = useCallback(async () => {
    setError('')
    try {
      const res = await expertApi.telegramStatus()
      setServerOnline(true)
      setStatus(res)
      onStatusChange?.(res)
      setEnabled(res.enabled ?? true)
      if (res.defaultChatId) {
        setDefaultChatId((prev) => prev || res.defaultChatId)
        setSendChatId((prev) => prev || res.defaultChatId)
      }
      if (res.allowedChatIds?.length) {
        setAllowedChatIds((prev) => prev || res.allowedChatIds.join(', '))
      }
    } catch (e) {
      setServerOnline(false)
      setError(e.message)
    }
  }, [onStatusChange])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (!status?.configured || !status?.enabled) return
    const id = setInterval(() => {
      loadStatus()
    }, 4000)
    return () => clearInterval(id)
  }, [status?.configured, status?.enabled, loadStatus])

  async function handleTestToken() {
    setBusy('test')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.testTelegramToken(botToken.trim())
      setNotice(`${res.message} Click "Save & Connect Bot" to activate auto-reply polling.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  async function handleSaveConfig(e) {
    e.preventDefault()
    setBusy('save')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.saveTelegramConfig({
        botToken: botToken.trim() || null,
        defaultChatId: defaultChatId.trim(),
        allowedChatIds: allowedChatIds.trim(),
        enabled,
        clearToken: false,
      })
      setStatus(res.status)
      onStatusChange?.(res.status)
      setBotToken('')
      if (defaultChatId.trim()) setSendChatId(defaultChatId.trim())
      setNotice('Telegram bot settings saved. Long-polling updates status within ~3 seconds.')
      setTimeout(() => loadStatus(), 3200)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  async function handleTogglePolling() {
    if (!status) return
    setBusy('toggle')
    setError('')
    setNotice('')
    try {
      const nextEnabled = !status.enabled
      const res = await expertApi.saveTelegramConfig({
        enabled: nextEnabled,
        defaultChatId: defaultChatId.trim(),
        allowedChatIds: allowedChatIds.trim(),
      })
      setStatus(res.status)
      setEnabled(nextEnabled)
      onStatusChange?.(res.status)
      setNotice(nextEnabled ? 'Telegram polling resumed.' : 'Telegram polling paused.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  async function handleClearToken() {
    setBusy('clear')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.saveTelegramConfig({
        clearToken: true,
        enabled: false,
        defaultChatId: defaultChatId.trim(),
        allowedChatIds: allowedChatIds.trim(),
      })
      setStatus(res.status)
      onStatusChange?.(res.status)
      setBotToken('')
      setNotice('Removed saved Telegram bot token.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  async function handleSend(e) {
    e.preventDefault()
    setBusy('send')
    setError('')
    setNotice('')
    try {
      const res = await expertApi.sendTelegramReport({
        chatId: (sendChatId || defaultChatId).trim() || null,
        mode: sendMode,
        customMessage: sendMode === 'custom' ? customMessage : null,
        goalKey: sendMode === 'backward' ? backwardGoal : null,
        expectedValue: sendMode === 'backward' ? backwardVal : null,
        facts,
        firingThreshold: Number(firingThreshold),
      })
      setNotice(res.message)
      await loadStatus()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  async function runSimulator(cmdText) {
    setSimCmd(cmdText)
    setBusy('sim')
    setError('')
    try {
      const res = await expertApi.simulateTelegramCommand(cmdText)
      setSimReply(res.reply || '')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  function adoptChatId(chatId) {
    const idStr = String(chatId)
    setDefaultChatId(idStr)
    setSendChatId(idStr)
    setNotice(`Selected Chat ID ${idStr}. Click "Save Bot Settings" to persist it as default.`)
  }

  function addAllowedChatId(chatId) {
    const idStr = String(chatId)
    const parts = allowedChatIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!parts.includes(idStr)) {
      const next = [...parts, idStr].join(', ')
      setAllowedChatIds(next)
      setNotice(`Added ${idStr} to Allowed Chat IDs. Click "Save Bot Settings" to apply.`)
    }
  }

  return (
    <div className="space-y-4">
      {error && <div className="alert error">{error}</div>}
      {notice && (
        <div className="alert border border-[#b7f0df] bg-light-success text-[#0b7a64]">
          {notice}
        </div>
      )}

      {!serverOnline && (
        <div className="card border-warning/50 bg-[#fffaf0]">
          <div className="text-sm font-bold text-heading">Expert System API Offline</div>
          <p className="mt-1 text-xs text-text">
            Start the C# server first to connect and control your Telegram bot:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-dark px-3 py-2 text-xs text-white">
            ./dev.sh
          </pre>
        </div>
      )}

      {/* Connection & Token Card */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-heading">
              1. Connect Telegram Bot Token
            </h3>
            <p className="mt-0.5 text-xs text-secondary">
              Get a token from <code>@BotFather</code> on Telegram, paste it below, and test or save. Uses long-polling (works inside Codespaces).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${status?.connected ? 'ok' : 'off'}`}>
              {status?.connected
                ? `Connected (@${status.botUsername})`
                : status?.configured && !status?.enabled
                ? 'Paused'
                : status?.configured
                ? 'Configured (Connecting…)'
                : 'Not Configured'}
            </span>
            <button type="button" className="btn light small" onClick={loadStatus}>
              Refresh
            </button>
          </div>
        </div>

        {status?.lastError && (
          <div className="alert error mt-3 mb-0">{status.lastError}</div>
        )}

        <form onSubmit={handleSaveConfig} className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="space-y-2.5">
            <div>
              <label className="field-label mt-0">Bot Token (from @BotFather)</label>
              <div className="flex gap-2">
                <input
                  type="password"
                  className="field-input flex-1"
                  placeholder={
                    status?.configured
                      ? '•••••••••••• (token saved — enter new token to replace)'
                      : '123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxx'
                  }
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                />
                <button
                  type="button"
                  className="btn light"
                  disabled={!serverOnline || busy === 'test'}
                  onClick={handleTestToken}
                >
                  {busy === 'test' ? 'Testing…' : 'Test Token'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="field-label mt-0">Default Chat ID</label>
                <input
                  className="field-input"
                  placeholder="Send /start to bot to see ID"
                  value={defaultChatId}
                  onChange={(e) => setDefaultChatId(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label mt-0">Allowed Chat IDs (security)</label>
                <input
                  className="field-input"
                  placeholder="Comma-separated (blank = open)"
                  value={allowedChatIds}
                  onChange={(e) => setAllowedChatIds(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" className="btn" disabled={!serverOnline || busy === 'save'}>
                {busy === 'save' ? 'Saving…' : 'Save & Connect Bot'}
              </button>
              {status?.configured && (
                <>
                  <button
                    type="button"
                    className="btn light"
                    disabled={busy === 'toggle'}
                    onClick={handleTogglePolling}
                  >
                    {status.enabled ? 'Pause Polling' : 'Resume Polling'}
                  </button>
                  <button
                    type="button"
                    className="btn danger"
                    disabled={busy === 'clear'}
                    onClick={handleClearToken}
                  >
                    Disconnect &amp; Clear Token
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-bg p-3.5 text-xs text-text">
            <div className="font-bold text-heading">Quick Setup Checklist</div>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4">
              <li>
                Open Telegram and message <code>@BotFather</code> → send <code>/newbot</code> → copy the HTTP API token.
              </li>
              <li>
                Paste the token here and click <strong>Test Token</strong>, then <strong>Save &amp; Connect Bot</strong>.
              </li>
              <li>
                Open your new bot in Telegram and send <code>/start</code> — your <strong>Chat ID</strong> will appear both in Telegram and in the <strong>Recent Bot Activity</strong> table below.
              </li>
              <li>
                Click <strong>Use Chat ID</strong> on that row so reports &amp; alerts know where to send.
              </li>
            </ol>
          </div>
        </form>
      </div>

      {/* Send Reports/Messages + Command Tester */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="text-base font-bold text-heading">
            2. Send Inference Report or Message to Telegram
          </h3>
          <p className="mt-0.5 text-xs text-secondary">
            Push Forward Chaining alerts, Backward Chaining proofs, or custom notices directly to a Telegram chat.
          </p>

          <form onSubmit={handleSend} className="mt-3 space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="field-label mt-0">Message Mode</label>
                <select
                  className="field-input"
                  value={sendMode}
                  onChange={(e) => setSendMode(e.target.value)}
                >
                  <option value="forward">Forward Chaining Report</option>
                  <option value="backward">Backward Chaining Proof</option>
                  <option value="custom">Custom Message</option>
                </select>
              </div>
              <div>
                <label className="field-label mt-0">Target Chat ID</label>
                <input
                  className="field-input"
                  placeholder={defaultChatId || 'e.g. 123456789'}
                  value={sendChatId}
                  onChange={(e) => setSendChatId(e.target.value)}
                />
              </div>
            </div>

            {sendMode === 'backward' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="field-label mt-0">Goal Key</label>
                  <input
                    className="field-input"
                    list="tg-goal-keys"
                    value={backwardGoal}
                    onChange={(e) => setBackwardGoal(e.target.value)}
                  />
                  <datalist id="tg-goal-keys">
                    {knownGoals.map((g) => (
                      <option key={g.key} value={g.key} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="field-label mt-0">Expected Value</label>
                  <input
                    className="field-input"
                    value={backwardVal}
                    onChange={(e) => setBackwardVal(e.target.value)}
                    placeholder="Urgent"
                  />
                </div>
              </div>
            )}

            {sendMode === 'custom' && (
              <div>
                <label className="field-label mt-0">Message Text</label>
                <textarea
                  rows={3}
                  className="field-input"
                  placeholder="Type any operational alert for your cafe staff..."
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                />
              </div>
            )}

            <button
              type="submit"
              className="btn w-full"
              disabled={!serverOnline || !status?.configured || busy === 'send'}
            >
              {busy === 'send' ? 'Sending to Telegram…' : 'Send to Telegram'}
            </button>
          </form>
        </div>

        {/* Command Simulator & Quick Actions */}
        <div className="card">
          <h3 className="text-base font-bold text-heading">
            3. Bot Command Tester &amp; Command Reference
          </h3>
          <p className="mt-0.5 text-xs text-secondary">
            Click a quick command or type your own (e.g. <code>/setfact Daily.CupsSold 80 0.95</code>) to preview the bot&apos;s reply.
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                className="btn light small"
                disabled={!serverOnline || busy === 'sim'}
                onClick={() => runSimulator(cmd)}
              >
                {cmd}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              runSimulator(simCmd)
            }}
            className="mt-2.5 flex gap-2"
          >
            <input
              className="field-input flex-1"
              value={simCmd}
              onChange={(e) => setSimCmd(e.target.value)}
              placeholder="/forward or /addrule ..."
            />
            <button type="submit" className="btn" disabled={!serverOnline || busy === 'sim'}>
              {busy === 'sim' ? 'Running…' : 'Run'}
            </button>
          </form>

          {simReply && (
            <pre className="mt-2.5 max-h-[210px] overflow-auto rounded-lg bg-dark p-3 text-xs whitespace-pre-wrap text-white">
              {simReply}
            </pre>
          )}
        </div>
      </div>

      {/* Live Recent Activity Table */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-heading">
              4. Recent Telegram Bot Activity
            </h3>
            <p className="mt-0.5 text-xs text-secondary">
              Incoming Telegram messages and pushed reports appear here. Use the action buttons to capture a user&apos;s Chat ID.
            </p>
          </div>
          <button type="button" className="btn light small" onClick={loadStatus}>
            Poll Refresh
          </button>
        </div>

        <div className="table-wrap mt-3">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Sender</th>
                <th>Chat ID</th>
                <th>Command / Event</th>
                <th>Reply Preview</th>
                <th className="text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody>
              {!status?.recentActivity?.length ? (
                <tr>
                  <td colSpan={6} className="empty">
                    No Telegram messages yet. Send <code>/start</code> to your bot in Telegram, then click Poll Refresh.
                  </td>
                </tr>
              ) : (
                status.recentActivity.map((entry, idx) => (
                  <tr key={`${entry.timestampUtc}-${entry.chatId}-${idx}`}>
                    <td className="text-xs whitespace-nowrap text-secondary">
                      {new Date(entry.timestampUtc).toLocaleTimeString()}
                    </td>
                    <td className="font-semibold text-heading">{entry.sender}</td>
                    <td>
                      <span className="badge">{entry.chatId}</span>
                    </td>
                    <td className="text-xs font-semibold text-heading">{entry.command}</td>
                    <td className="max-w-[280px] truncate text-xs text-text" title={entry.replyPreview}>
                      {entry.replyPreview}
                    </td>
                    <td className="actions">
                      {entry.chatId !== 0 && (
                        <>
                          <button
                            type="button"
                            className="btn light small"
                            onClick={() => adoptChatId(entry.chatId)}
                          >
                            Use Chat ID
                          </button>
                          <button
                            type="button"
                            className="btn light small"
                            onClick={() => addAllowedChatId(entry.chatId)}
                          >
                            + Allow ID
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
