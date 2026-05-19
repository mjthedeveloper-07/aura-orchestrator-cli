# Changelog

## [0.2.0] — 2025-06-19

### 🚀 New Features

- **Expanded Skill Registry** — Catalog grew from 10 → **46 skills** across 8 categories:
  AI/ML, Data/Infrastructure, Orchestrator Core, Security, DevOps, Communication,
  Project Management, and Creative/Design
- **Universal curl-to-sh Installer** — `install.sh` rewritten as a one-command installer
  that detects platform, checks prerequisites, and installs via npm
- **Published to npm** — Package is now live as `aura-orchestrator-cli`

### 🔧 Improvements

- **Updated help banner** — Shows both curl and npm install commands
- **README overhaul** — Full skill registry table (40+ skills documented),
  curl as primary install method, improved quick-start section
- **Smarter engine** — Intent map expanded to 28 intents with better agent/skill
  matching
- **Updated .gitignore** — Runtime config files (`.aura-config.json`, `.agency-data/`)
  excluded from version control

### 📦 Package

- Repository URL updated to `github.com/mjthedeveloper-07/aura-orchestrator-cli`
- Package renamed from `aura-cli` → `aura-orchestrator-cli`
- MIT License — open-source ready

## [0.1.0] — Initial Release

- Agent management (add, list with role & table view)
- Skill registry (10 skills, add & list commands)
- Task engine with NLP parsing (priority + 16 tag categories)
- Task suggestion engine (generates from registered agents/skills)
- Intent analysis engine (21 intents with dispatch)
- Private mode gating for premium features
- Beautiful CLI with Commander.js + Chalk
- TypeScript full-stack with zero runtime type errors
