# Skybreak — Project Description

**Hackathon:** Cloud9 x JetBrains Hackathon  
**Category:** Category 3 — Event Mini Game  
**Live demo:** https://ming3d-studio.itch.io/skybreak  
**Video:** https://youtu.be/etDjljgQzkc  
**License:** MIT

## One-liner

A 75-second mouse-only booth aim challenge with a 24,000 target score, procedural art and audio, and an offline top-8 leaderboard built for fan events.

## Concept

Skybreak is designed for a Cloud9-style booth: walk up, play one short loop, leave a high score, and let the next fan jump in. There is no account system and no network dependency. The player machine and an optional second-screen leaderboard share the same browser `localStorage`, so the setup works on show-floor Wi-Fi (or with no Wi-Fi at all).

## Gameplay loop

1. Attract / title screen with local top-8 board.
2. Countdown into a fixed **75-second** round.
3. Click cyan **sky cores** and fast **gold comets**; avoid red **storm mines**.
4. Build a combo multiplier up to **x5**.
5. Clear the booth target of **24,000** to win the round.
6. Enter initials if the score lands on the board; idle returns to title for the next player.

## Booth features

- Mouse-only primary input (keyboard shortcuts for start, mute, fullscreen, clear).
- Second-screen page: `game/leaderboard.html`.
- Offline top-8 leaderboard (`skybreak.leaderboard.v1`).
- Mute (**M**), fullscreen (**F**), clear board (**Shift+C** on title).
- Self-resetting idle flow so unattended booths recover to the attract screen.

## Technical approach

- Pure HTML5 Canvas + vanilla JavaScript — open `game/index.html`, no build step.
- Art (cores, comets, mines, particles, HUD) and Web Audio tones are generated at runtime.
- Bundled fonts: Orbitron and Chakra Petch (SIL Open Font License).
- Sources match the verified production itch.io build at `https://html-classic.itch.zone/html/22101685/`.

## JetBrains usage

Prepared in **IntelliJ IDEA Community Edition 2025.2.5**. Inspect Code was run with the **Project Default** profile; documentation was cleaned up in the IDE. Minimal `.idea/` metadata is committed so judges can open the project directly.

## Deliverables in this repo

| Path | Purpose |
| --- | --- |
| `game/` | Playable booth build (player + leaderboard + fonts) |
| `LICENSE` | MIT |
| `README.md` | Play, booth, and JetBrains instructions |
| `PROJECT_DESCRIPTION.md` | This submission summary |
| `.idea/` | JetBrains module metadata |
