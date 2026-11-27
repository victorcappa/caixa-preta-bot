import IntroGame from "@/components/IntroGame";
import { INTRO5_STORY } from "@/lib/intro-game/script-5";

export const metadata = { title: "A Ilha — Intro 05 / Alien Hand" };

export default function IntroGameFifthPage() {
  return <IntroGame key="intro-game-5" variant="dos" story={INTRO5_STORY} />;
}
