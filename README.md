# SillyTavern Dungeon Crawler

A third-party SillyTavern extension that adds a lightweight dungeon crawler layer to the current chat.

## Features

- Per-chat dungeon state stored in `chat_metadata.dungeonCrawler`.
- Deterministic node-grid maps with fog of war.
- Themes, difficulties, traps, treasure, encounters, lore rooms, rest rooms, boss rooms, and exits.
- Visible dungeon event messages plus hidden prompt injection for the next generation.
- Optional auto-generation after unresolved event rooms.
- Slash commands:
  - `/dungeon-new theme=dungeon difficulty=normal size=6`
  - `/dungeon-reset`
  - `/dungeon-move north`
  - `/dungeon-status`
  - `/dungeon-panel`

## Versioning

This folder is intended to be its own git repository nested under SillyTavern's ignored `public/scripts/extensions/third-party/` directory.
