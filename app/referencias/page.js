import ControllerSurface from "@/components/ControllerSurface";
import ReferenceArchive from "@/components/ReferenceArchive";
import { getReferenceLibrary } from "@/lib/referenceLibrary";

export const dynamic = "force-dynamic";
export const metadata = { title: "Referências · Caixa Preta" };

export default async function ReferencesPage({ searchParams }) {
  const params = await searchParams;
  const library = await getReferenceLibrary();
  return <ControllerSurface><ReferenceArchive library={library} initialMode={params?.mode === "tarot" ? "tarot" : "3d"} /></ControllerSurface>;
}
