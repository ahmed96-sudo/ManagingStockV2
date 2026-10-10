import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// RTL-readiness: layout must use logical utilities (start/end) so a future Arabic build mirrors correctly.
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const files = walk('src').filter((f) => /\.(tsx|css)$/.test(f))
const physical = /(?<![\w-])(?:-?(?:ml|mr|pl|pr)-(?:\d|\[|px)|(?:left|right)-(?:\d|\[|px|full|1\/2)|text-(?:left|right)|rounded-[lr]-|border-[lr](?:-|\s|")|\b(?:float|clear)-(?:left|right))/

describe('RTL readiness', () => {
  it('uses no physical-direction Tailwind utilities', () => {
    const hits = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f, i: i + 1, l })).filter(({ l }) => physical.test(l)).map(({ f, i, l }) => `${f}:${i} ${l.trim().slice(0, 100)}`))
    expect(hits).toEqual([])
  })
  it('keeps every UI string in the locale dictionary (no hard-coded currency symbols)', () => {
    const hits = files.filter((f) => f.endsWith('.tsx') && !f.includes('.test.')).filter((f) => /['">]\$\d|USD/.test(readFileSync(f, 'utf8')))
    expect(hits).toEqual([])
  })
})
