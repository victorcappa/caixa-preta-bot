// Authored opening. Each beat is small enough to read as a game dialogue.
export const INTRO_CHAPTERS = ["A ILHA", "ARQUIVO SONORO", "HABITANTES", "O PILOTO", "SELEÇÃO DE NÍVEL", "ESTADO CORPORAL", "A GEÓGRAFA", "ETERNIDADE"];

export const INTRO_BEATS = [
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "A ILHA", art: "island", text: "Em 1940, o escritor argentino Adolfo Bioy Casares publicou A invenção de Morel." },
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "A INVENÇÃO DE MOREL", art: "machine", text: "No romance, um cientista desenvolve uma máquina capaz de registrar e reproduzir a existência sensível dos corpos, numa espécie de holografia integral." },
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "O REGISTRO", art: "machine", text: "Morel registra os últimos dias de um grupo de pessoas numa ilha. Sem saber, elas trocarão suas vidas pela eternidade, já que o processo de gravação implica a morte dos corpos físicos." },
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "DOIS SÓIS. DUAS LUAS.", art: "doublesky", text: "A sobreposição entre o mundo físico e o mundo registrado pela máquina produz estranhos fenômenos. Por vezes, é possível ver dois sóis e duas luas no céu." },
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "UM DIA, PARA SEMPRE", art: "ballroom", text: "Os mortos continuam a conversar, dançar e ouvir música, repetindo indefinidamente os mesmos acontecimentos, sem saber que estão mortos." },
  { chapter: 0, label: "BLACK BOX — WORLD 01", title: "CARREGANDO TERRITÓRIO...", art: "island", loading: true, text: "A ilha em que você está prestes a entrar é inspirada na ilha de Morel." },
  { chapter: 1, label: "BLACK BOX — AUDIO ARCHIVE", title: "1878", art: "archive", text: "O que vocês estão ouvindo é uma das mais antigas gravações fonográficas de que se tem notícia." },
  { chapter: 1, label: "BLACK BOX — AUDIO ARCHIVE", title: "O FUTURO DO FONÓGRAFO", art: "archive", text: "Em 1878, Thomas Edison publicou um artigo sobre o futuro do fonógrafo, no qual imaginava as possíveis aplicações de seu invento." },
  { chapter: 1, label: "BLACK BOX — AUDIO ARCHIVE", title: "A VOZ PERMANECE", art: "archive", text: "Entre elas, a possibilidade de preservar as vozes e as últimas palavras dos moribundos." },
  { chapter: 1, label: "BLACK BOX — AUDIO ARCHIVE", title: "ALÉM DO CORPO", art: "archive", text: "Uma vez registrada, a voz poderia sobreviver ao corpo que a produziu e ser reproduzida um número indefinido de vezes." },
  { chapter: 2, label: "WORLD 01 — CHARACTERS", title: "CORPOS MATERIAIS / IMATERIAIS", art: "inhabitants", text: "Na nossa ilha, assim como na ilha de Morel, coexistem corpos materiais e imateriais." },
  { chapter: 2, label: "WORLD 01 — CHARACTERS", title: "CARREGANDO PERSONAGENS...", art: "inhabitants", loading: true, text: "Nem todos os habitantes sabem a que mundo pertencem." },
  { chapter: 3, label: "CHARACTER 01", title: "O PILOTO", art: "pilot", panel: "pilot", text: "Após sofrer um acidente aéreo, o Piloto encontra-se numa ilha. Não sabe como chegou ali. Não sabe que morreu." },
  { chapter: 3, label: "CHARACTER 01", title: "BUGS CINESTÉSICOS", art: "pilot", text: "Seu sistema de memória apresenta falhas que se manifestam através de sucessivos distúrbios da percepção corporal, denominados bugs cinestésicos." },
  { chapter: 3, label: "CHARACTER 01", title: "RECONFIGURAR O CORPO", art: "pilot", text: "A cada novo bug, o Piloto deverá reconfigurar sua relação com o próprio corpo." },
  { chapter: 3, label: "CHARACTER 01", title: "MISSÃO PRINCIPAL", art: "crash", mission: true, text: "Descobrir o que aconteceu." },
  { chapter: 4, label: "PILOT — LEVEL SELECTION", title: "DEMO VERSION", art: "levels", panel: "levels", text: "LEVEL 01 — Síndrome da mão alienígena\nUma parte do corpo deixa de ser reconhecida como própria. Transformação: perda da integridade corporal." },
  { chapter: 4, label: "PILOT — LEVEL SELECTION", title: "DEMO VERSION", art: "levels", panel: "levels", selectedLevel: 2, text: "LEVEL 02 — Alteração da percepção cromática\nAs cores do mundo deixam de corresponder às informações armazenadas na memória. Transformação: perda da estabilidade perceptiva." },
  { chapter: 4, label: "PILOT — LEVEL SELECTION", title: "2 OF 4 LEVELS AVAILABLE", art: "levels", panel: "levels", text: "Os níveis 03 e 04 não estão disponíveis na versão demo." },
  { chapter: 5, label: "PILOT — BODY STATUS", title: "MATTER BAR", art: "body", panel: "body", text: "" },
  { chapter: 6, label: "CHARACTER 02", title: "A GEÓGRAFA", art: "geographer", panel: "geographer", text: "Descendente de indígenas e formada em Geografia, ela possui um profundo conhecimento do território. Diante da desvalorização da pesquisa científica no Brasil, desenvolveu outras atividades profissionais." },
  { chapter: 6, label: "CHARACTER 02", title: "TRÊS FORMAS DE HABITAR", art: "geographer", text: "É gamer, dominatriz e médium." },
  { chapter: 6, label: "CHARACTER 02", title: "CORPOS E TERRITÓRIOS", art: "geographer", text: "Suas três atividades têm algo em comum: a capacidade de interagir com corpos em diferentes regimes de existência." },
  { chapter: 6, label: "CHARACTER 02", title: "CORPOS DIGITAIS / FÍSICOS", art: "digital", text: "Através do console, manipula corpos digitais. Através das práticas de dominação, interage com corpos físicos." },
  { chapter: 6, label: "CHARACTER 02", title: "CORPOS IMATERIAIS", art: "ritual", text: "Através da mediunidade, estabelece comunicação com corpos imateriais." },
  { chapter: 6, label: "CHARACTER 02", title: "HABILIDADE PRINCIPAL", art: "ritual", mission: true, text: "Operar entre diferentes regimes de existência corporal." },
  { chapter: 7, label: "BLACK BOX — WORLD 01", title: "Tea for Two", art: "finale", text: "Na ilha de Morel, assim como na nossa, um fonógrafo toca indefinidamente a mesma música: Tea for Two.", loop: true },
  { chapter: 7, label: "BLACK BOX — WORLD 01", title: "AUDIO LOOP — ∞", art: "finale", text: "Sua repetição dá notícias de uma estranha forma de eternidade.", loop: true },
  { chapter: 7, label: "BLACK BOX — WORLD 01", title: "GAME START", art: "finale", text: "Começa a tocar Tea for Two. Entrada das personagens.", end: true, loop: true }
];

export const PILOT_STATS = [["Condição", "Morto"], ["Consciência da condição", "Negativa"], ["Memória", "Corrompida"], ["Estado corporal", "Instável"]];
export const GEOGRAPHER_STATS = [["Formação", "Geografia"], ["Ocupações", "Gamer / Dominatrix"], ["Habilidade especial", "Mediunidade"], ["Especialidade", "Corpos e territórios"]];
export const LEVELS = ["ALIEN HAND", "CHROMATOPSIA", "NEURAL OVERLOAD", "DEMATERIALIZATION"];
export const MATTER = [100, 70, 35, 0];
