# Ring Toss

Land rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim, and click to throw a ring. The crosshair shows where it
  will land.
- Your hand sways from side to side, up to 40 px either way, so the crosshair
  drifts: time your throw.
- One ring is in the air at a time. You have 10 rings, and the round ends when the
  last one lands.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 14 px of the centre of a bottle neck. Bottles
further back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A bottle can take more than one ring, and each ringer scores. Your final score is
saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `ringerAt`,
  `swayOffset`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
