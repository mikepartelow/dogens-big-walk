# Dogen’s Big Walk — Game Design Document

**This gives the whole game away, so play it first.**

What the game is, where it happens and who lives there. The rules for building it are in [CLAUDE.md](CLAUDE.md).

## Player experience

The player should come to recognize what it’s like to walk this particular dog, and spend about half an hour laughing at absurd distractions and humorous failures while getting to know him. The models are Zork and the other Infocom games for the text, and Space Quest for the comedy.

Dogen’s Big Walk is a comic adventure in a handcrafted neighborhood that players learn by exploring. Its geography stays fixed across walks. The neighborhood is made up: its streets, houses and people are fictional. Dogen and the others who are out act on their own, so familiar places play differently on later walks.

The game is text, in a terminal or a browser, on one engine. It waits for the player: the world moves only when they walk or wait. A version with pictures, in the manner of Space Quest, has begun on the same engine: the whole neighborhood and home, where the player walks with the arrow keys, Dogen walks ahead and stops whenever he likes, and commands are still typed (Mike, 2026-12-26). It can tell some of the jokes in animation, and it waits for the player too.

## What Dogen looks like

Long black and charcoal hair with silver in it, a silver brow and beard, amber eyes, slim legs, a plume of a tail, and two big black ears, one of which tips over. There’s no brown on him. He’s half the size of a husky. What makes him look like himself is his self-importance (Mike, 2026-12-26).

## Dogen’s namesake

Dogen is named after Eihei Dōgen. Buddhist references belong in the world, starting with street names that also sound natural to someone walking through an ordinary neighborhood. Possible readings include the sacred fig in Figwood Drive and the lotus flower or Lotus Sutra in Lotus Lane.

Dialogue and mechanics informed by Sōtō Zen are possibilities for later design. One question to explore is who leads whom on a walk: a player can choose a route, yet Dogen can draw their attention to something they would otherwise pass. The particular scene, mechanic, and degree of explicit reference are open.

## Rough map

![Map of the entryway, porch, garage, walkway, driveway, and street](front-door-map.svg)

The front door opens from the entryway onto the front porch. Facing out from the porch, a walkway runs straight ahead for the length of the driveway and meets the street. There is no sidewalk.

The two-car driveway runs alongside the walkway on the right. A white Toyota Camry occupies one space. The other is empty. The driveway meets the street at one end and the garage at the house end. A separate door connects the entryway to the garage.

In the garage there’s a salamander for Dogen to pounce at, and a box with DOGEN written on it. Told to sit in the box, he does, and everyone feels better (Mike, 2026-12-25). There’s nothing else in there.

The Camry blocks the direct route from the walkway to the empty parking space. To reach that space from the porch, follow the walkway all the way to the street, then enter the driveway from its street end. The map leaves a gap in the street line there, and the description hints at the way in: a map that isn’t obvious, with a hint in the prose, is true to the genre (Mike, 2026-12-22). Facing the street from the walkway, the player can also turn left or right along the street.

### Figwood Drive and Lotus Lane

![Street map showing five paired houses and three additional houses on the opposite side toward the preserve](neighborhood-map.svg)

Dogen lives at **001 Figwood Drive**, the last house in the leftward direction on the odd-numbered side. Turn right at the foot of the walkway and the first thing you pass is 001’s driveway mouth. Here you can turn back into the empty parking space or keep walking along the street. The next house on this side is **003**. Two doors down from 001 lives the owner of a bright yellow Ferrari. The houses on this stretch are well-kept, upper-middle-class homes.

The houses give the player stable landmarks across playthroughs. Each move along a residential stretch advances to the next house or pair of facing houses. Dogen’s white Camry stays in its driveway. The yellow Ferrari always appears at 005. It’s on the street unless a car is parked across from it at 012; then it’s in Bill’s driveway, so the two never block the street (Mike, 2026-12-22). Other houses may have a car parked out front on one playthrough and a clear stretch of street on another. Parking is set for the walk. A car parked on the street, including the Ferrari, blocks its side: the player can walk up to it from either end, but has to cross the street to get past. A stretch never has cars on both sides, so one side is always open; cars in a row on the same side are fine (Mike, 2026-12-22). Nobody parks at the foot of 001’s walkway, across from it at 008, or outside 001 Lotus Lane, where a car would have no clear way around it.

