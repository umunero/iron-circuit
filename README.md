# Iron Circuit

**Play online: https://umunero.github.io/iron-circuit/**

Or open **dist/Iron Circuit.html** in a desktop browser with WebGL 2 enabled. Everything needed to play is inside the HTML file. You can move it anywhere and play offline.

## Play

By default, two players share one keyboard and a third-person camera. For solo play, choose **Vs CPU** and set Easy, Normal or Hard. You can pick the CPU's fighter too.

Choose your fighter with the on-screen chevrons or use **A / D** for Player 1 and **← / →** for Player 2. Both players can choose the same model. The second fighter then wears silver armor. Press **Enter** to start.

| Fighter | Style | Speed | Power | Armor |
| --- | --- | --- | --- | --- |
| Vector | All-rounder | 4 | 4 | 4 |
| Havoc | Power hitter | 3 | 5 | 4 |
| Volt | Outboxer | 5 | 3 | 3 |
| Onyx | Heavy guard | 3 | 4 | 5 |

Speed affects footwork, strike timing and dash recovery. Power affects damage. Armor reduces the damage to the outer layer and slows wear on each part.

**V** cycles through three views. Ringside shows both fighters together. Chase follows your robot over the shoulder. Visor gives a first-person view. Chase and Visor split the screen for two players. Every view automatically tracks the opponent.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Advance and retreat | W and S | ↑ and ↓ |
| Circle left and right | A and D | ← and → |
| Hold guard | Space | Shift |
| Dodge | Guard + tap A or D | Guard + tap ← or → |
| Dash | Double-tap W, A, S or D | Double-tap an arrow |
| Jab | F | J |
| Cross | G | K |
| Uppercut | H | L |
| Low kick | T | U |
| Push kick | Y | O |
| Aim a cross at an arm | Hold A or D + G | Hold ← or → + K |
| Aim a low kick at a leg | Hold A or D + T | Hold ← or → + U |
| Finisher when prompted | R | I |

While you hold a direction, the Cross and Low kick buttons show which arm or leg you are aiming at (for example **L arm** or **R leg**). Left and right always mean the opponent's own left and right side.

You can also hold the on-screen controls. Press **P** to pause and choose **Fighter Select** to change robots. Press **M** to toggle sound. Use the upper-right expand icon for fullscreen.

## Furry fighters

Press **C** on the select screen, or use the **Robots / Furry** switch, to swap the machines for animals. The choice is remembered, and adding `#furry` to the address opens the game with them selected.

The animals keep the robots' ratings, strike timing, reach and damage, so neither cast has an edge. The way they move is their own: stance, footwork, the path of every strike, how they take a hit, how they celebrate and how they go down.

| Fighter | Animal | Fighting style | Finisher | Sequence |
| --- | --- | --- | --- | --- |
| Vector | Wolf | Low and nose first, lunging into every strike | Full Moon | A jab and a cross, a howl, then an uppercut that leaves the mat. |
| Havoc | Tiger | Wide stance, rolling shoulders and raking paws | Claw Storm | Three swipes, a roar, then a pounce with both paws. |
| Volt | Fennec fox | Always bouncing, with spins and flying kicks | Sand Devil | A jab and a low kick, then a double spin into a flying kick. |
| Onyx | Bear | Reared up, swaying and stamping | Avalanche | A push kick, a bellow at full height, then both paws come down. |

They sound different too. Motors and clanging metal give way to growls, yelps, howls, soft paws and padded thuds, and a clean block knocks like wood instead of chiming. Armor still breaks off, but a finisher ends in a knockdown: furry fighters stay in one piece and shed fur instead of oil.

## Armor and finishers

Each fighter starts a round with two full bars. **Armor** is the segmented top bar in your fighter's color. **Core** is the green bar underneath. The first 100 points of armor absorb strikes. The punch that empties this bar blows the plates off the machine and leaves the core at 100. Further hits damage the core directly. The core bar turns red at 25 or below.

When one core reaches zero, the winner has **4 seconds** to press **R** (P1) or **I** (P2), or tap the finisher card. Both players see the winner's signature move and the falling debris in a shared camera. Your chosen view returns for the next round. The round still counts as a knockout if the countdown expires. A CPU winner triggers its own finisher. Neither a double knockout nor a points decision opens a finisher.

| Fighter | Finisher | Sequence |
| --- | --- | --- |
| Vector | Core Driver | A quick jab opens the way for a charged cross to the exposed reactor. |
| Havoc | Skybreaker | A body shot sets up an uppercut that launches the rival into the air. |
| Volt | Arc Flash | Three fast strikes lead into a charged uppercut. |
| Onyx | Aftershock | An uppercut lifts the opponent before a heavy cross drives them back. |

These are the robots' finishers. The animals have [their own](#furry-fighters).

## Oil leaks and wreckage

The damaged chassis starts leaking when the chest has fewer than 28 integrity points, any arm or leg drops to 22 or lower, or the outer armor bursts. A limb at 0 leaks faster. Oil sprays on impact and drips onto the mat. The slicks mark where damage happened. They have no effect on footwork or health.

The finishing strike throws off the reactor lens and helmet crown, then separates the machine into 17 assemblies. Each keeps the paint damage from the fight. Mass, spin, impacts against the ring, and the direction of the final punch determine where the parts land. Look for the exposed hose fittings and listen for metal hitting the mat. A regular knockout leaves the robot in one piece.

The ring is cleaned at the start of each round. Pause and choose **Fighter Select** to return to the full lineup.

## Reading the fight

Hold **Space** for P1 or **Shift** for P2. Look below the bars for your current guard state and the result of the last punch.

