# Contributing to AURA

Thanks for your interest in contributing to AURA! 🚀

## Getting Started

1. **Fork the repository** and clone your fork
2. **Install dependencies**: `npm install`
3. **Build**: `npm run build`
4. **Run in dev mode**: `npx tsx src/orchestrator-cli/index.ts <command>`

## Development Workflow

```bash
# Dev mode (no build needed)
npx tsx src/orchestrator-cli/index.ts status

# Type check
npm run lint

# Build
npm run build

# Test globally
npm link
aura status
```

## Project Structure

```
src/orchestrator-cli/
  config.ts    — Persistent config manager (.aura-config.json)
  agent.ts     — Agent management (add/list)
  skill.ts     — Skill management (add/list)
  todo.ts      — Task management with NLP prompt parsing + suggestions
  engine.ts    — Orchestration engine (intent analysis + dispatch)
  private.ts   — Private/premium features (gated)
  index.ts     — CLI entry point (Commander)
```

## Code Style

- **TypeScript** with strict mode
- **ES modules** (`import`/`export`)
- **Commander.js** for CLI argument parsing
- Follow existing patterns for consistency

## Adding a New Agent Role

1. Add to `INTENT_MAP` in `engine.ts` with relevant keywords
2. Add suggestion templates in `todo.ts` `suggestionTemplates`
3. Add the role to help text in `index.ts`

## Adding a New Skill

1. Add to `SKILL_CATALOG` in `skill.ts`
2. Add suggestion templates in `todo.ts` `skillSuggestions`

## Pull Request Process

1. Ensure typecheck passes: `npm run lint`
2. Update README.md if adding features
3. Open a PR with a clear description of changes

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
