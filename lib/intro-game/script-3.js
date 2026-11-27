import {INTRO_BEATS,INTRO_CHAPTERS,PILOT_STATS,GEOGRAPHER_STATS,LEVELS,MATTER} from "./script.js";

// Editorial revision of the supplied Google Doc. The original script stays
// intact for /intro-game and /intro-game-2. Source/decisions are in assets/intro-game-3/source/.
const CUTS=new Set([3,9,22,23,24]);
const REVISIONS={
  0:{label:""},
  1:{label:"",text:"Na novela, um cientista de nome Morel desenvolve uma máquina capaz de registrar e reproduzir a existência sensível dos corpos, numa espécie de holografia integral."},
  2:{label:"",text:"Morel registra em imagens os últimos dias de um grupo de pessoas numa ilha. Sem saber, elas trocarão suas vidas pela eternidade, já que o processo de gravação implica a morte dos corpos físicos."},
  4:{label:"",text:"Eles repetem seus gestos sem saber que estão mortos."},
  5:{label:""},
  6:{label:"AUDIO ARCHIVE"},
  7:{label:"AUDIO ARCHIVE"},
  8:{label:"AUDIO ARCHIVE",text:"Entre elas, a possibilidade do fonógrafo preservar as vozes e as últimas palavras dos moribundos."},
  12:{text:"Após sofrer um acidente aéreo, o Piloto encontra-se numa ilha. Não sabe como chegou ali."},
  13:{title:"BUGS SINESTÉSICOS",text:"Seu sistema de memória apresenta falhas que se manifestam através de sucessivos distúrbios da percepção corporal, denominados bugs sinestésicos."},
  15:{text:"Descobrir o que aconteceu.\nE se libertar do corpo material."},
  16:{text:"LEVEL 01 — Síndrome da mão fantasma\nUma mão ausente continua a ser percebida como parte do corpo. Transformação: perda da integridade corporal."},
  20:{text:"Descendente da pajelança marajoara e formada em Geografia, ela possui um profundo conhecimento do território. Diante da desvalorização da pesquisa científica no Brasil, desenvolveu outras atividades profissionais."},
  21:{text:"Hoje, interage com corpos em diferentes regimes de existência: é gamer, dominatrix e médium."}
};

export const INTRO3_BEATS=INTRO_BEATS.flatMap((beat,index)=>CUTS.has(index)?[]:[{...beat,...REVISIONS[index],sourceIndex:index}]);
export const INTRO3_STORY={
  version:3,
  beats:INTRO3_BEATS,
  chapters:INTRO_CHAPTERS,
  pilotStats:PILOT_STATS,
  geographerStats:GEOGRAPHER_STATS,
  levels:["GHOST HAND",...LEVELS.slice(1)],
  matter:MATTER,
  splashTitle:"A ILHA",
  splashEyebrow:"DEMO VERSION"
};