- **Guarding** means your guard is active. It takes effect as soon as your robot is free to defend. **Recovering** means you are still finishing a punch or dash. Keep holding to guard as soon as that move ends.
- **Blocked** appears with a teal shield and a metallic chime on contact. The two numbers show damage absorbed and the actual loss of armor or core. Blocking costs stamina and wears down your arm armor.
- **Guard break** means the last block drained your stamina. You are vulnerable until the red bar runs out. An **arm failure** (for example **Left arm failure**) means future blocks absorb less damage, even after stamina returns.
- **Dodged** means the punch missed during your evasive move. **Hit** shows how much armor or core an unblocked punch removed.
- **Hit combo** counts consecutive hits and their total damage. A miss, a blocked punch, taking a direct hit or waiting too long ends the chain. The counter turns orange on the fourth hit.

## Fight strategy

Win two rounds to take the match. At the end of a 60-second round, the robot with the stronger remaining core wins. If cores are equal, remaining armor decides the round. A draw awards no point. The thin yellow bar is stamina. Stop punching to recover stamina. A depleted guard can break.

A jab has the longest reach. Step in for a cross or get closer for an uppercut. Hold a key for repeated punches. After landing a hit, press a different punch near the end of the recovery to chain attacks. Double-tap forward to close the distance or step back or sideways to evade a punch. A dash costs 13 stamina. Every strike also wears the limb that throws it, even on a miss: jabs use the left arm, crosses and uppercuts the right arm, low kicks the left leg and push kicks the right leg.

Kicks are slower than punches and you barely move while one is in the air. A **low kick** chops at a leg. A **push kick** drives into the chest and shoves the opponent well back, which wins you space.

## Part damage

The six meters below the bars (**Head, Chest, L Arm, R Arm, L Leg, R Leg**) track each part from 100 down to 0.

- Jabs and uppercuts wear down helmet armor. They do more damage as that armor fails.
- Crosses and push kicks wear down the chest, making later body shots more damaging and slowing stamina recovery.
- An aimed cross hits one arm. Guarding diverts damage to the arms. Damaged arms punch slower and with less force, and let more damage through the guard.
- A low kick hits one leg. Damaged legs slow your footwork and kicks. The robot limps, and stepping toward the damaged side is slowest.
- A part keeps working normally down to 75. Below that it weakens steadily.
- When an arm or leg reaches 0, its armor plate breaks off and falls to the mat, exposing the machinery beneath. The HUD shows, for example, **Left arm failure** (weak punches and blocks) or **Right leg failure** (slower steps and kicks). The limb still moves, at reduced power.
- Land a low kick while the opponent is kicking, or one that breaks a leg, and they are knocked **Off balance**. For a moment they cannot move, guard or attack.

The CPU's choice of strike depends on the distance and on which of its own limbs still work. On Normal and Hard it also tends to aim at your most damaged arm or leg. On Hard it saves stamina for the strike it wants instead of falling back on cheap jabs, avoids starting a slow strike while you are mid-attack (except a low kick against your raised leg), and keeps working the same arm or leg until it fails.

Each new round restores the outer armor, core and stamina to 100 and repairs 25 points per part. A rematch fully repairs both robots.

## Edit and rebuild

Use a recent Node.js version with npm. In this folder, run the following commands.

```sh
npm ci
npm test
npm run build
```

Open the resulting **dist/Iron Circuit.html**. The root index.html file is a build template. Every push to `main` rebuilds the game and publishes it to GitHub Pages (see `.github/workflows/pages.yml`). The combat tests include a simulation of 28,000 updates with simultaneous movement and strikes.

| File | Purpose |
| --- | --- |
| roster.js | Fighter ratings and colors |
| combat.js | Attack timing, damage, movement, AI and stamina |
| game.js | Match flow, HUD and controls |
| finisher.js | Finisher eligibility, timelines and contact poses |
| shell.js | Removable 3D plating, exposed internals and power loss |
| reactor.js | Charged fist, lightning and shockwaves |
| feedback.js | Guard state, impact results, combo and armor notices |
| fighter.js | Robot parts, first-person gloves and joint poses |
| beast.js | Furry fighters: anatomy, markings, clothing, armor, faces and tails |
| prowl.js | How each animal moves: stance, footwork, strikes, reactions, wins and knockdowns |
| prowl.test.js | Checks on the animals' poses, finishers and sounds |
| joints.js | Joint solving shared by both casts |
| fur.js | Fur shading, blended body shapes and fitted armor plates |
| hardware.js | Castings, face masks, hydraulics, fasteners and cables |
| oil.js | Liquid trails, impact sprays and merging reflective pools |
| wreck.js | Detached robot geometry, broken lines, shadows and contact sounds |
| dynamics.js | Rigid body simulation, separated joints and arena collisions |
| dynamics.test.js | Collision, pause, floor and corner checks |
| metal.js | Mesh construction, surface shading and progressive wear |
| display.js | Split-screen cameras and scene effects |
| impact.js | Impact flashes, block shields and electric arcs |
| debris.js | Flying armor fragments and collisions with the ring floor |
| ring.js | Ring, floor, lighting and crowd backdrop |
| sound.js | Synthesized sound effects |
| voice.js | Animal voices, paws and padded blows |
| style.css | HUD and controls for desktop and touch |
| build.mjs | Standalone HTML bundler |

The game uses Three.js, cannon-es and the Anton, Barlow, and Barlow Condensed fonts. The compiled HTML includes their license notices. The original arena backdrop is embedded as arena.webp. Its generation prompt is included in Arena-art.txt.
