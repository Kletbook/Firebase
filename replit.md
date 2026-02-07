# Connect Four Game - "Tzal wel zijn! 4 op een rij by Glenn!"

## Overview
A Connect Four (4 op een rij) game with Dutch language UI, featuring AI opponents, local 2-player mode, online multiplayer lobby, shop system, trophies, rankings, and prestige system.

## Recent Changes
- 2026-02-07: Initial build with Replit Auth, PostgreSQL database, full game UI

## Architecture
- **Frontend**: React + Tailwind CSS (client/src/App.tsx - single file app)
- **Backend**: Express.js (server/)
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: Replit Auth (X-Replit-User-* headers)

## Key Files
- `client/src/App.tsx` - Full game frontend (all components, game logic, AI)
- `server/routes.ts` - API routes for auth, stats, saves, shop, lobby, rankings
- `server/storage.ts` - Database storage layer
- `server/db.ts` - Database connection
- `shared/schema.ts` - Drizzle schema (users, gameSaves, lobbyGames)

## Game Features
- 8x9 board (non-standard Connect Four)
- AI with 3 difficulty levels (minimax with alpha-beta pruning)
- Local 2-player mode
- Online multiplayer lobby (polling-based)
- Shop with purchasable smileys
- Trophy/achievement system
- Rank system based on wins
- Prestige system (reset for point multiplier)
- Save/load game slots + quicksave

## Database Tables
- `users` - Player profiles, stats, inventory, equipped items
- `game_saves` - Saved game states per user per slot
- `lobby_games` - Active multiplayer games

## User Preferences
- Dutch language UI
- Dark theme (slate-900 background)
