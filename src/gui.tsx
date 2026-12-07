import { createSignal, onCleanup } from "solid-js"
import { Schema } from "effect"
import { ComposerPill, Plugin, SettingsPage, Store, Style, usePlugin } from "@opencode/plugin/gui"

type Meter = { percent: number; limited: boolean; resetsAt: number }
type GoLimits = { rolling: Meter; weekly: Meter; monthly: Meter }

const REFRESH_MS = 60_000

const definition = Plugin.define({
  stores: {
    pills: Store.global(Schema.Struct({ folder: Schema.Boolean }), { folder: true }),
  },
  i18n: {
    en: {
      title: "OpenCode Go usage",
      rollingShort: "5h",
      weeklyShort: "7d",
      monthlyShort: "30d",
      rolling: "5-hour",
      weekly: "Weekly",
      monthly: "Monthly",
      reset: "in {{when}}",
      limit: "Limit reached",
      viewAll: "View all usage",
      unitDay: "d",
      unitHour: "h",
      unitMinute: "m",
      settingsTitle: "Usage pills",
      settingsDescription: "The OpenCode Go limits and the project folder shortcut above the composer.",
      settingsSection: "Pills above the composer",
      settingsFolder: "Project folder pill",
      settingsFolderHint: "Shows the project folder next to the limits. Clicking it opens the folder itself.",
    },
    ru: {
      title: "Лимиты OpenCode Go",
      rollingShort: "5ч",
      weeklyShort: "7д",
      monthlyShort: "30д",
      rolling: "5 часов",
      weekly: "Неделя",
      monthly: "Месяц",
      reset: "через {{when}}",
      limit: "Лимит исчерпан",
      viewAll: "Все лимиты",
      unitDay: " д",
      unitHour: " ч",
      unitMinute: " мин",
      settingsTitle: "Плашки над вводом",
      settingsDescription: "Лимиты OpenCode Go и быстрая кнопка папки проекта рядом с полем ввода.",
      settingsSection: "Плашки",
      settingsFolder: "Плашка папки проекта",
      settingsFolderHint: "Показывать папку проекта рядом с лимитами. Клик открывает саму папку в Finder.",
    },
  },
})

function Settings() {
  const ctx = usePlugin<typeof definition>()
  const ui = ctx.ui
  const pills = ctx.stores.pills

  return (
    <ui.SettingsLayout title={ctx.t("settingsTitle")} description={ctx.t("settingsDescription")}>
      <ui.SettingsSection title={ctx.t("settingsSection")}>
        <ui.SettingsRow id="folder" title={ctx.t("settingsFolder")} description={ctx.t("settingsFolderHint")}>
          <ui.Switch
            label={ctx.t("settingsFolder")}
            hideLabel
            checked={pills.value.folder}
            onChange={(value: boolean) => {
              pills.update((draft) => {
                draft.folder = value
              })
            }}
          />
        </ui.SettingsRow>
      </ui.SettingsSection>
    </ui.SettingsLayout>
  )
}

const setup: Plugin.Setup<typeof definition> = (ctx) => {
  ctx.add(
    Style,
    `[data-slot="session-plugin-pill"][aria-label="Лимиты OpenCode Go"],
[data-slot="session-plugin-pill"][aria-label="OpenCode Go usage"] { font-size: 11px; }`,
  )

  const [go, setGo] = createSignal<GoLimits | null>(null)

  const load = async () => {
    try {
      const directory = ctx.sessions.current()?.directory
      const result = await ctx.client.experimental.usage.limits(directory ? { location: { directory } } : undefined)
      setGo(result.data?.go ?? null)
    } catch {
      setGo(null)
    }
  }

  void load()
  const timer = window.setInterval(() => void load(), REFRESH_MS)
  onCleanup(() => window.clearInterval(timer))

  const duration = (resetsAt: number) => {
    const minutes = Math.max(0, Math.floor((resetsAt - Date.now()) / 60_000))
    const days = Math.floor(minutes / 1440)
    const hours = Math.floor((minutes % 1440) / 60)
    const rest = minutes % 60

    if (days > 0) return `${days}${ctx.t("unitDay")} ${hours}${ctx.t("unitHour")}`
    if (hours > 0) return `${hours}${ctx.t("unitHour")} ${rest}${ctx.t("unitMinute")}`
    return `${rest}${ctx.t("unitMinute")}`
  }

  const when = (meter: Meter) => ctx.t("reset", { when: duration(meter.resetsAt) })

  const rows = () => {
    const limits = go()
    if (!limits) return []
    return [
      { id: "rolling", label: `${limits.rolling.percent}%`, detail: `${ctx.t("rolling")} · ${when(limits.rolling)}` },
      { id: "weekly", label: `${limits.weekly.percent}%`, detail: `${ctx.t("weekly")} · ${when(limits.weekly)}` },
      { id: "monthly", label: `${limits.monthly.percent}%`, detail: `${ctx.t("monthly")} · ${when(limits.monthly)}` },
    ]
  }

  const summary = () => {
    const limits = go()
    if (!limits) return ""
    return [limits.rolling.percent, limits.weekly.percent, limits.monthly.percent].map((p) => `${p}%`).join(" · ")
  }

  ctx.add(ComposerPill, {
    id: "go",
    order: 20,
    show: () => {
      const limits = go()
      if (!limits) return undefined

      const meters = [limits.rolling, limits.weekly, limits.monthly]
      const limited = meters.some((meter) => meter.limited)
      const worst = Math.max(...meters.map((meter) => meter.percent))

      return {
        label: summary(),
        title: ctx.t("title"),
        tone: limited || worst >= 90 ? "danger" : worst >= 70 ? "warning" : undefined,
        rows: [...rows(), { id: "all", label: ctx.t("viewAll"), run: () => void ctx.commands.run("usage.view") }],
      }
    },
  })

  ctx.add(ComposerPill, {
    id: "project",
    order: 21,
    show: (input) => {
      if (!ctx.stores.pills.value.folder) return undefined

      const directory = input.session.directory
      if (!directory) return undefined
      const name = directory.split("/").filter(Boolean).pop() ?? directory

      return {
        label: name,
        icon: "folder",
        title: directory,
        run: () => void ctx.desktop?.launch(directory),
      }
    },
  })

  ctx.add(SettingsPage, {
    id: "usage-hud",
    icon: "sliders",
    get title() {
      return ctx.t("settingsTitle")
    },
    get entries() {
      return [{ id: "folder", title: ctx.t("settingsFolder"), keywords: "pill folder project finder" }]
    },
    render: () => <Settings />,
  })
}

export default Plugin.define({ ...definition, setup })
