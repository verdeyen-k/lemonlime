# Lemon/Lime: design

Things marked **(Claude's call)** were filled in by Claude, not decided by the designer. They can all be changed.

## What it is

A card and board game. Have the most of whichever fruit is **important** when the game ends.
Lemons are important first. The fun is being sneaky: swapping what's important, stealing, squeezing
the next player's fruit, and choosing when the game ends.

## Goals and non-goals

- 2-4 players on one device, with computer players: Very Easy, Easy, Medium, Hard, Insane. (Claude's call)
- Works on phones and computers.
- Online play for 2-4 with room codes (added after the first version). Players are colours, and chat is ready-made messages only.
  The designer wants typed chat with a bad word blocker; that needs a parent's OK first.
- It would be a failure if: a game could go on forever, or players could see each other's cards.

## The board: 29 squares

A circle of 20 squares with a cross in the middle. The cross has 9 squares: the center plus 2 on each arm. (Claude's call: 9)

Circle squares are numbered 0-19 clockwise, with 0 at the top. The cross joins the circle at 0, 5, 10 and 15.
Arm squares are N1, N2, E1, E2, S1, S2, W1, W2. "1" touches the circle, "2" touches the center (C).

| Square | Count | What it does | Where (Claude's call) |
|---|---|---|---|
| Draw 4 | 5 | Get 4 cards | 3, 8, 13, 18, S2 |
| Move 2 | 8 | Move 2 more squares | 1, 7, 11, 17, N1, E1, S1, W1 |
| Lemonade stand | 3 | Lose all your lemons | 2, 9, 16 |
| Limeade stand | 3 | Lose all your limes | 6, 12, 19 |
| Plain | 10 | Nothing | 0, 4, 5, 10, 14, 15, N2, E2, W2, C |

The numbers of stands and plain squares are Claude's call. Everyone starts on C. (Claude's call)

## A turn

**Draw 1 card or play 1 card.** Never both. There is no hand limit.
Playing lemon cards or lime cards: you can play 1, or all of that kind you have, in one turn.

### Moving (Claude's call)

- Move exactly the number on the card. Pick the way to go, and turn where the cross and circle meet or at the center.
- No going backward in the middle of a move.
- Only the square you stop on does anything. Passing by is safe.
- Players can share a square.
- Move 2 is a fresh move, so you can go any direction. The square you stop on works too.
  Each Move 2 square works only once per turn.

## The deck: 80 cards

The split is Claude's call. The deck is never refilled.

| Card | Count | What it does |
|---|---|---|
| Movement | 30 | Move 1, 2, 3, 4 or 5 (6 of each) |
| Lemon | 18 | Get 1 lemon. Lemons become important |
| Lime | 18 | Get 1 lime. Limes become important |
| Lemonade | 4 | Next player goes straight to the next lemonade stand and loses all their lemons |
| Limeade | 4 | Next player goes straight to the next limeade stand and loses all their limes |
| Lemon Thief | 3 | Steal 2 lemons from each other player (or 1 if that's all they have) |
| Lime Thief | 3 | Steal 2 limes from each other player (or 1 if that's all they have) |

Everyone also starts with 1 **Lemon Lime Shortage** card (not part of the 80) and 3 cards from the deck. (Claude's call: 3)

Details (Claude's call):
- Special cards don't change which fruit is important.
- "Next stand" is the next one clockwise. From the cross, it's the closest one, and ties go to the first one
  clockwise from the top. A player already on that kind of stand goes to the following one.
- Being sent to a stand doesn't use up the next player's turn.
- If Draw 4 finds fewer than 4 cards left, you get what's left.

## How it ends

- The game ends the moment **every player has played their Shortage card**.
- Most of the important fruit wins. A tie is decided by the other fruit. Still tied: they share the win. (Claude's call)
- After playing your Shortage card you keep taking turns. (Claude's call: asked, not answered)
- When the deck is empty you must play a card. If you have no cards either, you are skipped.
  This makes sure every game ends.

## The screen (Claude's call)

- The board in the middle, your cards along the bottom, everyone's lemons and limes at the side.
- The whole background turns yellow for lemons and green for limes.
- Tap a movement card and the squares you can reach light up. Tap one to go.
- Shows how many cards are left and who has played their Shortage card.
- With 2 or more people on one device, a "pass to the next player" screen hides the cards.
- Fredoka font and chunky colours, like the other games.

## Approaches for building it

1. **Plain HTML and JavaScript with a flat drawn board (picked by Claude).** Matches the other games, works well on
   phones, and makes cards easy to read.
2. **3D table with three.js.** Looks fancy, but cards are harder to read on a phone and it takes more work.
3. **Online from the start.** More to build and needs the database rules deployed. Better once the rules feel fun.

Files: `index.html`, `rules.js` (rules only, with tests), `ai.js` (computer players), `ui.js`, `README.md`.
Computer players must not look at other players' hands or the order of the deck.

## Left to the builder

Exact colours, animations, sounds, and how each computer level thinks.
