import fs from "node:fs";
import path from "node:path";

let cached;
// Use the existing complete page extraction, checked against the supplied PDF.
// No runtime PDF renderer, remote retrieval or client-side source payload.
export function readFinalSceneSources(expectedHash) {
  if (cached?.hash === expectedHash) return cached.scenes;
  const source=JSON.parse(fs.readFileSync(path.join(process.cwd(),"knowledge/sources/proximas-etapas-da-peca.json"),"utf8"));
  if (source.sha256!==expectedHash||source.pageCount!==12||source.pages.length!==12) throw new Error("TAROT_FINAL_SOURCE_CHANGED");
  let text="";
  const pages=source.pages.map(page=>{const start=text.length;text+=page.text+"\n";return {number:page.number,start,end:text.length};});
  const headings=[...text.matchAll(/^[ \t]*CENA[ \t]+(7|8|9|10|11|12|13|14|15)(?=[ \t]*(?:[-:]|$))[^\n]*/gim)];
  if (headings.length!==9||headings.some((heading,index)=>Number(heading[1])!==index+7)) throw new Error("TAROT_FINAL_SOURCE_INVALID");
  const scenes=headings.map((heading,index)=>{
    const start=heading.index,end=headings[index+1]?.index??text.length;
    return {scene:Number(heading[1]),pages:pages.filter(page=>page.end>start&&page.start<end).map(page=>page.number),text:text.slice(start,end).trim()};
  });
  cached={hash:expectedHash,scenes};return scenes;
}
