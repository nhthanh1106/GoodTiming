import type { Account, Transfer } from './api';

export type Direction = 'all' | 'sent' | 'received';

export function fold(value: string) {
  return value.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
}

export function recipients(accounts: Account[], sender: string, query: string) {
  const search = fold(query);
  return accounts.filter(row => row.id !== sender && fold(row.name + ' ' + row.id).includes(search));
}

export function historyRows(rows: Transfer[], account: string, names: Map<string, string>, query: string, direction: Direction) {
  const search = fold(query);
  return rows.filter(row => {
    if (direction === 'sent' && row.sender !== account || direction === 'received' && row.recipient !== account) return false;
    const counterpart = row.sender === account ? row.recipient : row.sender;
    return fold([names.get(counterpart) ?? counterpart, counterpart, row.note, row.amount].join(' ')).includes(search);
  });
}
