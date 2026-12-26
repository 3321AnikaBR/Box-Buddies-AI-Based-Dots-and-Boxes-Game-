# Box Buddies — Dots & Boxes

A colorful, offline two-player strategy game for CSE 4383 (Artificial Intelligence and Expert Systems). This is a separate project from ConnectIQ: Space Quest. It uses the traditional dots-and-boxes rules with an original interface.

## Launch

1. Extract the ZIP file. Keep all files together.
2. Open `index.html` in Chrome, Edge or another modern browser. On Windows you can double-click `START_GAME.bat` instead.
3. Choose Human vs AI, Human vs Human or AI vs AI. Select a board size and start a new match.

No account, server, package installation or internet connection is required for the game. Node.js is only needed for the command-line test and benchmark scripts. For GitHub Pages, upload the extracted files and use the repository root as the publishing folder.

## Rules

- Choose an available horizontal or vertical edge between adjacent dots.
- Close a square by drawing its fourth edge. A shared edge can close two squares.
- Each box scores one point. Capturing one or two boxes gives the same player another turn.
- Otherwise the turn passes to the other player.
- When all edges are filled, the player with the greater number of boxes wins. Equal scores are a draw.

## Features

- 2-by-2, 3-by-3 or 4-by-4 box boards.
- Human vs AI, Human vs Human and AI vs AI modes.
- Minimax search with Alpha-Beta pruning. A capture keeps the same player in the search tree.
- Adjustable search depth (1 to 4 edges).
- Live decisions, candidate scores, search nodes, cutoffs and elapsed time.
- Move log, AI arena pause and single-step controls.
- Reproducible 400-game AI experiment, tables and CSV export.
- Human-vs-AI match records are stored only after actual completed games, in this browser.

## Heuristic functions

All heuristics maximize the AI's difference in captured boxes. The engine also computes the number of three-sided boxes, safe available edges (edges that capture no box and create no three-sided box), and two-sided boxes when no safe edge remains. These describe the opportunities and risk for the current player. They are simple estimates, not perfect game theory.

| ID | Name | Score weight | Capture weight | Safe weight | Chain-risk weight |
| --- | --- | ---: | ---: | ---: | ---: |
| H1 | Box Hunter | 10 | 4 | 0 | 0 |
| H2 | Careful Fox | 10 | 7 | 3 | 4 |
| H3 | Safe Builder | 10 | 3 | 7 | 1 |
| H4 | Smart Mix | 12 | 8 | 3 | 5 |
| B0 | Baseline | 10 | 0 | 0 | 0 |

For non-terminal states, heuristic score = score weight × (AI boxes − opponent boxes) + turn sign × (capture weight × three-sided boxes + safe weight × min(safe edges,6) − chain-risk weight × two-sided boxes when no safe edge remains). The turn sign is +1 when it is the AI's turn and −1 when it is the opponent's turn. The baseline only uses current score difference. Terminal positions return a large positive or negative score for a win or loss (zero for draw).

## Experiment method

Each of H1–H4 plays 100 matches against B0 using a 3-by-3 board (24 edges, 9 boxes) at search depth 2. Each of 50 deterministic seeds is used twice with the heuristic seat alternated; the first two edges are seeded openings. All candidates are searched with the same depth and rules. A seeded move-order tie-break makes the benchmark reproducible. This is a head-to-head comparison against a shared baseline, not a full round-robin tournament. The highest win-loss ratio identifies the best strategy in this setup only. Runtime can vary by device.

Open **Experiment lab** to load the included real reference data or rerun the 400 matches in your browser. Export the match records and summary. Win-loss ratio = wins / losses (no losses is shown separately). Draws are counted separately. Timing and search nodes are measured per heuristic decision.

Human results are initially empty; play actual games individually against the four heuristics and export your own CSV. Do not claim simulated games as human games.

## File map

- `index.html` — dashboard structure and controls.
- `style.css` — layout, original CSS mascot, responsive game board and themes.
- `engine.js` — board, legal moves, scoring, heuristics, Minimax, Alpha-Beta, simulation.
- `app.js` — game state, controls, trace, history, benchmark dashboard, CSV export.
- `generate-results.js` — reproducible experiment script.
- `test-engine.js` — rule and search tests.
- `test-controller.js` — offline controller test with a mock DOM.
- `sample-results.js` — actual precomputed benchmark data for offline display.
- `results/ai-benchmark.csv` — individual AI matches.
- `results/ai-summary.csv` — benchmark summary.

## Optional command-line checks

Open a terminal in the project folder with Node.js installed:

```text
node test-engine.js
node test-controller.js
node generate-results.js
```

The benchmark regenerates the reference CSV files and JavaScript dataset. Test results do not replace a personal Human vs AI experiment.
