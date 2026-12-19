// ===== Levels =====
// Each level is a map made of characters:
//   R  robot start          *  star (finish here!)
//   .  grass                #  rock  (blocks you, but you can jump over it)
//   T  tree (blocks you, too tall to jump over)
//   ~  water (jump over it, never walk into it!)
//   c  coin (collect all coins before you finish)
//   Keys and doors come in colour pairs. A key opens only the door of
//   its colour, and it's used up when the door opens:
//   k / D  red key / door      b / B  blue key / door
//   y / Y  yellow key / door   p / P  purple key / door
// All rows of a map must be the same length.

const LEVELS = [
  {
    title: "First steps",
    text: "Bring the robot to the star.",
    commands: ["moveRight(n)", "moveLeft(n)", "moveUp(n)", "moveDown(n)"],
    map: [
      "R...........",
      "............",
      "............",
      "............",
      ".......*....",
      "............",
    ],
  },
  {
    title: "Around the trees",
    text: "Trees are in the way. Find a way around them!",
    commands: ["moveRight(n)", "moveLeft(n)", "moveUp(n)", "moveDown(n)"],
    map: [
      "R....T......",
      ".....T......",
      ".....T...*..",
      ".....T......",
      ".....T......",
      "............",
    ],
  },
  {
    title: "Jump over the river",
    text: "The river is too long to go around. Stand right next to the water and jump over it! A jump moves 2 cells: over one cell and onto the next.",
    commands: ["jumpRight()", "jumpLeft()", "jumpUp()", "jumpDown()"],
    map: [
      "R.....~.....",
      "......~.....",
      "......~..*..",
      "......~.....",
      "......~.....",
    ],
  },
  {
    title: "Rocky road",
    text: "Rocks block the road. Jump over them and the water too.",
    commands: ["moveRight(n)", "jumpRight()"],
    map: [
      "TTTTTTTTTTTT",
      "R..#...~..*T",
      "TTTTTTTTTTTT",
    ],
  },
  {
    title: "Coin collector",
    text: "Collect ALL the coins 🪙, then go to the star.",
    commands: ["moveRight(n)", "moveLeft(n)", "moveUp(n)", "moveDown(n)"],
    map: [
      "R.....c.....",
      "............",
      "..c.........",
      "............",
      ".........c..",
      ".....*......",
    ],
  },
  {
    title: "The locked house",
    text: "The star is inside a house. Find the key 🔑 first, then walk through the door 🚪.",
    commands: ["move...(n)", "jump...()"],
    map: [
      "R.......TTTT",
      "........T*.T",
      "...~~~..T..T",
      "...~k~..TTDT",
      "...~.~......",
      "............",
    ],
  },
  {
    title: "The staircase",
    text: "One wrong step and you're in the water! Go 1 right, 1 down, again and again. Tip: let a loop repeat it for you:\n\nfor (let i = 0; i < 8; i++) {\n  moveRight(1);\n  moveDown(1);\n}",
    commands: ["for loop"],
    map: [
      "R.~~~~~~~",
      "~..~~~~~~",
      "~~..~~~~~",
      "~~~..~~~~",
      "~~~~..~~~",
      "~~~~~..~~",
      "~~~~~~..~",
      "~~~~~~~..",
      "~~~~~~~~*",
    ],
  },
  {
    title: "Big adventure",
    text: "Everything at once: coins, a key, a door, rocks and water. Plan your path!",
    commands: ["everything you know"],
    map: [
      "R..#..c..~..",
      "TTTTTTTT.~..",
      ".........~k.",
      ".TTTTTTTTTTT",
      "..c.~.......",
      "TTTTTTTTTTDT",
      "*.....#....T",
      "TTTTTTTTTTTT",
    ],
  },
  {
    title: "Hurdles",
    text: "Step, jump, step, jump... The same two moves again and again. Can a loop do the work?",
    commands: ["for loop", "moveRight(n)", "jumpRight()"],
    map: [
      "TTTTTTTTTTTTTTTTT",
      "R.#..#..#..#..#.*",
      "TTTTTTTTTTTTTTTTT",
    ],
  },
  {
    title: "The spiral",
    text: "Follow the path all the way into the middle of the spiral. Count carefully: every side is shorter than the one before!",
    commands: ["moveRight(n)", "moveLeft(n)", "moveUp(n)", "moveDown(n)"],
    map: [
      "R..........",
      "TTTTTTTTTT.",
      ".........T.",
      ".TTTTTTT.T.",
      ".T....*T.T.",
      ".T.TTTTT.T.",
      ".T.......T.",
      ".TTTTTTTTT.",
      "...........",
    ],
  },
  {
    title: "Growing stairs",
    text: "Each step is one longer than the last: 1, 2, 3, 4. In a loop, i counts 1, 2, 3, 4, so you can use it as the number!\n\nfor (let i = 1; i <= 4; i++) {\n  moveRight(i);\n  ...\n}",
    commands: ["for loop with i", "moveRight(i)"],
    map: [
      "R.~~~~~~~~~",
      "~...~~~~~~~",
      "~~~....~~~~",
      "~~~~~~.....",
      "~~~~~~~~~~*",
    ],
  },
  {
    title: "The comb",
    text: "A coin waits at the bottom of every tooth. Go down, grab it, come back up, move on. Loop it!",
    commands: ["for loop", "move...(n)"],
    map: [
      "R.........*",
      "TT.T.T.T.TT",
      "TT.T.T.T.TT",
      "TTcTcTcTcTT",
    ],
  },
  {
    title: "Frog lake",
    text: "Be a frog! Jump from lily pad to lily pad and collect every coin. Don't touch the water. You might need two loops.",
    commands: ["for loop", "jump...()"],
    map: [
      "R~c~c~c~c~.",
      "~~~~~~~~~~~",
      ".~c~c~c~c~.",
      "~~~~~~~~~~~",
      "*~~~~~~~~~~",
    ],
  },
  {
    title: "The great maze",
    text: "A big challenge: get both coins and the key, then open the door to the star. Plan the route on paper first!",
    commands: ["everything you know"],
    map: [
      "R...#.......c",
      "TTT.T.TTTTT.T",
      "c...T...#.T.T",
      ".TTTTTTTT.T..",
      "...~..kT..TT.",
      "TTTTTTTT.TT..",
      "*...D.......T",
    ],
  },
  {
    title: "Colour keys",
    text: "Each key opens only the door of the SAME colour, and it's used up when the door opens. Which key do you need first?",
    commands: ["everything you know"],
    map: [
      "R..T.b.T....",
      ".k.T...T.*..",
      "...Y...B....",
      "TDTTTTTTTTTT",
      "..........y.",
    ],
  },
];
