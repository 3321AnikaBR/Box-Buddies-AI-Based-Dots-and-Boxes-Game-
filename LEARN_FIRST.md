# Beginner learning guide

## Which code should I understand first?

1. Open engine.js and read create(), make(), undo(), play() and winner().
2. Study evaluate(): it returns a number describing the present board from one player's view.
3. Study choose(): it tests legal lines and calls recursive search().
4. Read app.js: perform() updates the game, render() draws the line, and scheduleAI() triggers the next AI move.

## Questions you should be able to answer

**What is a game state?** The chosen edges, owners of boxes, number of sides completed for each box, both scores and whose turn it is.

**Why does Dots and Boxes need a special Minimax rule?** Taking a box gives another turn. The next level may belong to the same player. The engine uses the real current turn instead of always alternating MAX and MIN.

**What is a heuristic?** A rule that estimates a board when the search cannot look all the way to the end.

**What is Alpha-Beta pruning?** A way to skip branches that cannot change the best decision. It reduces searched nodes while maintaining the Minimax decision at the same depth.

**What is search depth?** The number of candidate edges considered ahead, not a fixed number of alternating turns.

**How are performance measures calculated?** Wins divided by losses gives the win-loss ratio. Decision time and search nodes are summed and divided by the number of AI decisions. Match records contain the actual scores.

## Try changing the code

Change the CSS color variable --purple, then refresh. Try changing the heuristic weights in engine.js and run the test and benchmark scripts again. If you change the rules or weights, regenerate the result CSV and review your conclusions. Practice by playing games against all four heuristics and explain your own observations.
