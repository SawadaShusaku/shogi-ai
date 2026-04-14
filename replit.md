# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: Gemini (via Replit AI Integrations, `@workspace/integrations-gemini-ai`)

## Artifacts

### Shogi Game (`artifacts/shogi`)
- React + Vite web app for playing Shogi (Japanese chess) against AI
- Full Shogi game engine with all piece movement rules, captures, drops, promotion, check/checkmate detection
- AI opponent powered by Gemini 2.5 Flash via Replit AI Integrations (no API key needed)
- Features: 9x9 board, kanji pieces, captured piece drops, promotion dialog, game clock (10min), move history
- Vite dev proxy forwards `/api` requests to API server on port 8080
- Falls back to random legal moves if AI is unavailable or returns invalid move

### API Server (`artifacts/api-server`)
- Express 5 backend with Shogi AI endpoint (`POST /api/shogi/ai-move`)
- Uses `@workspace/integrations-gemini-ai` to call Gemini for move generation
- Sends board state as structured prompt, receives JSON move response

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
