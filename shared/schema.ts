import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const inscricoes = sqliteTable("inscricoes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  email: text("email").notNull(),
  telefone: text("telefone").notNull(),
  empresa: text("empresa"),
  cargo: text("cargo"),
  cidade: text("cidade").notNull(),
  categoria: text("categoria").notNull(),
  dataInscricao: text("data_inscricao").notNull(),
});

export const insertInscricaoSchema = createInsertSchema(inscricoes, {
  nome: z.string().min(2, "Informe o nome completo"),
  email: z.string().email("E-mail inválido"),
  telefone: z.string().min(8, "Telefone inválido"),
  empresa: z.string().optional().nullable(),
  cargo: z.string().optional().nullable(),
  cidade: z.string().min(2, "Informe cidade/UF"),
  categoria: z.string().min(1, "Selecione a categoria"),
}).omit({ id: true, dataInscricao: true });

export type InsertInscricao = z.infer<typeof insertInscricaoSchema>;
export type Inscricao = typeof inscricoes.$inferSelect;
