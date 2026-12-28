# Eight-ball at this table

Baize follows a single-rack digital adaptation of [World Pool-Billiards Association Rules of Play, effective September 15, 2025, sections 1–4](https://wpapool.com/wp-content/uploads/2025/09/2025.09.15-WPA-Rules.pdf#page=18). The same rules module handles both local players and the computer. Practice has no opponent or match penalties.

## Opening the rack

Player 1 breaks first. Play again alternates the breaker. The apex sits on the foot spot, the 8 sits in the middle, and a solid and stripe occupy the two back corners. Other positions vary with the rack seed.

Place the white behind the head string. No call is required on the break. Pocket an object ball or drive at least four different object balls to cushions. The table remains open even if several balls fall. Whoever pockets an object ball legally stays up. A legal dry break passes play.

| Break result | Who acts next |
| --- | --- |
| Fewer than four object balls reach rails and none drops | The incoming player can play the layout or choose either player to break a new rack. |
| Scratch on an otherwise legal break | The incoming player gets ball in hand behind the head string. |
| Scratch on a short break | The incoming player may take restricted ball in hand or choose either breaker for a fresh rack. |
| The 8 falls cleanly | The breaker chooses to re-spot the 8 and continue or re-rack and break again. |
| The 8 and white both fall | The opponent chooses to re-spot the 8 with restricted ball in hand or break a fresh rack. |

During restricted ball in hand, the cue ball must cross the head string before hitting an object ball that is also behind the string. A ball centered on the line is playable directly. On a re-spot, the game searches the long string from the foot spot toward the foot rail first, then the other direction.

## Calling a shot

The active call appears above the table, with a gold ring on its pocket. After the break, each shot needs one legal ball and pocket or an explicit safety.

* **Use the suggestion** by checking it and shooting. It follows your aim until you lock it. It is a geometrical guess and can be wrong for banks, cuts and combinations.
* **Lock a call** by opening the call, choosing a numbered ball, choosing a pocket and confirming. You can also tap a pocket on the table to lock it for the currently suggested ball. Adjusting aim then leaves your call alone. Use suggestion restores automatic selection.
* **Call safety** to give up the next turn deliberately. You must still make a legal hit. Pocketed object balls stay down.

Pocket names use the breaker's perspective looking from the head of the table toward the rack. Head left and head right are the two nearest corners. The other corners are foot left and foot right. The names stay fixed as you orbit. The two side pockets are halfway along the long rails.

## Taking turns

On the open table, hit any solid or stripe first. A legal called pot assigns the called ball's group, even when the other group was contacted first. Solids are 1–7 and stripes are 9–15. Extra balls stay down.

After assignment, contact your own group first. On every non-break shot either pocket a ball or send a ball to a rail after first contact. The white can satisfy the rail requirement. A ball frozen to its starting rail must leave before a return counts. When first contacts cannot be distinguished in time, the legal ball gets the benefit of the doubt.

Make the call legally to continue. A legal miss, a pot in a different pocket or a safety passes the turn. Missing all object balls, contacting the wrong ball first, scratching or failing to meet the rail requirement gives the opponent ball in hand anywhere on clear playable cloth. A foul cannot establish a group.

Select the last-shot message or **Pause → Shot history** for the player, call, recorded first contact, pocketed balls and ruling. The highlighted player and remaining group count show the current turn.

## Winning and losing

Clear your group **before** the shot on the 8. Contact it first and make it legally in your called pocket. Calling the 8 when an entire group has already disappeared on an open table temporarily claims that empty group.

Pocketing the 8 early, on the shot that clears your last ball, on a safety, in the wrong pocket or with a foul loses the rack. Scratching while the 8 stays up gives the opponent ball in hand. The special break decisions above take precedence on the break.

## Digital adaptations

* The game chooses the initial breaker and alternates on rematches. There is no lag, race score, shot clock or adjudicator. If both players agree to a stalemate, **Pause → Restart rack** gives the original breaker a fresh rack.
* All non-break calls are explicit in the interface. Choosing a displayed shot and pressing Shoot accepts that call. No referee inference is needed.
* The game prevents illegal placement and shooting out of turn or in motion. It models one cue impulse. It cannot judge feet, equipment, intentional conduct, double hits or a push stroke. There is no off-table or airborne play.
* The optional request to move an object ball to the foot spot if every legal target lies behind the head string is omitted. In this rare restricted-hand case, play across the string and back. Only the 8 can be re-spotted after a break here.
* A ball drops when its center crosses the modeled slate edge. Once committed it cannot return to play. A ball hanging short of that edge stays live.

The implementation is in [rules.js](src/rules.js). [Rules tests](tests/rules.test.js) document the outcomes of individual cases.