Two more houses, 007 and 009, stand past the Ferrari owner’s house on Dogen’s side. Each of the five houses on this side, including 001, has a house directly opposite. From Dogen’s across-the-street neighbor, there are three more houses to the left before the street dead-ends at **Figwood Open Space Preserve**. That gives the mapped stretch five houses on Dogen’s side and eight across. The four-way stop at **Lotus Lane** is at the corner of 009.

The three houses west of 001 are 006, 004, and 002, in that order heading toward the preserve. From 001 east to 009, the facing houses on the north side are 008, 010, 012, 014, and 016.

### Figwood Drive households

| Address | Residents and details |
| --- | --- |
| 002 Figwood Drive | Patti is an elderly woman who often gardens in her front yard. |
| 003 Figwood Drive | A Little Free Library sometimes displays a handwritten recommendation. |
| 004 Figwood Drive | A parrot lives inside the house. |
| 005 Figwood Drive | Bill lives here and owns the yellow Ferrari. He has locked himself out of it. |
| 006 Figwood Drive | Nora’s motion-sensor sprinkler sometimes catches her bringing in groceries. |
| 007 Figwood Drive | Ellis’s woodworking bench is visible in the garage. A crooked birdhouse sometimes sits at the curb with a FREE sign. |
| 008 Figwood Drive | On daytime walks, a lizard sometimes suns itself on the low stone wall. |
| 009 Figwood Drive | Three very large dogs bark behind a fence in the long yard. Nobody ever sees them. Choose three different large breeds for each playthrough. A man in the house keeps yelling at one of them. See [The scary corner](#the-scary-corner). |
| 010 Figwood Drive | Theo sometimes practices four bars on trumpet. On some walks, listening reveals a fifth. |
| 012 Figwood Drive | Eight cats live inside the house. |
| 014 Figwood Drive | Walter bakes, and doesn’t like dogs. One branch sticks out of his neatly trimmed hedge at dog height. See [The egg](#the-egg). |
| 016 Figwood Drive | Michael and Michelle live here with Bowser, their corgi. There’s a chair on the porch. |

### Lotus Lane households

| Address | Street details |
| --- | --- |
| 001 Lotus Lane | Chickens live in a coop beside the front yard, or they did until they got out. |
| 002 Lotus Lane | Ruth sometimes reads on her porch swing facing the fenced yard. |
| 003 Lotus Lane | A creek gauge is visible on the fence. |
| 004 Lotus Lane | A rain chain drains into a ceramic bowl where sparrows sometimes splash. |
| 005 Lotus Lane | Sana, a ceramicist, sometimes puts mugs by the road, including one that says GOOD DOG on both sides. |
| 006 Lotus Lane | Two rabbits in a front-yard run go still on approach and resume chewing if the player waits. |
| 007 Lotus Lane | Howard’s porch bench faces downhill. He sometimes waves. |
| 008 Lotus Lane | Avery sometimes scrapes mud from their hiking boots on the brush by the gate. |

Occasional sightings are chosen at the start of each walk so they agree on a return visit.

Daytime and nighttime walks will have different neighborhood sightings. Patti gardening and the lizard sunning itself are daytime details. At night, a lit window might reveal a pet that's harder to see during the day. Each household detail can have a day or night preference.

### Boundary at the four-way stop

Approaching the stop from home, the player can turn left or right along the near side of Lotus Lane, or retrace the walk. Figwood Drive continues east past Lotus Lane. The player can cross Lotus Lane to its east side at the stop, from either side of Figwood, but if the player tries to continue east along Figwood from there, Dogen refuses and the pair stays at the corner. That eastward stretch stays closed on every playthrough, including after the player learns to read Dogen’s threshold.

### Left turn over the creek

A short distance after turning left, the player walks over a wooden bridge. The creek passes beneath the bridge and runs behind all eight houses on the opposite side of Dogen’s street, keeping the same general course behind the backyards. At the street’s left end, the public land extends up on the map to meet the creek. Beyond the bridge, the street climbs mostly straight ahead, bending only slightly left past three pairs of facing houses. The uppermost pair roughly aligns with the second pair in from the intersection on Figwood Drive. Lotus Lane ends in a cul-de-sac beyond the third pair: a wide, round turnaround with a basketball hoop at the far curb.

From the wooden bridge toward the cul-de-sac, the address pairs are 003 and 004, 005 and 006, then 007 and 008 Lotus Lane. Odd numbers are on the west side.

### The ridge trail and the loop home

The preserve includes the land on Dogen’s side of Figwood Drive between 001 and the trail entrance. Dense foliage and clearly visible poison ivy make that strip impassable. Follow Figwood Drive to its end to enter the preserve on the hiking trail. A concrete drainage ditch runs beneath the creek here. An old but sturdy plank spans the water and carries both walkers and dogs. Across the plank, the trail meanders uphill, turns right, and follows a winding ridge to the hillside cul-de-sac.

The hiking trail runs through Figwood Open Space Preserve, with preserve land on both sides, including all the land between the trail and the creek.

The loop can be walked in either direction. From the preserve entrance, the route passes the plank crossing, uphill trail, trail bend, fallen log, ridge clearing, ridge overlook and wooden steps before reaching the cul-de-sac. Lotus Lane leads downhill past the three house pairs and wooden road bridge to the four-way stop, where Figwood Drive leads home. Both routes turn at the stop, and Dogen won’t go farther east there.

### Sides of the road

Figwood Drive, Lotus Lane (including the wooden bridge) and the ridge trail each have two sides, and the walker is always on one of them. Walking along keeps your side; `cross the street` or `cross the trail` switches it, and so does a direction toward the other side. That step only crosses, even when an exit lies beyond: from 008, south goes back to 001, and south again goes down the walkway. At the ridge’s east end, by the wooden steps, the trail’s sides are uphill and downhill (the creek side). Past the bend the trail runs north to south, so the same sides are called west and east. Turning the bend keeps you on the same hand, so downhill becomes east. The plank crossing is a single plank with no sides, so you can’t switch sides of the trail there. Coming up the walkway puts you on Dogen’s side of Figwood. Exits that leave a road from one side, such as the walkway or the stop’s turn onto Lotus Lane, take a second step from the other side, unless the player names the place (`go home`), which crosses and goes there in one move and says so. Lotus Lane can be crossed anywhere, including at the stop, whose far side is its own room; the east side of the bridge and of the corner yard lead to it. Crossing for the player is automatic for now; once traffic is modeled, it should refuse when it would walk into an oncoming car. Sides exist so a hazard on one side can be avoided by crossing. Parked cars block one side. The first hazard: a squeaky board on the west side of the wooden bridge (the left, heading north) startles Dogen when you walk the bridge on that side.

### Single track on the ridge

Dogen is not good with other dogs. Most of the east-west ridge trail is single track, too narrow to cross: the fallen log, the ridge clearing and the ridge overlook. The trail stays wide enough to cross at each end, at the trail bend and at the wooden steps, and on the north-south stretch past the bend. When another dog comes along the single track, the player has to go all the way back to a place where they can cross.

At the preserve entrance the trail also carries on south, but Dogen refuses to go that way. It keeps the player from being trapped at the plank crossing: when a dog approaches from the north, the player goes south to the entrance and then east onto Figwood Drive, and the other dog can continue south.

### Who else is out

Three or four others are out on every walk: dogs with their walkers, people, and sometimes a wild turkey. Dogen freaks out about some and ignores others (Mike, 2026-12-22):

| Dogen freaks out | Dogen ignores |
| --- | --- |
| tall men in wide-brimmed hats | chihuahuas, small poodles, small terriers |
| huskies, German shepherds, corgis, large poodles, Aussies | other small, non-threatening breeds: pug, dachshund, Maltese, Shih Tzu |
| an old woman with a cane | a kid on a bike |
| a kid on a skateboard | a wild turkey |
| | now and then, a black lab, a Malinois or a Mexican hairless, which you’d expect him to freak out about |

The hat changes from game to game: a boonie hat, a cowboy hat, a straw hat, a safari hat or a ranger hat. The player can see who’s coming from a distance, but the game doesn’t say how Dogen will take it. Learning that is part of the game. Each walk has one to three that Dogen freaks out about, and three is rare (Mike, 2026-12-22). There’s always at least one he ignores.

They start somewhere different each time, in either direction, on one of two routes: the trail and Lotus Lane down to the corner yard, or the length of Figwood Drive. The kids on wheels stay on Figwood. The world moves only when the player does: each time the player walks or waits, everyone goes one stop. Crossing, looking and handling things are free.

Every walk has at least one encounter with someone Dogen freaks out about (Mike, 2026-12-22). If none has come up to the player after the first stretch of the walk, one is quietly sent their way from out of sight. After that they wander their own routes, so a walk can have more than one.

When one of them is in the same spot on the same side, it’s too close, and Dogen freaks out. The player’s next two turns go to calming him, while the other walks on. Crossing over and waiting is enough to let it pass. A treat, a stick, the ball or a squeak of the ball while it’s still coming sometimes averts the freakout (Mike, 2026-12-24). On single track, the player goes back to where they can cross.

Dogen should never be trapped, except by himself: when he has stopped to sniff, someone can walk up on him (see [Stopping](#stopping)). The others stay on the streets and trails, so home is safe, and so is the dead end at the chicken coop, because they turn around at the far end of the yard. The ones he freaks out about never cross onto the player’s side of a stretch. If a parked car is in their way there, they wait for the player to move on. Two of them never come into sight at once, so there’s never one ahead and one behind. Coming down from the plank, they carry on south past the preserve entrance, and come back later. These rules are a first version to playtest.

What a bad moment means for the walk as a whole, and what Dogen does beyond freaking out, are still open.

### “He’s friendly!”

Once on every walk, a Samoyed with no leash comes galloping at Dogen while its owner, far off, calls out “He’s friendly!” (Mike, 2026-12-25). Dogen isn’t good with other dogs, so how friendly this one is doesn’t matter. He hates the Samoyed and barks at it quite viciously. It stops in its tracks and decides it doesn’t need a new friend today after all (Mike, 2026-12-25). The player still has to calm Dogen down. The owner waves and never gets any closer, and calling back that yours isn’t friendly gets the same answer.

It’s the one dog the player can’t stay clear of: it crosses the street when they do, and beats them to the front door. That’s why it doesn’t change the player’s mood (neither is settled yet). A treat, a stick or the ball beforehand sometimes averts the freakout, as with anyone else. It comes early enough that it’s always over before the fog.

### Preserve animals

Every playthrough that takes the player through Figwood Open Space Preserve includes at least one animal encounter, by day or by night. The day walk chooses one of the five preserve stops and one animal per walk. The sighting is conveyed through a visual or audible detail in the scene. The two lists indicate when an animal is more likely to appear. Deer and coyotes can appear in either. Nighttime encounters and interactions with Dogen or the player are open.

| Walk | Animal candidates |
| --- | --- |
| Daytime | Coyotes, deer, squirrels, cottontail rabbits, scrub-jays, butterflies, and dragonflies. |
| Nighttime | Deer, owls, millipedes, scorpions, raccoons, bats, opossums, skunks, and moths. |

### Right turn toward the chicken coop

Turn right at the stop and follow the corner property at 009 Figwood Drive. The house and its long yard together span roughly three ordinary house widths, with the yard extending about two widths beyond the house. Number 002 Lotus Lane faces the midpoint of that whole frontage.

From the stop, the player moves south once to the midpoint, once to the far end of the yard, and once more to 001 Lotus Lane, the large house where the street ends. A chicken coop sits in its front/side yard. From the street outside, the player can see the chickens, hear them, and smell them.

Dogen is curious about the chickens. He isn’t trying to eat them: he has no idea what they are. (From Mike, 2026-12-14.) He does lunge at them when they’re loose. See [The chickens](#the-chickens).

## Things to carry

The player can carry objects they find along the walk. The first set includes a rubber squeaky ball in the empty parking space, a stick at the plank crossing, and a pine cone at the ridge overlook. Each has a description in the world and a separate description when carried. A sack of chicken feed in the Lotus Lane cul-de-sac can be carried to the coop at 001 Lotus Lane. The Little Free Library at 003 Figwood Drive has a copy of *Zen Mind, Beginner’s Mind*, which the player can take and read. (From Mike, 2026-12-24.)

## Starting and ending the walk

Dogen waits in the entryway with the player. The walk starts when he’s on his leash, and nobody leaves without him: any way out answers “You feel Dogen staring at your back. Don’t leave him!” (Mike, 2026-12-23).

What happens when the front door opens before he’s leashed depends on what’s outside (Mike, 2026-12-23):

| Outside | What Dogen does |
| --- | --- |
| A garbage truck, a motorcycle or a loud muscle car | He runs upstairs and refuses to walk. The game ends. |
| An animal | He barks and lunges toward the door. The player closes it, and spends several turns calming him. |
| Nothing, now and then | He just sits there. |

A vehicle comes up 40% of the time, an animal 45% and nothing 15%, and an animal takes three turns of calming (Mike approved these, 2026-12-23). Leashing him first avoids all of it. The game never says so.

The walk ends when the player comes inside, closes the front door and takes the leash off. Dogen runs inside, and the game is over. What happens later that day says how it went.

**The goal of a day walk is to tire Dogen out** (Mike, 2026-12-23). The game doesn’t say so: the player figures it out. If he isn’t tired, he gets bored while the player is in another room and destroys their favorite shoes, and the ending says why. If he is, he’s sound asleep and the shoes are fine. What tires him is doing all five [quests](#quests) (Mike, 2026-12-24). Once the last one is done he seems tired and pulls to go home, and that’s how the player knows.

**The player has a mood too** (Mike, 2026-12-24). Dogen’s freakouts and the angry neighbor make it worse, and so does a split bag with no sanitizer. Cute things he does lighten it: dancing with a stick, lunging at a lizard or a snake, and tossing the squeaky ball in the air when the player gives it to him. Give him a stick and he dances with that. He can be offered anything the player carries. The player can pet him at any time, and the first two times it helps lighten it a little (Mike, 2026-12-24). Calming him on purpose helps the player too, by one point each time: giving him a stick, the ball or a treat, or squeaking the ball, while he’s upset (Mike, 2026-12-24). A box of dog treats is in the entryway for that. Other people and dogs don’t change it. Once it’s bad enough it rubs off on Dogen, by one point at the most. At its limit the player takes Dogen home and the game is over at once, which can still be a good day if he was already tired out. The amounts are a first version to playtest. Waiting on Dogen never counts for or against the player.

The night walk’s goal is different, and comes later. Ending on a short reflection instead of a score is still undecided.

If the front door was left open, the animal waiting in the entryway gets the same reaction: Dogen barks and lunges, it runs out, and he needs calming. Mike approved this after playing it (2026-12-23).

## Stopping

You can’t make Dogen do anything. You can only be with him while he does it (Mike, 2026-12-22). On a walk he stops to:

- **Sniff** a rock, a bush, a fence or a post, especially if a dog just peed there. He marks a lot, and sometimes sniffs that too.
- **Lunge at a lizard.** One darts out now and then along the preserve side of Figwood and on the trail. The one sunning itself on the wall at 008 is gone once he gets to that side of the street.
- **Lunge at a snake.** Harmless ones cross the trail in the preserve now and then, with the same effect as a lizard (Mike, 2026-12-24).
- **Pounce at the salamander in the garage** (Mike, 2026-12-25). It’s there on every walk, the first time they go into the garage. It always gets away, into a crack in the wall, and stays there.
- **Dance with a stick** he grabs off the street. This one has to be in the game, so it happens once on every walk that spends long enough on the streets. When he drops the stick, the player can pick it up (Mike, 2026-12-23).

While he’s stopped he won’t walk on or cross. The player can say his name, pull the leash, squeak the squeaky ball or wave a stick. Waving a stick sometimes gets him ready to go (Mike, 2026-12-24), at most once each time he stops. Otherwise only waiting works, and it isn’t said how long. Waiting on Dogen never counts for or against the player, whatever winning and losing turn out to be.

It has a cost all the same: everyone else keeps walking. Someone Dogen freaks out about can walk up while he refuses to move (Mike, 2026-12-23), and then he freaks out and forgets what he was sniffing.

Mike played it and likes how often he stops (2026-12-23).

## Dogen's scores

A title bar runs along the very top of the screen, with the game’s title on the left and the scores on the right (Mike, 2026-12-23):

- **Dogen’s mood** is how calm he is, from 0, the calmest, to 10. It rises when he freaks out and comes down as the player calms him. The title bar shows a word for each step instead of the number (Mike, 2026-12-25): good boy, waggy, all ears, fine, “fine”, squirrelly, bristling, unglued, growly, bonkers, freaking out.
- **Your mood** is the player’s, on the same scale (Mike, 2026-12-24): delighted, chipper, breezy, fine, “fine”, sighing, fidgety, frazzled, muttering, last nerve, going home. See “Starting and ending the walk”.
- **Poop** is how many he’s made, then how many the player has picked up. See “Poop” below.
- **Threshold**, how close he is to freaking out, may join them later.

For now anything that upsets him takes his mood straight to 10, and each turn of calming brings it down evenly to 0. Being yelled at raises it by 3 without setting him off, and it settles by 1 on each quiet turn. That’s a first version to playtest.

## Poop

Dogen poops on every walk of any length, and more often than not twice, so it’s wise to have two bags (Mike, 2026-12-23). Poo bags and hand sanitizer are in the entryway. The player can take as many bags as they want, one at a time, and there’s a dispenser near the plank.

- **Left outside a house**, a poop gets a word from whoever lives there when the player tries to walk off. They can walk off anyway.
- **Left anywhere**, a neighbor scolds the player on the way indoors and says where it is. They can go in anyway, and then the neighborhood turns against them and they’re a pariah (Mike, 2026-12-24). Once all five quests are done, the neighbors forgive them instead, and make sure they know: the poop is on the porch in a neatly tied bag, and nobody says a word (Mike, 2026-12-25).
- **Full bags** can’t come inside: “Ew, gross.” They go in the garbage can in the driveway, in the empty parking space where the squeaky ball starts, or in the one by the plank (Mike, 2026-12-24).
- **A bag splits** now and then. With hand sanitizer along it doesn’t matter. Without it the player’s hand is a mess, and so is their mood.
- **One neighbor doesn’t like dogs**, and yells if Dogen poops or pees outside their house, which upsets him some. It’s 014 Figwood Drive for now. Dogen pees there on almost every walk (Mike, 2026-12-25), the first time they’re on that side of the street.

On night walks, getting him to poop will be the goal.

## Quests

The game never says there are quests. The player works them out (Mike, 2026-12-23).

### The scary corner

Dogen is too scared of the three big dogs at 009 to go south from the four-way stop, so lower Lotus Lane and the chicken coop are out of reach at first (Mike, 2026-12-23 and 2026-12-24).

- **The dogs** are always big breeds, different on each playthrough. They’re behind a fence and never seen. The player hears them, each with its breed’s own loud bark.
- **The name.** Every time the player is near, a man in the house yells out into the yard at one of the dogs. It has a big tough guy name, different on each playthrough: Buster, Killer, Rocky and so on.
- **The toy** is somewhere in the preserve, where it was dropped on a walk. It’s always a toy for a big dog, like a chewed-up rope, a shredded football or a toothmarked rubber log, and it has that name on it.
- **Giving it back**, over the fence, keeps the dogs busy. The corner is safe for the rest of the walk. Dogen’s squeaky ball is no use: it’s Dogen’s.

### The chickens

The chickens at 001 Lotus Lane have escaped, and a good neighbor would get them back in (Mike, 2026-12-22 and 2026-12-24). The way there goes past the scary corner.

- **They’re all over the front yard**, and Dogen lunges at them.
- **The feed** is a sack in the Lotus Lane cul-de-sac, marked “for the coop”. Tossed into the open coop, it brings them all running inside. Tossed anywhere else, it brings them within reach of Dogen, who lunges, and they scatter again (proposed).
- **Closing the coop** on them finishes it. Until then nothing the player does can use up the feed or lose the chickens.

Each quest unlocks the next, and all five can be done on one walk (Mike, 2026-12-24).

### The egg

- **Once the chickens are in**, there’s an egg lying outside the coop. Taking one from inside would be stealing.
- **The neighbor at 014** is baking and one egg short. The player hears him complain about it every time they’re near his house, from 005 to 009, until he has his egg (Mike, 2026-12-25). He’s the one who doesn’t like dogs.
- **It doesn’t break.** If Dogen freaks out on the way it’s a close call, but the player is careful.
- **Giving it to him** gets his name, Walter, and a car key he found in his hedge. He never yells about Dogen again. Nobody explains why he didn’t like dogs.

### Bill’s key

Bill is outside 005 from the start of the walk, losing to his own Ferrari with a slim jim. Given his key, he says thank you by revving the engine, and Dogen freaks out.

### The fog

The last quest (Mike, 2026-12-24). Everything the player has done before, learning the map and the rules, falls away, like body and mind, as the other Dōgen would say. All that’s left is trusting a fellow sentient being. The game never says so.

- **It comes in** once Dogen has calmed down from Bill’s engine. The map is empty except for the player, and the description is only what they can hear, smell and feel.
- **Choosing a direction gets nowhere.** The leash is tight, and Dogen is out ahead, looking back. Following him is the only way on.
- **He goes the long way**, around the whole loop, though home is two doors down. The day goes by in sounds: something big chewing behind a fence, a basketball net dripping, Patti’s voice.
- **He looks after the player.** Someone he doesn’t like goes by, and he takes them across the road and stands still until it has passed. He hasn’t become friendly. He does what the player has done for him all day.
- **At the squeaky board** he stops, puts one paw on it, and walks across anyway. The real Dogen does this at a metal grate bridge, which he doesn’t love.
- **By the plank** there’s a garbage can next to the poo bag dispenser, and a player with full bags is asked whether they’d like to lighten their load.
- **It lifts** all at once at the foot of the walkway. The map is back, both moods are 0, and Dogen is tired and pulls for the front door. The game says so right away, as the hint to go in (Mike, 2026-12-24).

### Porch treasures

Every quest has a karmic effect: something left on the front porch, to be found on the way home (Mike, 2026-12-24). Good deeds are never scored or shown in the title bar. Returning the toy brings a thank-you note “from” the dog who got it back, with some dog treats. Finding a reward for the first time lifts the player’s mood. Dogen lunges for the treats, but the player has to take them and give him one, and the first one lifts his mood the most (Mike, 2026-12-24). Getting the chickens home brings a plate of cookies, “for a good neighbor”. The egg brings a slice of lemon cake and a bowl of water for Dogen, Bill’s key two pairs of earplugs, one much too big, and the fog a mug from Sana that says GOOD DOGen.

## What’s next

**Dogen’s Big Walk: After Dark**, the night walk, with that name in the title bar. It has its own goal, a flashlight and a grue.

## Saved for later

Ideas Mike liked but set aside (2026-12-24):

- **Turbo the lost tortoise** was the fifth quest until the fog replaced him, because nothing about him came from Dogen’s life or the neighborhood. Dogen stares at a bush, only waiting brings Turbo out, and he walks home at his own pace to a kid with a strawberry. He was built and played before he was set aside.
- **They cross for you.** Dogen is worn out, everyone you’ve dodged is out on Figwood Drive at once, and one by one they cross to the other side to let him by.
- **The overlook.** Dogen sits down at the top of the ridge, and there’s nothing to do until you stop trying to do anything.
- **Your turn.** The player falls apart, and Dogen sits with them for as many turns as they’ve sat with him.
- **The clip breaks.** The leash comes off out on the trail. Chasing and calling take him farther away. Sitting down brings him back.

## Learning to read Dogen

Proposed for later discussion. Over repeated playthroughs, some mechanics or cues become visible as the player grows more attuned to Dogen’s dogonality. This gives repeat walks a roguelike-style sense of progression through familiarity.

- Dogen has a threshold level that affects how likely he is to react poorly to something. After a few playthroughs, the player could see that threshold or a cue that communicates it.
- After a few playthroughs, the player could notice how close a garbage truck is and use that information to read the situation.

Open for discussion are what earns familiarity, whether the clues are numerical or descriptive, and how both interfaces convey the same information. The examples leave room for different cues and unlock timing.

## Open design questions

- Should a walk end on a short reflection on what happened, a score, or just how the day went?
- How much freedom should the parser support? Walking and waiting each take one turn for now; should anything else?
- Which behaviors and events need reusable simulation rules, and which work best as authored encounters?
- Should a player be able to transfer a walk between devices?
