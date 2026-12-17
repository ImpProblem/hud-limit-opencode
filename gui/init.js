const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")

const REFRESH_SECONDS = 60
const OPENAI_USAGE_URL = "https://chatgpt.com/settings/usage"
const OPENCODE_CONSOLE_URL = "https://opencode.ai/console"

module.exports = plugin.defineWindow((ctx) => {
  const { Server, I18n, System, Sessions, Store, Commands } = ctx.services

  const pills = Store.Value("pills", {
    folder: true,
    openai: true,
    openaiData: "",
    openaiCheckedAt: 0,
  })
  const changed = ctx.CreateSignal()
  const contributions = []

  let go = null
  let goUsageUrl = null
  let openai = null
  let openaiState = "loading"
  let disposed = false
  let timer = null

  const refresh = () => {
    for (const contribution of contributions) contribution.Refresh()
  }

  const notify = () => {
    changed.Fire()
    refresh()
  }

  const duration = (resetsAt) => {
    const minutes = Math.max(0, Math.floor((resetsAt - Date.now()) / 60000))
    const days = Math.floor(minutes / 1440)
    const hours = Math.floor((minutes % 1440) / 60)
    const rest = minutes % 60

    if (days > 0) return `${days}${I18n.T("unitDay")} ${hours}${I18n.T("unitHour")}`
    if (hours > 0) return `${hours}${I18n.T("unitHour")} ${rest}${I18n.T("unitMinute")}`
    return `${rest}${I18n.T("unitMinute")}`
  }

  const when = (meter) => I18n.T("reset", { when: duration(meter.resetsAt) })

  const loadGo = async () => {
    try {
      const routed = Sessions.Routed()
      const directory = routed ? routed.directory : undefined
      const res = await Server.RequestAsync(
        "GET",
        "/api/experimental/usage/limits",
        undefined,
        directory ? { directory } : undefined,
      )

      if (!res.ok || !res.json || !res.json.data) {
        go = null
        goUsageUrl = null
        return
      }

      go = res.json.data.go || null
      const workspace = res.json.data.workspace
      goUsageUrl = workspace && workspace.usageURL ? workspace.usageURL : null
    } catch (error) {
      go = null
      goUsageUrl = null
    }
  }

  /** OpenAI plan windows come from a legacy Codex login; token sharing cannot read them. */
  const loadOpenAI = async () => {
    if (!pills.Get().openai) {
      openai = null
      openaiState = "missing"
      return
    }

    try {
      const res = await Server.RequestAsync("GET", "/api/credential")
      const credentials = res.ok && res.json && Array.isArray(res.json.data) ? res.json.data : null

      if (!credentials) {
        openaiState = "error"
        return
      }

      const legacy = credentials.filter((entry) => {
        const value = entry ? entry.value : null
        return (
          entry &&
          entry.integrationID === "openai" &&
          value &&
          value.type === "oauth" &&
          (value.methodID === "chatgpt-browser" || value.methodID === "chatgpt-headless")
        )
      })
      const chosen = legacy.find((entry) => entry.active) || legacy[legacy.length - 1]

      if (!chosen || !chosen.value || chosen.value.type !== "oauth") {
        openai = null
        openaiState = "missing"
        return
      }

      const accountId = chosen.value.metadata ? chosen.value.metadata.accountID : undefined
      const input = { access: chosen.value.access }
      if (typeof accountId === "string") input.accountId = accountId

      const rpc = await Server.RpcAsync("usage-hud-openai", "usage", input)
      const result = rpc.ok && rpc.json ? rpc.json.output : null

      if (!result) {
        openaiState = "error"
        return
      }

      openaiState =
        result.status === "ok"
          ? "ok"
          : result.status === "expired"
            ? "expired"
            : result.status === "missing"
              ? "missing"
              : "error"

      if (result.status !== "ok") return

      openai = result
      const current = pills.Get()
      pills.Set({
        folder: current.folder,
        openai: current.openai,
        openaiData: JSON.stringify(result),
        openaiCheckedAt: result.checkedAt,
      })
    } catch (error) {
      openaiState = "error"
    }
  }

  const goSummary = () => {
    if (!go) return ""
    return [go.rolling.percent, go.weekly.percent, go.monthly.percent].map((p) => `${p}%`).join(" · ")
  }

  const goRows = () => {
    if (!go) return []

    return [
      { id: "rolling", label: `${go.rolling.percent}%`, detail: `${I18n.T("rolling")} · ${when(go.rolling)}` },
      { id: "weekly", label: `${go.weekly.percent}%`, detail: `${I18n.T("weekly")} · ${when(go.weekly)}` },
      { id: "monthly", label: `${go.monthly.percent}%`, detail: `${I18n.T("monthly")} · ${when(go.monthly)}` },
      {
        id: "all",
        label: I18n.T("viewAll"),
        run: () => {
          if (goUsageUrl) System.OpenExternal(goUsageUrl)
          else if (!Commands.Run("usage.view")) System.OpenExternal(OPENCODE_CONSOLE_URL)
        },
      },
    ]
  }

  const goTone = () => {
    if (!go) return undefined
    const meters = [go.rolling, go.weekly, go.monthly]
    const limited = meters.some((meter) => meter.limited)
    const worst = meters.reduce((max, meter) => Math.max(max, meter.percent), 0)

    if (limited || worst >= 90) return "danger"
    if (worst >= 70) return "warning"
    return undefined
  }

  /** Live numbers when the backend answers, otherwise the last good snapshot. */
  const openaiSnapshot = () => {
    if (openai) return openai

    const stored = pills.Get()
    if (!stored.openaiCheckedAt || !stored.openaiData) return null

    try {
      const parsed = JSON.parse(stored.openaiData)
      return parsed && Array.isArray(parsed.windows) ? parsed : null
    } catch (error) {
      return null
    }
  }

  const openaiStale = () => openaiState !== "ok" && openaiSnapshot() !== null

  const openaiPercent = (used) => {
    if (!Number.isFinite(used) || used <= 0) return 0
    return used < 1 ? Math.round(used * 10) / 10 : Math.round(used)
  }

  const openaiWindowLabel = (seconds) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return I18n.T("openaiTitle")

    if (seconds >= 86400) {
      const days = Math.max(1, Math.round(seconds / 86400))
      return days === 7 ? I18n.T("openaiWeekly") : I18n.T("openaiDays", { days: String(days) })
    }

    const hours = Math.max(1, Math.round(seconds / 3600))
    return hours === 5 ? I18n.T("openaiFiveHour") : I18n.T("openaiHours", { hours: String(hours) })
  }

  const openaiPlanName = (plan) => {
    if (!plan) return "ChatGPT"
    const known = {
      plus: "Plus",
      pro: "Pro",
      prolite: "Pro",
      business: "Business",
      enterprise: "Enterprise",
      team: "Team",
      go: "Go",
      free: "Free",
    }
    const key = plan.toLowerCase()
    const name = known[key] || plan.charAt(0).toUpperCase() + plan.slice(1)
    return `ChatGPT ${name}`
  }

  const openaiWorst = () => {
    const data = openaiSnapshot()
    if (!data) return 0
    return (data.windows || []).reduce((max, window) => Math.max(max, window.used), 0)
  }

  const openaiTone = () => {
    const data = openaiSnapshot()
    if (!data) return "warning"
    if ((data.windows || []).some((window) => window.limited) || openaiWorst() >= 90) return "danger"
    if (openaiWorst() >= 70 || openaiStale()) return "warning"
    return undefined
  }

  const openaiSummary = () => {
    const data = openaiSnapshot()
    if (!data) return I18n.T("openaiAuth")
    const windows = data.windows || []
    if (!windows.length) return "—"
    return `${openaiStale() ? "~" : ""}${windows.map((window) => `${openaiPercent(window.used)}%`).join(" · ")}`
  }

  const openaiRows = () => {
    const data = openaiSnapshot()
    const open = { id: "usage", label: I18n.T("openaiOpen"), run: () => System.OpenExternal(OPENAI_USAGE_URL) }

    if (!data) {
      const reason =
        openaiState === "missing"
          ? I18n.T("openaiMissing")
          : openaiState === "expired"
            ? I18n.T("openaiExpired")
            : I18n.T("openaiFailed")

      const row = { id: "session", label: reason }
      if (openaiState === "expired") row.detail = I18n.T("openaiExpiredHint")
      return [row, open]
    }

    const rows = (data.windows || []).map((window, index) => ({
      id: `window-${index}`,
      label: `${openaiPercent(window.used)}%`,
      detail: `${openaiWindowLabel(window.seconds)} · ${when({
        percent: window.used,
        limited: window.limited,
        resetsAt: window.resetsAt,
      })}`,
    }))

    if (!rows.length) {
      rows.push({ id: "windows", label: I18n.T("openaiNoWindows"), detail: I18n.T("openaiTitle") })
    }

    if (data.plan) {
      rows.push({
        id: "plan",
        label: I18n.T("openaiPlan", { plan: openaiPlanName(data.plan) }),
        detail: "ChatGPT",
      })
    }

    if ((data.credits || 0) > 0) {
      rows.push({
        id: "credits",
        label: I18n.T("openaiCredits", {
          amount: (data.credits || 0).toLocaleString(undefined, { maximumFractionDigits: 1 }),
        }),
        detail: I18n.T("openaiCreditsDetail"),
      })
    }

    if (openaiStale()) {
      rows.unshift({
        id: "stale",
        label: openaiState === "expired" ? I18n.T("openaiExpired") : I18n.T("openaiFailed"),
        detail: I18n.T("openaiStale", { time: new Date(data.checkedAt).toLocaleTimeString() }),
      })
    }

    return rows.concat([open])
  }

  const openFolder = (directory) => {
    if (!directory) return
    try {
      if (System.OpenPath(directory)) return
    } catch (error) {}
    try {
      System.Reveal(directory)
    } catch (error) {}
  }

  contributions.push(
    ctx.AddComposerPill({
      id: "openai",
      order: 18,
      show: () => {
        if (!pills.Get().openai) return undefined

        const data = openaiSnapshot()
        if (!data && (openaiState === "missing" || openaiState === "loading")) return undefined

        return {
          label: openaiSummary(),
          title: I18n.T("openaiTitle"),
          tone: data ? openaiTone() : "warning",
          rows: openaiRows(),
        }
      },
    }),
  )

  contributions.push(
    ctx.AddComposerPill({
      id: "go",
      order: 20,
      show: () => {
        if (!go) return undefined
        return {
          label: goSummary(),
          title: I18n.T("title"),
          tone: goTone(),
          rows: goRows(),
        }
      },
    }),
  )

  contributions.push(
    ctx.AddComposerPill({
      id: "project",
      order: 21,
      show: (props) => {
        if (!pills.Get().folder) return undefined

        const directory = props ? props.directory : undefined
        if (!directory) return undefined
        const name = directory.split("/").filter(Boolean).pop() || directory

        return {
          label: name,
          icon: "folder",
          title: directory,
        }
      },
      run: (props) => {
        if (props) openFolder(props.directory)
      },
    }),
  )

  ctx.AddSettingsPage({
    id: "usage-hud",
    title: I18n.T("settingsTitle"),
    description: I18n.T("settingsDescription"),
    entries: [
      { id: "folder", title: I18n.T("settingsFolder"), keywords: "pill folder project finder" },
      { id: "openai", title: I18n.T("settingsOpenai"), keywords: "pill openai chatgpt codex limits" },
    ],
    render: (view) =>
      view.Memo("settings", `${pills.Version()}:${changed.Version()}:${I18n.Locale().id}`, () => {
        const value = pills.Get()

        const setFlag = (key, checked) => {
          const current = pills.Get()
          pills.Set({
            folder: key === "folder" ? !!checked : current.folder,
            openai: key === "openai" ? !!checked : current.openai,
            openaiData: current.openaiData,
            openaiCheckedAt: current.openaiCheckedAt,
          })
          notify()
          if (key === "openai") task.spawn(() => loadOpenAI().then(notify))
        }

        return ui.settingsList({ title: I18n.T("settingsSection") }, [
          ui.settingsRow(
            {
              id: "folder",
              title: I18n.T("settingsFolder"),
              description: I18n.T("settingsFolderHint"),
            },
            ui.switch({
              checked: value.folder,
              onChange: (event) => setFlag("folder", event.checked),
            }),
          ),
          ui.settingsRow(
            {
              id: "openai",
              title: I18n.T("settingsOpenai"),
              description: I18n.T("settingsOpenaiHint"),
            },
            ui.switch({
              checked: value.openai,
              onChange: (event) => setFlag("openai", event.checked),
            }),
          ),
        ])
      }),
  })

  pills.Changed.Connect(() => notify())
  I18n.Changed.Connect(() => changed.Fire())

  ctx.Disposing.Connect(() => {
    disposed = true
    if (timer) task.cancel(timer)
  })

  const tick = async () => {
    await Promise.all([loadGo(), loadOpenAI()])
    notify()
    if (!disposed) timer = task.delay(REFRESH_SECONDS, () => task.spawn(tick))
  }

  task.spawn(tick)
})
