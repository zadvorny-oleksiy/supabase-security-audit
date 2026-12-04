// Runs every exploit and prints a table. Usage: npm run audit:exploits [-- --json]
import { exploits } from './exploits/index.ts'
import type { Finding } from './lib.ts'

const results: Finding[] = []
for (const exploit of exploits) {
  try {
    results.push(await exploit())
  } catch (e) {
    results.push({
      id: '?',
      title: 'Exploit crashed',
      severity: 'Low',
      exploited: null,
      evidence: String(e),
    })
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results, null, 2))
} else {
  const status = (f: Finding) =>
    f.exploited === null ? 'SKIPPED' : f.exploited ? 'VULNERABLE' : 'SAFE'
  console.log('| # | Finding | Severity | Result | Evidence |')
  console.log('|---|---|---|---|---|')
  for (const f of results) {
    console.log(`| ${f.id} | ${f.title} | ${f.severity} | ${status(f)} | ${f.evidence} |`)
  }
  const open = results.filter((f) => f.exploited).length
  console.log(`\n${open} of ${results.length} attacks succeeded.`)
}
