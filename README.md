# Lemon/Lime 🍋

A sneaky card and board game. Have the most of the **important** fruit when the game ends!

Play it at **https://verdeyengames.com/lemonlime/**, or open `index.html` in a browser.

## How to play

- 2 to 4 players on one device. Any of them can be computers: Very Easy, Easy, Medium, Hard or Insane.
- Or play **online**: one person makes a room, and friends join with the 4-letter code. Computers can fill empty spots,
  and a computer takes over if somebody leaves. If the room maker leaves, the room closes.
- Online you're just your colour. Chat is ready-made messages you tap, so nobody can type anything.
- **Lemons** are important first. The screen is yellow for lemons and green for limes.
- On your turn, **draw a card or play a card**. Not both!
- Everybody starts in the center with 3 cards and a Lemon Lime Shortage card.

## The cards (80 in the deck)

| Card | How many | What it does |
|---|---|---|
| Move 1 to 5 | 30 | Move exactly that many squares. No turning back in the middle of a move. |
| 🍋 Lemon | 18 | Get 1 lemon, and lemons become important. |
| Lime | 18 | Get 1 lime, and limes become important. |
| 🥤 Lemonade | 4 | The next player goes to the next lemonade stand and loses all their lemons. |
| 🥤 Limeade | 4 | The next player goes to the next limeade stand and loses all their limes. |
| 🦝 Lemon Thief | 3 | Steal 2 lemons from each other player. |
| 🦝 Lime Thief | 3 | Steal 2 limes from each other player. |
| 🚫 Lemon Lime Shortage | 1 each (extra) | When everybody has played theirs, the game ends! |

You can play **all your lemon cards** or **all your lime cards** in one turn if you want!

## The board

A circle of 20 squares with a 9-square cross in the middle. Only the square you **stop** on does anything.

- **+4** (5 squares): get 4 cards.
- **➜2** (8 squares): move 2 more. Each one works once a turn.
- **Lemonade stand** (3): lose ALL your lemons!
- **Limeade stand** (3): lose ALL your limes!

## The end

When every Shortage card has been played, whoever has the most of the important fruit wins. If it's a tie, the
other fruit decides. You keep taking turns after you play your Shortage. When the deck is empty you have to play a card.

## The files

`rules.js` is the rules, `ai.js` is the computer players, `ui.js` is the screen, `online.js` is the online rooms, `lime.svg` is the lime picture. Run `npm test` to check the rules.
