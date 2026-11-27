import ControllerSurface from "@/components/ControllerSurface";
import TarotFinalControls from "@/components/tarot/TarotFinalControls";

export const metadata = { title: "Tarô Final / Controle" };

export default function TarotFinalControlPage() {
  return <ControllerSurface><TarotFinalControls /></ControllerSurface>;
}
