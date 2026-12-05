// Billing details belong only in the private controls, never in the projection.
export const TAROT_PUBLIC_GENERATION_FAILURE = "A leitura não pôde ser gerada. Consulte o controle do Tarô.";

export function tarotPrivateErrorMessage(code) {
  if (["credit_balance_exhausted", "insufficient_quota", "billing_hard_limit_reached"].includes(code)) {
    return "A API está sem créditos ou com o limite de uso atingido. Regularize o saldo ou limite no provedor configurado e tente a leitura novamente. Reiniciar o servidor não resolve esse bloqueio.";
  }
  return code || "A leitura não foi concluída. Tente novamente.";
}
