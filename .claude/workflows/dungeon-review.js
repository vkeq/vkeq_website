export const meta = {
  name: 'dungeon-review',
  description: 'Four pairs of eyes on a change to the pixel dungeon; every defect is then checked by somebody else',
  whenToUse: 'Before publishing a change that a visitor can see or hear. args: { dir, base, url }',
  phases: [
    { title: 'Look', detail: 'eyes, hands, ears, engine' },
    { title: 'Doubt', detail: 'another reviewer tries to prove each defect false' },
  ],
}
// dir: the checkout under review. base: the commit that is online. url: the built copy of dir, served.
const { dir, base, url } = args
const RANK = ['must', 'should', 'nit']
const list = (properties) => ({ type: 'array', items: { type: 'object', required: Object.keys(properties), properties } })
const text = { type: 'string' }
const FOUND = {
  type: 'object',
  required: ['defects', 'better', 'notChecked'],
  properties: { defects: list({ id: text, severity: { enum: RANK }, where: text, problem: text, proof: text, isNew: { type: 'boolean' }, fix: text }), better: text, notChecked: text },
}
const JUDGED = { type: 'object', required: ['verdicts'], properties: { verdicts: list({ id: text, real: { type: 'boolean' }, severity: { enum: RANK }, why: text }) } }
const task = `Under review: ${dir}, everything after commit ${base} (git -C ${dir} diff ${base}..HEAD). It is built and served at ${url}. `

const seen = await pipeline(
  ['eyes', 'hands', 'ears', 'engine'],
  (who) => agent(task + 'Do your part, and give each defect a short id.', { label: who, phase: 'Look', agentType: `dungeon-${who}`, schema: FOUND }),
  (found, who) =>
    found?.defects.length
      ? agent(
          `${task}Somebody else reports the defects below. Try to prove each one false, older than this change, or less serious than said: repeat the steps, take your own pictures, read the code. real = true only if you saw it too. ${JSON.stringify(found.defects)}`,
          { label: `doubts ${who}`, phase: 'Doubt', agentType: `dungeon-${who}`, schema: JUDGED },
        ).then((j) => ({ who, ...found, defects: found.defects.map((d) => ({ ...d, verdict: j?.verdicts.find((v) => v.id === d.id) ?? null })) }))
      : found && { who, ...found },
)
const done = seen.filter(Boolean)
const defects = done.flatMap((r) => r.defects.map((d) => ({ who: r.who, ...d })))
return {
  real: defects.filter((d) => d.verdict?.real).sort((a, b) => RANK.indexOf(a.verdict.severity) - RANK.indexOf(b.verdict.severity)),
  refuted: defects.filter((d) => d.verdict && !d.verdict.real),
  unjudged: defects.filter((d) => !d.verdict),
  notes: done.map(({ who, better, notChecked }) => ({ who, better, notChecked })),
  missing: 4 - done.length,
}
