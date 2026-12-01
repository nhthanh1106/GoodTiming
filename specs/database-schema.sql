CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    balance INTEGER NOT NULL CHECK (balance BETWEEN 0 AND 9007199254740991)
) STRICT;

CREATE TABLE IF NOT EXISTS transfers (
    id TEXT PRIMARY KEY,
    sender TEXT NOT NULL REFERENCES accounts(id),
    recipient TEXT NOT NULL REFERENCES accounts(id),
    amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 9007199254740991),
    note TEXT NOT NULL CHECK (length(note) <= 120),
    idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 128),
    created_at TEXT NOT NULL,
    CHECK (sender <> recipient),
    UNIQUE (sender, idempotency_key)
) STRICT;

CREATE INDEX IF NOT EXISTS transfers_sender ON transfers(sender);
CREATE INDEX IF NOT EXISTS transfers_recipient ON transfers(recipient);
