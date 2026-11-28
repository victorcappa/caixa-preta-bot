// Isolated audit only. Real requests are captured; no provider network or fee.
import fs from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const descriptions = {
  7: "o Piloto e o Copiloto repetem a conversa das medalhas, das fotografias no celular e dos quatis. O ensaio incorpora dança, corridas e sangue; o Piloto entra em bug até um estrondo vindo do teto interromper a experiência.",
  8: "o Piloto aparece em looping em camas de espelhos. A Geógrafa relaciona a permanência das imagens aos motores, enquanto cortinas e um biombo cercam o lugar encantado.",
  9: "o Piloto canta sua história num videoclipe paródico, com medalha e isqueiro Zippo. A canção traz a cumulonimbus e a cabine explodida, enquanto ele amarra o braço.",
  10: "a Geógrafa sustenta o Piloto no colo e os dois compõem a Pietà durante uma live ritual. A posição dos corpos retoma uma imagem anterior, ligada à morte dele.",
  11: "os Técnicos apresentam malas de ferramentas e propõem escanear a plateia ao longo da temporada. Os registros seriam uma chave para a ilha virtual inspirada em Morel.",
  12: "duas caixas escondem os galos robóticos Vivo e Morto, montados com motores, olhos e restos orgânicos. O sistema apresenta histórico de vitórias e odds crescentes antes da rinha.",
  13: "a Gamer conduz o Piloto por coordenadas e comandos. Ele come a Borboleta quando deveria conversar com ela, passa mal e retorna por respawn; ela pede acesso à caixa.",
  14: "um glitch anuncia Você morreu, e a audição aparece como último sentido do Piloto. O roteiro pergunta se ele encontrará a caixa e ouvirá sua própria voz gravada, enquanto permanece aberta a dissolução em pixels.",
  15: "uma bicicleta autômato poderia sair voando com alguém da plateia. Rodas alinhadas, equilíbrio e aceleração aproximam essa máquina do avião, junto da proposta de dois sóis e marés."
};

export function buildFinalMockReading(continuation, elements) {
  return {
    paragraphs:continuation.plannedSceneIds.map((id,index)=>[{
      text:(index===0?elements.map(element=>element.name).join(" e ")+" cria uma ponte visual com a transformação do Piloto na continuação prevista: ":"")+descriptions[id]+(index===0?" A carta sugere que repetir uma imagem talvez também transforme quem tenta guardá-la.":""),
      elementIds:index===0?elements.map(element=>element.id):[]
    }]),
    sceneIds:continuation.plannedSceneIds
  };
}
const fixture=process.env.CAIXA_PRETA_TAROT_FINAL_MOCK;
if(fixture){
  const original=globalThis.fetch;
  globalThis.fetch=async(input,options={})=>{
    if(!String(input?.url||input).startsWith("https://api.openai.com/"))return original(input,options);
    const request=JSON.parse(options.body);await fs.appendFile(fixture,JSON.stringify(request)+"\n");options.signal?.throwIfAborted();
    const data=JSON.parse(request.input.at(-1).content),element=data.elements[0];
    if(data.continuation)await delay(Number(process.env.CAIXA_PRETA_TAROT_FINAL_MOCK_DELAY_MS)||0,undefined,{signal:options.signal});
    const firsts=data.cards.map(card=>data.elements.find(element=>element.cardNumber===card.number));
    const generated=data.continuation?buildFinalMockReading(data.continuation,firsts):{
      observation:[{text:`${element.name}.`,elementIds:[element.id]}],interpretation:[{text:"O gesto sugere movimento e limite.",elementIds:[]}],association:[{text:"Uma máquina aprende a reconhecer padrões.",elementIds:[]}]};
    const text=JSON.stringify(generated);
    return Response.json({id:"tarot-final-audit",object:"response",status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text,annotations:[]}]}]});
  };
}
