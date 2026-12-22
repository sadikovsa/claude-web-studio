# claude-web-studio

The working setup of a small web and content studio built on Claude Code: agents, skills, checklists, lessons learned, and QA scripts.

The project language is Russian: prompts, docs and script output. Scripts do the mechanical checks without a model, so agents spend tokens only on judgement.

## What is inside

| Path | Contents |
|---|---|
| `.claude/agents` | 16 agents. Web: project manager, designer, copywriter, front-end, media, SEO, QA. Content: showrunner, writer, producer, packager, publisher, promoter, analyst, QA, game scout |
| `.claude/skills` | 7 skills: `studio` and `content` (pipelines), `studio-variants`, `premium-motion`, `shorts-comedy`, `shorts-platforms`, `shorts-production` |
| `studio-library/lessons.md` | 50 rules, each taken from a problem in a real project |
| `studio-library/checklists` | Design quality, motion and performance, WCAG 2.2, site variants |
| `studio-library/references` | Where to look for design references |
| `studio-library/content` | Research notes, templates and checkers for short videos |
| `qa-tools` | Website checks: quick check, axe, accessibility tree, Lighthouse, screenshots |

## Setup

Requires Node 22.19+ and Google Chrome (set `CHROME_PATH` if it is not in the default location). Video checks also need ffmpeg.

```bash
npm install
npm test
```

Open the folder in Claude Code and run `/studio <task>` for a website or `/content <task>` for short videos.

Check a website without a model:

```bash
node qa-tools/quick-check.js --dir <site>
```

It exits with 1 if anything fails. `node qa-tools/serve.js <site> 8790` serves a folder for the other scripts.

## How it works

`/studio` goes through brief, design, copy, build, SEO, QA and delivery. Agents pass documents to each other in `<project>/.studio/`. A person approves the design, paid image or video generation, and every publication.

## Not included

- Client projects, sales materials and media
- Design system descriptions: they belong to Refero Styles, see `studio-library/design-systems/CATALOG.md`
- Third-party skills the prompts mention, such as `impeccable` and `ui-ux-pro-max`
- Some project-specific scripts mentioned in the lessons

## Limits

Browser checks use Chrome only. Safari, Firefox, real phones and real screen readers are not covered.

## License

MIT
