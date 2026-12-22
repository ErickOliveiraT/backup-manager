/**
 * Formato em que os eventos são gravados: horário de São Paulo com offset fixo (2026-12-21T13:58:44-03:00).
 * Como o formato é sempre o mesmo, a ordem alfabética é a cronológica, e o Firestore pode ordenar e filtrar por ele.
 */
export function toSaoPauloISO(date: Date): string {
  return date.toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T') + '-03:00'
}
