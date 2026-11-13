import assert from "node:assert/strict";
import { localParticipantSequence, participantCenterInvitationIsComplete } from "../lib/scene-zero/participantFallback.js";

const sequence = localParticipantSequence(" Participante de teste ", "Convite existente");
assert.equal(sequence.invite, "Convite existente");
assert.equal(sequence.announcement, "Participante de teste");
assert.equal(sequence.comments.length, 3);
assert.equal(new Set(sequence.comments).size, 3);
assert(sequence.comments.every((line) => line.trim().length > 0 && line.length <= 140));
assert(sequence.comments.every((line) => !line.includes("Participante de teste")));
assert.equal(sequence.centerInvitation, "Participante de teste. Venha ao centro da cena e fique de frente para mim, olhando para a tela.");
assert.equal(participantCenterInvitationIsComplete(sequence.centerInvitation, "Participante de teste"), true);
assert.equal(participantCenterInvitationIsComplete("Participante de teste, venha ao centro.", "Participante de teste"), false);
assert.equal(participantCenterInvitationIsComplete("Participante de teste, fique de frente para a tela.", "Participante de teste"), false);
assert.equal(participantCenterInvitationIsComplete(sequence.centerInvitation, "Outra pessoa"), false);
assert.equal(localParticipantSequence("", "Convite existente"), null);
console.log("Participant invitation preserves the selected name, center-stage call and facing-screen instruction");
