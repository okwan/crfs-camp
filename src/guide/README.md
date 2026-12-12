# Organizer guide (in the CMS at /admin/guide)

- `en.md` and `zh.md` are the guide's text, copied from the shared organizer guide doc
  (English and 中文 tabs). When a CMS field or flow changes, update the doc and these files together.
- `images/` holds the screenshots as `.webp` (desktop shots 1600 px wide, phone shots 720 px).
  Reference them in the Markdown as `/api/guide-images/<name>.webp`; names starting with `phone-` or `zh-`
  are shown at phone width.
- Only organizers and leaders can open the page and its pictures (`GuideView.tsx`, `imagesEndpoint.ts`).
