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

Built with Next.js, Tailwind CSS and shadcn/ui. The look matches
[Communalists](https://github.com/jadeallencook/communalists).
