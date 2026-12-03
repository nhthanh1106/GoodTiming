import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createCashflowStore } from './cashflow-store.js';

const schema = readFileSync(new URL('../../../specs/database-schema.sql', import.meta.url), 'utf8');
const demoAccounts = [
  { id: 'A', name: 'An Nguyễn', balance: 1_000_000 },
  { id: 'B', name: 'Bình Trần', balance: 200_000 },
];

type Account = typeof demoAccounts[number];
export type TransferInput = { sender: string; recipient: string; amount: number; note: string };
type Transfer = TransferInput & { id: string; createdAt: string };
const selectTransfer = 'SELECT id, sender, recipient, amount, note, created_at AS createdAt FROM transfers';

export class LedgerError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function openLedger(path: string) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(schema);

  function atomic<T>(operation: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const accounts = () => db.prepare('SELECT id, name, balance FROM accounts ORDER BY id').all() as Account[];
  const getAccount = (id: string) => db.prepare('SELECT id, name, balance FROM accounts WHERE id = ?').get(id) as Account | undefined;
  const assistant = createCashflowStore(db, atomic);
  const seed = (replace: boolean) => atomic(() => {
    if (replace) { assistant.clear(); db.exec('DELETE FROM transfers; DELETE FROM accounts;'); }
    const insert = db.prepare('INSERT OR IGNORE INTO accounts(id, name, balance) VALUES (?, ?, ?)');
    for (const account of demoAccounts) insert.run(account.id, account.name, account.balance);
    return accounts();
  });
  seed(false);

  return {
    close: () => db.close(),
    accounts,
    assistant,
    reset: () => seed(true),
    history(account: string) {
      if (!getAccount(account)) throw new LedgerError(404, 'ACCOUNT_NOT_FOUND', 'Tài khoản demo không tồn tại.');
      return db.prepare(selectTransfer + ' WHERE sender = ? OR recipient = ? ORDER BY rowid DESC').all(account, account) as Transfer[];
    },
    detail(id: string) {
      const transfer = db.prepare(selectTransfer + ' WHERE id = ?').get(id) as Transfer | undefined;
      if (!transfer) throw new LedgerError(404, 'TRANSFER_NOT_FOUND', 'Giao dịch demo không tồn tại.');
      return transfer;
    },
    transfer(input: TransferInput, key: string) {
      if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
        throw new LedgerError(400, 'INVALID_AMOUNT', 'Số tiền phải là số nguyên VND dương.');
      }
      return atomic(() => {
        const { sender, recipient, amount, note } = input;
        const prior = db.prepare(selectTransfer + ' WHERE sender = ? AND idempotency_key = ?').get(sender, key) as Transfer | undefined;
        if (prior) {
          if (prior.recipient !== recipient || prior.amount !== amount || prior.note !== note) {
            throw new LedgerError(409, 'KEY_REUSED', 'Mã yêu cầu đã gắn với giao dịch khác.');
          }
          return { transfer: prior, replayed: true };
        }
        const senderAccount = getAccount(sender);
        if (!senderAccount) throw new LedgerError(404, 'ACCOUNT_NOT_FOUND', 'Tài khoản demo không tồn tại.');
        const recipientAccount = getAccount(recipient);
        if (sender === recipient || !recipientAccount) {
          throw new LedgerError(400, 'INVALID_RECIPIENT', 'Người nhận demo không hợp lệ.');
        }
        if (assistant.availableBalance(sender) < amount) {
          throw new LedgerError(409, 'INSUFFICIENT_BALANCE', 'Số dư khả dụng không đủ; tiền cố định đang được giữ riêng.');
        }
        if (!Number.isSafeInteger(recipientAccount.balance + amount)) throw new LedgerError(400, 'MONEY_RANGE', 'Số dư người nhận vượt giới hạn VND an toàn.');
        const id = randomUUID();
        const createdAt = new Date().toISOString();
        const change = db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?');
        change.run(-amount, sender);
        change.run(amount, recipient);
        db.prepare('INSERT INTO transfers(id, sender, recipient, amount, note, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(id, sender, recipient, amount, note, key, createdAt);
        return { transfer: { id, ...input, createdAt }, replayed: false };
      });
    },
  };
}
