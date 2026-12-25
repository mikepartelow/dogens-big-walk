# Dogen’s Big Walk

A comic text adventure about walking one particular dog. Dogen is real. The neighborhood is made up.

**[Play it now](https://mikepartelow.github.io/dogens-big-walk/)** in a browser, with nothing to install.

![The game in a browser: a description of the street on the left, a small map on the right, and a line to type on](screenshot.png)

## How to play

Type what you want to do in plain words, like `look`, `go north` or `pet dogen`, and press Enter. `help` lists what you can do where you are. The rest is for you and Dogen to find out. The page saves your walk, so you can close it and pick up where you left off. It needs Safari 17.2, Firefox 138 or Chrome 123, or later.

## The map

`@` is you. The two lines of a street are its two sides, and you're on one of them. Dotted lines are ways you haven't taken yet.

| Mark | Meaning |
| --- | --- |
| `██` | a house |
| `═` `║` | a street's two sides |
| `─` `│` | the trail (two lines, or one where it's single track and too narrow to cross) or a footpath (one line) |
| `♣♣` `♠♠` | foliage, poison ivy |
| `≈≈` `┼┼` | the creek, a fence |
| `●●` | a parked car, blocking its side of the street |
| `◉◉` | Bill's Ferrari, when it's on the street |
| `d` `p` `t` | a dog and its walker, a person, a wild turkey, on their side of the street |
| `o` | the rubber squeaky ball, until you take it |
| `U` | your garbage can |
| `⊘` | where Dogen sits down and won't go on |

## Play from the code

You need [Node.js](https://nodejs.org) 24 or later, and nothing else. If you got the game as a zip file, unzip it first. Open a terminal in the game's folder and type:

```sh
node walk.ts
```

To make the browser version yourself, as one page that needs no server:

```sh
node build.ts
open dist/dogens-big-walk.html   # on a Mac; anywhere else, double-click the file
```

`npm run zip` packs the committed code into `dist/dogens-big-walk.zip`, to send to someone.

## Working on the game

**The rest gives the game away.** So do `content/`, the maps and all the documents. Play first.

```sh
npm install      # once, installs TypeScript and the YAML reader
npm run check    # type check every .ts file
npm test         # map and rule tests in test/
npm run play     # regenerate content, then node walk.ts
npm run build    # regenerate content, then node build.ts
```

The words and the map are YAML in [content/](content/), and each file starts with notes on how to edit it. The game reads the JSON made from them in `content/generated/`, so commit both. GitHub runs the checks on every pull request, and publishes the page whenever `main` changes.

- [CLAUDE.md](CLAUDE.md): how the code is put together, and every design decision so far. It's written for Claude, the AI that this game was built with.
- [GAME_DESIGN.md](GAME_DESIGN.md): the neighborhood, who lives there, how the walk works, and what may come next.

## License

The code is under the MIT License. The story and text are not: Mike Partelow keeps all rights to them, so you can play the game but not republish it. [LICENSE](LICENSE) says which is which.
