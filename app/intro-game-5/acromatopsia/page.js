import IntroGame from "@/components/IntroGame";
import { INTRO5_ACROMATOPSIA_STORY } from "@/lib/intro-game/script-5";

export const metadata = { title: "A Ilha — Intro 05 / Acromatopsia" };

export default function IntroGameAcromatopsiaPage() {
  return <IntroGame key="intro-game-5-acromatopsia" variant="dos" story={INTRO5_ACROMATOPSIA_STORY} />;
}
