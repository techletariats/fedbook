# Fedbook

An accountability index of police and other government employees. Each profile links to the news,
video and records it's based on. Reviews are planned.

## Develop

```bash
nvm use        # Node from .nvmrc
pnpm install
pnpm dev       # http://localhost:3000
```

Before calling a change done: `pnpm lint && pnpm typecheck && pnpm test && pnpm format:check && pnpm build`.

## Data

Profiles and departments live in Firestore (project `fedbook-93c5f`), the only source. New people
are added as drafts that the public can't see:

```bash
pnpm draft:add drafts/jane-doe.json   # check it and save it as a draft
```

An admin reviews and publishes them at `/admin`. Fields and sourcing rules:
[Documentation/Profile Data - Fields and Sourcing Rules.md](<Documentation/Profile Data - Fields and Sourcing Rules.md>).
How it fits together: the Firestore section of [AGENTS.md](AGENTS.md).

Built with Next.js, Tailwind CSS and shadcn/ui. The look matches
[Communalists](https://github.com/jadeallencook/communalists).
