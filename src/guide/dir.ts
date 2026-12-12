import path from 'path'

// The organizer guide lives in src/guide/{en,zh}.md (a copy of the shared guide doc) with its
// screenshots in src/guide/images. next.config.ts traces this folder into the standalone build.
export const guideDir = () => path.join(process.cwd(), 'src', 'guide')
