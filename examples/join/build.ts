// Puts the pictures in the pages of this folder: node examples/join/build.ts
// A page says in the label of its picture where it goes: "QR code for poll.example.ca, code KMPT".
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { joinCode } from '../../src/join.ts'

/** The page, with each picture as joinCode makes it now. */
export const withPictures = (html: string) =>
  html.replace(/<svg\b[^>]*aria-label="(QR code for ([^",]+), code (\w+))"[\s\S]*?<\/svg>/g, (_, label: string, host: string, code: string) => joinCode(`https://${host}/${code}`, label))

if (import.meta.main)
  for (const path of globSync('*.html', { cwd: import.meta.dirname })) {
    const file = `${import.meta.dirname}/${path}`
    writeFileSync(file, withPictures(readFileSync(file, 'utf8')))
  }
