# Claude Code skills for this repo

Skills here load in every Claude Code session on this repo (terminal, desktop, web). Added 2026-12-16.

| Skill | What it's for | Source (copied, not linked) |
|---|---|---|
| `impeccable` | Design: critique, audit, polish, typeset, layout, harden. Replaces Anthropic's `frontend-design`. Agents it uses are in `.claude/agents/impeccable-*.md`. | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) v4.13.16, Apache-2.0 |
| `payload` | Payload CMS collections, fields, hooks, access control | [payloadcms/payload](https://github.com/payloadcms/payload/tree/main/packages/payload/skills/payload), MIT. Written against Payload main (4.0 beta); this repo runs 3.95, so check `node_modules/payload` when an API looks unfamiliar. |
| `vercel-react-best-practices` | React / Next.js performance rules | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills), MIT |
| `web-design-guidelines` | Accessibility and UX review rules | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills), MIT |
| `canada-pipeda`, `children-data-minimization`, `managing-consent-for-children`, `children-privacy-notice`, `children-deletion-requests` | Privacy for kids' data and Canadian law. Community-written, not legal advice. BC's own law (BC PIPA) applies to most of CRFS's activity; PIPEDA is the closest guide here. | [mukul975/Privacy-Data-Protection-Skills](https://github.com/mukul975/Privacy-Data-Protection-Skills), Apache-2.0 |
| `bilingual-en-zh` | Keep every visible word in English and Simplified Chinese | Written for this repo |

Notes
- Impeccable's own hooks (a design checker that runs a downloaded binary after every edit) are **not** turned on. Its launcher at `impeccable/scripts/impeccable` downloads a checksum-verified engine from GitHub releases the first time it runs; the skill works without it.
- To update a copied skill, copy the new folder over the old one and review the diff.
