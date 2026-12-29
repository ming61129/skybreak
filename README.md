# Skybreak

Original fan booth aim challenge for the **Cloud9 x JetBrains Hackathon** — Category 3: Event Mini Game.

75 seconds. One mouse. Beat the booth target of **24,000**. Click cyan sky cores and gold comets, avoid red storm mines, chain hits for a multiplier up to x5, and chase a local top-8 leaderboard that works without Wi-Fi.

## Live demo

- Play: [https://ming3d-studio.itch.io/skybreak](https://ming3d-studio.itch.io/skybreak)
- Video: [https://youtu.be/etDjljgQzkc](https://youtu.be/etDjljgQzkc)

## Play locally

Open `game/index.html` in a modern desktop browser. Nothing to install and no server required.

| Control | Action |
| --- | --- |
| Mouse | Aim and shoot |
| Enter / Space | Start from title or results |
| Esc | Return to title |
| **M** | Mute / unmute |
| **F** | Toggle fullscreen |
| **Shift+C** | Clear the local leaderboard (title screen) |

## Booth setup

1. Open `game/index.html` on the player machine (fullscreen recommended).
2. Open `game/leaderboard.html` on a second screen in the same browser profile. It refreshes automatically and shows today's local top scores.
3. Each round is a fixed **75-second** mouse-only loop with a shared booth target of **24,000**.
4. Scores are stored offline in `localStorage` (top **8**). No network is required at the booth.
5. Press **Shift+C** on the title screen to clear the board between sessions if needed.

## How to play

- Click **sky cores** before they fade (+100, scaled by combo).
- Click **gold comets** for bigger points (+250); they move faster.
- Do **not** click **storm mines** (−150 and combo reset).
- Chain hits to raise the multiplier up to **x5**.
- Reach **24,000** before time runs out to clear the booth target.

## JetBrains Tools

This submission was prepared and reviewed in **IntelliJ IDEA Community Edition 2025.2.5**.

- Ran **Inspect Code** with the **Project Default** inspection profile on the game sources and documentation.
- Used the IDE for documentation cleanup and keeping the project tree tidy for judges.
- Minimal JetBrains project metadata is included under `.idea/` (`cloud9-minigame.iml`, `modules.xml`, `.gitignore`) so the repo opens cleanly in IntelliJ IDEA.

## Repository layout

```
game/
  index.html          # Player canvas shell
  leaderboard.html    # Second-screen local board
  style.css           # Fonts + stage layout
  game.js             # Full game (art/audio generated in code)
  fonts/              # Orbitron + Chakra Petch (SIL OFL)
LICENSE               # MIT
README.md
PROJECT_DESCRIPTION.md
.idea/                # JetBrains project metadata
```

## License

MIT — see [LICENSE](LICENSE). Bundled fonts are under the SIL Open Font License (see `game/fonts/OFL.txt`). All game art and sound are generated in code; no generative AI was used for the shipped build.
