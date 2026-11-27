import IntroGame from "@/components/IntroGame";
import {INTRO3_STORY} from "@/lib/intro-game/script-3";

export const metadata={
  title:"A Ilha — Intro 03 / Terminal DOS",
  description:"Abertura de A Ilha com o roteiro revisado, personagens 3D e áudio do terminal da Caixa Preta."
};

export default function IntroGameThirdPage(){
  return <IntroGame key="intro-game-3" variant="dos" story={INTRO3_STORY}/>;
}
