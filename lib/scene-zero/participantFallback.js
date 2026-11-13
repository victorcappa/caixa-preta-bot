export function participantCenterInvitationIsComplete(text, winnerName) {
  const normalize = (value) => `${value || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const invitation = normalize(text);
  const name = normalize(winnerName).trim();
  return Boolean(name && invitation.includes(name) && invitation.includes("centro")
    && invitation.includes("de frente") && invitation.includes("tela"));
}

export function localParticipantSequence(winnerName, invite) {
  const name = `${winnerName || ""}`.trim();
  if (!name) return null;
  return {
    invite,
    comments: [
      "As odds subiram. O algoritmo chamou isso de mérito.",
      "Aqui a seleção é aleatória. No LinkedIn também, mas pedem experiência.",
      "Uma IA decidindo seu futuro. Ainda bem que é só um sorteio."
    ],
    announcement: name,
    centerInvitation: `${name}. Venha ao centro da cena e fique de frente para mim, olhando para a tela.`
  };
}
