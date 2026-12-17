import { Plugin } from "@opencode/plugin"
import { OpenAI } from "./src/rpc"

/**
 * Server part: keeps the plugin discoverable, gives the GUI and TUI parts their id, and
 * answers the usage RPCs.
 *
 * OpenAI plan limits live behind chatgpt.com, so the window passes the access token of the
 * active legacy Codex login and the server calls `/backend-api/wham/usage`. The newer
 * "Sign in with ChatGPT" token sharing is not accepted by that endpoint.
 */
const OPENAI_USAGE_URL = "https://chatgpt.com/backend-api/wham/usage"

type OpenAiWindow = {
  used_percent?: number | null
  limit_window_seconds?: number | null
  reset_after_seconds?: number | null
  reset_at?: number | null
}

type OpenAiPayload = {
  plan_type?: string | null
  rate_limit?: {
    allowed?: boolean | null
    limit_reached?: boolean | null
    primary_window?: OpenAiWindow | null
    secondary_window?: OpenAiWindow | null
  } | null
  credits?: {
    has_credits?: boolean | null
    unlimited?: boolean | null
    balance?: number | string | null
  } | null
}

const amount = (value: unknown) => {
  const number = typeof value === "number" ? value : Number(value)
  return Number.isFinite(number) ? number : 0
}

const text = (value: unknown) => (typeof value === "string" ? value : "")

export default Plugin.define({
  id: "usage-hud",
  async setup(ctx) {
    await ctx.rpc.register(OpenAI, {
      usage: async (input, context) => {
        const access = text(input.access).trim()
        if (!access) return { status: "missing", checkedAt: Date.now() }

        try {
          const response = await fetch(OPENAI_USAGE_URL, {
            headers: {
              accept: "application/json",
              authorization: `Bearer ${access}`,
              originator: "opencode",
              "user-agent": "opencode-usage-hud",
              ...(text(input.accountId) ? { "chatgpt-account-id": text(input.accountId) } : {}),
            },
            signal: context.signal,
          })

          if (response.status === 401 || response.status === 403) {
            return { status: "expired", checkedAt: Date.now() }
          }

          if (!response.ok) {
            return { status: "error", message: `HTTP ${response.status}`, checkedAt: Date.now() }
          }

          const data = (await response.json()) as OpenAiPayload
          const limited = Boolean(data.rate_limit?.limit_reached)
          const windows = [data.rate_limit?.primary_window, data.rate_limit?.secondary_window]
            .filter((window): window is OpenAiWindow => Boolean(window))
            .map((window) => {
              const resetAfter = amount(window.reset_after_seconds) * 1000
              const resetAt = amount(window.reset_at) * 1000
              return {
                used: Math.min(100, Math.max(0, amount(window.used_percent))),
                seconds: Math.max(0, amount(window.limit_window_seconds)),
                resetsAt: resetAt || Date.now() + resetAfter,
                limited,
              }
            })

          const balance = Number(data.credits?.balance)

          return {
            status: "ok",
            plan: text(data.plan_type),
            windows,
            ...(Number.isFinite(balance) ? { credits: balance } : {}),
            checkedAt: Date.now(),
          }
        } catch (error) {
          return { status: "error", message: String(error), checkedAt: Date.now() }
        }
      },
    })
  },
})
