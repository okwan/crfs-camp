---
name: bilingual-en-zh
description: Use whenever you add or change any words people see in crfs-camp (site pages, emails, CMS labels, seed data, the organizer guide), so every English text also gets Simplified Chinese and both read naturally on a phone.
---

# English + Simplified Chinese in crfs-camp

Families use the site in English (`en`) or Simplified Chinese (`zh`, `zh-Hans`). Every word a person can see must exist in both. Many parents read only the Chinese, so a missing or machine-stiff Chinese string is a real bug.

## Where the words live

| What | Where | What keeps it honest |
|---|---|---|
| Site pages | `src/i18n/*.ts` (one file per area: `dictionaries.ts`, `signup.ts`, `star.ts`, `photos.ts`, `schedule.ts`, `attendance.ts`, `promo.ts`, `legal.ts`, `titles.ts`) | `zh` is typed from `en`, so `pnpm typecheck` fails on a missing key |
| CMS (admin) labels | English in the collection/global config, Chinese in `src/admin/zh.ts`; CMS home text in `src/admin/text.ts` | `localizeAdmin.ts` + the int test fail when a label has no Chinese |
| Content organizers type | Payload fields with `localized: true` (camp name, summary, schedule activity, place) | Organizers fill both under "Writing in / 编辑语言"; seed (`src/scripts/seed.ts`) fills both |
| Emails | sent in the family's language; strings sit next to the sender (e.g. `src/schedule/notify.ts`) | check both branches when you change one |
| Organizer guide | `src/guide/en.md` + `src/guide/zh.md` (also a Claude Doc, see `src/guide/README.md`) | change both files in the same PR |

Locale list and labels: `src/i18n/config.ts`. Routes are `/[locale]/...`.

## Rules

1. Add the English and the Chinese in the same change. Never leave a `zh` value as English or as a TODO.
2. Write Chinese for a parent in Greater Vancouver: Simplified characters, plain and warm, full-width punctuation （，。：？！“”）, no space between Chinese characters, one half-width space around Latin words and numbers when it reads better (`Google 登录`). Keep placeholders like `{email}`, `{n}`, `{date}` exactly as in English.
3. Use the same words the app already uses: 营期 (camp session), 报名 (sign up), 入场券 (ticket), 电子转账 (e-transfer), 内容管理系统 (CMS), 家长 (parent), 领袖 (leader). Search `src/i18n` for an existing term before inventing one.
4. Plurals and dates: English often needs singular/plural (`dayToGo` / `daysToGo`); Chinese needs one form, but keep both keys. Format dates with the locale helpers in `src/signup/dates.ts`, never by hand.
5. Length: Chinese is shorter but each character is wider and needs a CJK font. Fonts fall back to PingFang SC / Microsoft YaHei / Noto Sans SC (`--font`, `--font-display` in `styles.css`). Don't use letter-spacing, all-caps or italics on text that may be Chinese.
6. Check both languages on a phone (390px wide) for any screen you touched: `/en/...` and `/zh/...`. Look for wrapped buttons, cut-off labels and orphaned single characters.

## Before you finish

- `pnpm typecheck` (catches missing site keys)
- `pnpm test:unit` and the admin int test if you touched CMS labels
- Screenshot the touched page in `/en` and `/zh` at phone width
