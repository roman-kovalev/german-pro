// ===== Levels =====
// Each level is a map made of characters:
//   R  robot start          *  star (finish here!)
//   .  grass                #  rock  (blocks you, but you can jump over it)
//   T  tree (blocks you, too tall to jump over)
//   ~  water (jump over it, never walk into it!)
//   c  coin (collect all coins before you finish)
//   k  key  (opens doors)   D  door (needs a key)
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
];
