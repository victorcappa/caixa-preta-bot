import IntroGame from "@/components/IntroGame";
import { INTRO4_STORY } from "@/lib/intro-game/script-4";

export const metadata = {
  title: "A Ilha — Intro 04 / Terminal DOS",
  description: "Abertura automática de A Ilha, com personagens e seleção de nível em terminal DOS."
};

export default function IntroGameFourthPage() {
  return <IntroGame key="intro-game-4" variant="dos" story={INTRO4_STORY} />;
}
