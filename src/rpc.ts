import { Rpc } from "@opencode/plugin/rpc"

/**
 * Server side of the OpenAI pill. The ChatGPT usage endpoint is on chatgpt.com, so the
 * browser cannot call it directly; the window passes the access token of the active
 * Codex login and the server asks the backend.
 */
export const OpenAI = Rpc.define({
  id: "usage-hud-openai",
  methods: {
    usage: {
      input: {
        type: "object",
        properties: {
          access: { type: "string" },
          accountId: { type: "string" },
        },
        required: ["access"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          status: { type: "string" },
          message: { type: "string" },
          plan: { type: "string" },
          windows: {
            type: "array",
            items: {
              type: "object",
              properties: {
                used: { type: "number" },
                seconds: { type: "number" },
                resetsAt: { type: "number" },
                limited: { type: "boolean" },
              },
              required: ["used", "seconds", "resetsAt", "limited"],
              additionalProperties: false,
            },
          },
          credits: { type: "number" },
          checkedAt: { type: "number" },
        },
        required: ["status", "checkedAt"],
        additionalProperties: false,
      },
    },
  },
  events: {},
})
