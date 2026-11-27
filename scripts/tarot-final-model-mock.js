// Isolated audit only. Real requests are captured; no provider network or fee.
import fs from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const descriptions = {
  7: "O Piloto e o Copiloto repetem a conversa das medalhas, das fotos no celular e dos quatis; o ensaio passa a incorporar dança, corridas e sangue no rosto. A tentativa de recuperar a memória muda de forma quando os participantes alteram o diálogo e propõem ações corporais. O Piloto entra em bug e se fragmenta no espelho. Depois senta no colo da Geógrafa, até um estrondo vindo do teto interromper a experiência.",
  8: "O Piloto aparece projetado em looping sobre várias camas de espelhos, e a Geógrafa relaciona a permanência dessas imagens ao funcionamento dos motores. O corpo surge multiplicado, enquanto cortinas imóveis e um biombo cercam o lugar. A conversa entre os personagens descreve esse espaço como encantado e afirma que o Piloto não consegue sair. O documento aproxima esse mecanismo da repetição das imagens e da máquina de Morel.",
  9: "O Piloto apresenta sua história num videoclipe paródico: canta que é aviador e mostra a medalha e o isqueiro Zippo. Na mesma canção aparecem a mãe, a cumulonimbus e a cabine que explodiu. Enquanto afirma que seu braço não cairá, ele amarra o braço. A cena mistura a apresentação musical da própria vida com os objetos já mostrados e as referências ao acidente, sem encerrar o percurso do personagem.",
  10: "A Geógrafa sustenta o Piloto no colo e os dois compõem a Pietà durante uma live ritual ligada à morte dele. A posição dos corpos retoma uma imagem que a peça já havia ensaiado em outros momentos. Aqui a figura se realiza: a Geógrafa ocupa a posição de quem segura, enquanto o Piloto permanece sustentado. Essa é a ação descrita no roteiro para o ritual, sem uma reação posterior já definida para os personagens.",
  11: "Os Técnicos apresentam suas malas de ferramentas e a proposta de escanear a plateia para formar uma ilha virtual inspirada em Morel. Cada mala serve para explicar os próximos passos materiais da criação. O escaneamento é previsto ao longo da temporada e seus registros seriam uma chave de acesso à ilha. O documento apresenta estratégias e um projeto para as pessoas da plateia; não afirma que esses registros já foram produzidos.",
  12: "Duas caixas escondem os galos robóticos Vivo e Morto, montados com motores, olhos e restos orgânicos; o sistema apresenta histórico de vitórias e odds crescentes. Um sorteio determina a entrada das caixas e a apresentação passa a expor a disputa entre os galos. A aparência e o histórico entram como critérios do jogo cênico, enquanto as odes apresentam os competidores. Os nomes Vivo e Morto não antecipam o vencedor da rinha.",
  13: "A Gamer conduz o Piloto por coordenadas e comandos; ele come a Borboleta, passa mal e retorna por respawn, embora devesse conversar com ela. O trajeto traz árvore, rio, fogo e fumaça, e Tea for Two volta a tocar. A Borboleta pede acesso à caixa. O Piloto chama a visão de precipício e desenha um buraco negro. A Gamer manda voltar ao acidente, mas ele pergunta que acidente foi esse.",
  14: "Um glitch anuncia Você morreu e o roteiro pergunta se o Piloto encontrará a caixa para ouvir sua própria voz gravada. A audição aparece como último sentido restante, junto das formas e sinestesias anteriores. O texto mantém abertas as possibilidades de um portal, da dissolução em pixels e de cemitérios digitais. Não há uma resposta definida para a reação do Piloto ao registro da própria voz nem para a forma de sua passagem final.",
  15: "Uma bicicleta autômato poderia sair voando com alguém da plateia; rodas alinhadas, equilíbrio e aceleração aproximam essa máquina do avião. A proposta inclui dois sóis, marés e máquinas, e lembra a relação entre a mecânica das bicicletas e a invenção do aeroplano. O corpo de uma pessoa da plateia participa dessa imagem de voo. O documento apresenta esse dispositivo como parte do futuro da peça, sem determinar quem será a pessoa escolhida."
};

export function buildFinalMockReading(continuation, elements) {
  const groups = { observation:[], interpretation:[], association:[], sceneIds:continuation.plannedSceneIds };
  continuation.plannedSceneIds.forEach((id,index)=>{
    const key=index===0?"observation":index===1?"interpretation":"association";
    const prefix=index===0?elements.map(element=>element.name).join(" e ")+". Na continuação prevista, ":"";
    groups[key].push({text:prefix+descriptions[id],elementIds:index===0?elements.map(element=>element.id):[]});
  });
  // Two selected scenes still use the established three-paragraph presentation.
  if(!groups.association.length){
    const sentences=[...new Intl.Segmenter("pt",{granularity:"sentence"}).segment(groups.interpretation[0].text)].map(item=>item.segment.trim());
    groups.association=[{text:sentences.splice(2).join(" "),elementIds:[]}];groups.interpretation[0].text=sentences.join(" ");
  }
  return groups;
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
