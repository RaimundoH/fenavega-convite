import { inscricoes } from "@shared/schema";
import type { Inscricao, InsertInscricao } from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { desc } from "drizzle-orm";

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");

// Bootstrap table (idempotent) so the app works without a separate migration step.
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS inscricoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL,
    telefone TEXT NOT NULL,
    empresa TEXT,
    cargo TEXT,
    cidade TEXT NOT NULL,
    categoria TEXT NOT NULL,
    data_inscricao TEXT NOT NULL
  );
`);

export const db = drizzle(sqlite);

export interface IStorage {
  listInscricoes(): Promise<Inscricao[]>;
  createInscricao(data: InsertInscricao): Promise<Inscricao>;
}

export class DatabaseStorage implements IStorage {
  async listInscricoes(): Promise<Inscricao[]> {
    return db.select().from(inscricoes).orderBy(desc(inscricoes.id)).all();
  }

  async createInscricao(data: InsertInscricao): Promise<Inscricao> {
    return db
      .insert(inscricoes)
      .values({
        ...data,
        empresa: data.empresa ?? null,
        cargo: data.cargo ?? null,
        dataInscricao: new Date().toISOString(),
      })
      .returning()
      .get();
  }
}

export const storage = new DatabaseStorage();
