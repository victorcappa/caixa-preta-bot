import IntroGame from "@/components/IntroGame";
import { INTRO5_DEMO_STORY } from "@/lib/intro-game/script-5";

export const metadata = { title: "A Ilha — Intro 05 / Demo e Tea for Two" };

export default function IntroGameDemoPage() {
  return <IntroGame key="intro-game-5-demo" variant="dos" story={INTRO5_DEMO_STORY} />;
}
