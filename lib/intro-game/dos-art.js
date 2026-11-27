// Monospaced terminal drawings. The characters themselves are the graphics.
const island = [
  "              .       *             ",
  "     .                    .         ",
  "                           .-.      ",
  "                         (   )      ",
  "         _                `-'       ",
  "        / \\       /\\                 ",
  "   _/\\_/   \\_  __/  \\__              ",
  " _/           \\/        \\___         ",
  "/    Y    .-----------.    Y  \\_     ",
  "     |    | [] [] [] |    |         ",
  "   __|____|____||____|____|___      ",
  " _/          __||__          \\__    ",
  "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
  "  ~~~      ~~       ~~~~      ~~    "
];

const pilot = [
  "           _________       ",
  "         /____=______\\     ",
  "         \\__-----___/      ",
  "          |[_]~[_]|        ",
  "          |   _   |        ",
  "           \\_____/         ",
  "        __/|\\ /|\\__       ",
  "       /  /| V |\\  \\      ",
  "      | =/ | | | \\= |     ",
  "      |  | | @ | |  |     ",
  "      |==| | . | |==|     ",
  "      |==|_|___|_|==|     ",
  "      (_)|  |  |(_)___    ",
  "         |  |  |  |___|   ",
  "         |  |  |  |:::|   ",
  "         |  |  |  |:::|   ",
  "        _|__|__|_ |:::|   ",
  "       (____|____) o--o   "
];
const geographer = [
  "         .~~~~~~~.         ",
  "       .~  .-.   ~.       ",
  "       ~~ /   \\ ~~        ",
  "       ~~| ^ ^ |~~        ",
  "       ~~|  ~  |~~        ",
  "       ~~ \\_-_/ ~~        ",
  "       ~ /  |  \\ ~        ",
  "      ~ / \\___/ \\ ~       ",
  "       / |} : {| \\       ",
  "      (  |} : {|  )      ",
  "       \\ |} : {| /       ",
  "        `|}___{|`        ",
  "         /  V  \\         ",
  "         | / \\ |         ",
  "         |#| |#|         ",
  "        /##| |##\\        ",
  "       /###| |###|       ",
  "      /_##/  |##_\\      "
];
const twins = [
  "                         @@@       ",
  "                     @@@@@@@       ",
  "                     |||||||       ",
  "       ______        | o o |       ",
  "      /_____/|       |  _  |       ",
  "      | o o ||        \\___/        ",
  "      |  _  |       __/| |\\__      ",
  "       \\___/       /  | V |  \\     ",
  "     __/| |\\__    | ##| | |## |    ",
  "    /: | V | :\\   | ##| | |## |    ",
  "   |: :| | |: :|  | ##| | |## |    ",
  "   |: :| | |: :|  | ##| | |## |    ",
  "   |: :| | |: :|  | ##| | |## |    ",
  "   |_:_|_|_|_:_|  |_##|_|_|##_|    ",
  "      | | | |        | | | |       ",
  "     _|_| |_|_      _|_| |_|_      ",
  "    (___| |___)    (___| |___)     ",
  "     BRANCO           VERMELHO     "
];
const smallPilot=["   ____=____     ","  /_________\\    ","   |[_]~[_]|     ","    \\_____/      ","  __/| V |\\__    "," |===| @ |===|   "," |___|___|___|   ","    | | |  ___   ","    | | | |:::|  ","   _|_|_|_|:::|  ","  (___|___)o--o  ","   NEY / PILOTO  "];
const smallGeographer=["    .~~~~~~~.    ","   ~~ /   \\ ~~   ","   ~~| ^ ^ |~~   ","    ~ \\_~_/ ~    ","    / \\___/ \\    ","   (  } : {  )   ","    \\ } : { /    ","      /_V_\\      ","      |#|#|      ","     /##|##\\     ","    /_##|##_\\    ","    A GEÓGRAFA   "];
const cast=[...smallPilot.map((line,i)=>line.padEnd(20)+smallGeographer[i]),"",...twins];
export const DOS_CAST=[
  {id:"pilot",kind:"pilot",name:"Piloto"},
  {id:"geographer",kind:"geographer",name:"Geógrafa"},
  {id:"white",kind:"elisa-white",name:"Elisa"},
  {id:"red",kind:"elisa-red",name:"Elisa"}
];
const phonograph = [
  "          .-----------.           ",
  "        /   .-----.   \\          ",
  "       /   /       \\   \\         ",
  "       \\   \\______/   /         ",
  "        \\           /          ",
  "         \\         /           ",
  "          \\       /            ",
  "           \\     /             ",
  "            \\___/              ",
  "              \\               ",
  "    .--------. \\___            ",
  "   /   (O)    \\    |           ",
  "  +------------+---+----+       ",
  "  |  .----------------. |       ",
  "  |  |    BLACK BOX   | |       ",
  "  +--+----------------+--+       "
];
const machine = [
  "  +----------------------------+",
  "  | M O R E L  /  RECORDER    |",
  "  +----------------------------+",
  "  |  .-----.     .-----.       |",
  "  | /  \\|/  \\   /  \\|/  \\      |",
  "  || --o-- |   | --o-- |      |",
  "  | \\  /|\\  /   \\  /|\\  /      |",
  "  |  `-----'     `-----'       |",
  "  |                            |",
  "  | [REC] [BODY] [MEMORY]      |",
  "  +----------------------------+",
  "        ||              ||      ",
  "        ||==============||      "
];

function wave(tick) {
  const alphabet = " .:-=+*#";
  return Array.from({length:33},(_,i)=>alphabet[Math.floor((Math.sin(i*.7+tick*.65)+1)*3.5)]).join("");
}

export function dosArt(art,tick=0) {
  let lines, caption;
  if(["pilot","body","crash"].includes(art)) {lines=pilot;caption="Piloto";}
  else if(["geographer","digital","ritual"].includes(art)) {lines=geographer;caption="Geógrafa";}
  else if(["inhabitants","ballroom"].includes(art)) {lines=cast;caption="CORPOS / QUATRO HABITANTES";}
  else if(["archive","finale"].includes(art)) {lines=phonograph;caption=art==="finale"?"TEA FOR TWO / LOOP":"FONÓGRAFO / ARQUIVO";}
  else if(art==="machine") {lines=machine;caption="GRAVAÇÃO INTEGRAL";}
  else if(art==="levels") {lines=["   +----------+  +----------+","   | 01  [OK] |  | 02  [OK] |","   |   \\|/    |  |  <(o)>   |","   |   /|\\    |  |          |","   +----------+  +----------+","","   +----------+  +----------+","   | 03 [--] |  | 04 [--] |","   |   XXXX   |  |   XXXX   |","   |   XXXX   |  |   XXXX   |","   +----------+  +----------+"];caption="DEMO / 2 DE 4";}
  else {lines=island;caption=art==="doublesky"?"MUNDO FÍSICO + MUNDO REGISTRADO":"A ILHA / TERRITÓRIO 01";}
  const output=[...lines];
  if(["archive","finale","machine"].includes(art))output.push("",wave(tick));
  if(art==="doublesky")output[1]="     ( O )                 ( O )     ";
  if(art==="island"||art==="title"||art==="doublesky")output[output.length-1]=tick%2?"    ~~      ~~~~     ~~      ~~~    ":"  ~~~      ~~       ~~~~      ~~    ";
  return {text:output.join("\n"),caption};
}
