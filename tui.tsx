import { createSignal, onCleanup } from "solid-js"
import { Plugin } from "@opencode/plugin/tui"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoLimits = { rolling: Meter; weekly: Meter; monthly: Meter }

const REFRESH_MS = 60_000

export default Plugin.define({
  id: "usage-hud",
  setup(context) {
    const [go, setGo] = createSignal<GoLimits | null>(null)
    const location = context.location ?? context.data.location.default()

    const load = async () => {
      const client = context.client as any
      try {
        const experimental = client?.experimental?.usage
        const response = experimental?.limits
          ? await experimental.limits({ location })
          : await client?.usage?.limits({ location })
        setGo(response?.data?.go ?? null)
      } catch {
        setGo(null)
      }
    }

    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    onCleanup(() => clearInterval(timer))

    const worst = () => {
      const limits = go()
      if (!limits) return 0
      return Math.max(limits.rolling.percent, limits.weekly.percent, limits.monthly.percent)
    }

    const color = () => {
      const limits = go()
      if (!limits) return context.theme.text.muted
      if (limits.rolling.limited || limits.weekly.limited || limits.monthly.limited || worst() >= 90)
        return context.theme.hue.red[200]
      if (worst() >= 70) return context.theme.hue.yellow[200]
      return context.theme.text.base
    }

    const label = () => {
      const limits = go()
      if (!limits) return ""
      return `5h ${limits.rolling.percent}% · 7d ${limits.weekly.percent}% · 30d ${limits.monthly.percent}%`
    }

    const unregister = context.ui.slot({
      append: "prompt.footer.status",
      render: () => (label() ? <text fg={color()}>{label()}</text> : null),
    })

    return unregister
  },
})
