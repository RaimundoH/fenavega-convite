import Database from "better-sqlite3";
import { insertInscricaoSchema } from "../shared/schema";
import { ZodError } from "zod";

type VercelReq = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

type VercelRes = {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
};

type Attempt = {
  count: number;
  resetAt: number;
};

const db = new Database("/tmp/fenavega-inscricoes.db");
const attempts = new Map<string, Attempt>();

db.exec(`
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

function clientIp(req: VercelReq) {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (Array.isArray(forwardedFor)) return forwardedFor[0] || "unknown";
  return (forwardedFor || "unknown").split(",")[0].trim();
}

function rateLimit(req: VercelReq) {
  const ip = clientIp(req);
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const existing = attempts.get(ip);

  if (!existing || existing.resetAt <= now) {
    attempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (existing.count >= 10) return false;
  existing.count += 1;
  return true;
}

function listInscricoes() {
  return db
    .prepare(
      `SELECT
        id,
        nome,
        email,
        telefone,
        empresa,
        cargo,
        cidade,
        categoria,
        data_inscricao AS dataInscricao
      FROM inscricoes
      ORDER BY id DESC`
    )
    .all();
}

function createInscricao(data: {
  nome: string;
  email: string;
  telefone: string;
  empresa?: string | null;
  cargo?: string | null;
  cidade: string;
  categoria: string;
}) {
  const dataInscricao = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO inscricoes
        (nome, email, telefone, empresa, cargo, cidade, categoria, data_inscricao)
       VALUES
        (@nome, @email, @telefone, @empresa, @cargo, @cidade, @categoria, @dataInscricao)`
    )
    .run({
      ...data,
      empresa: data.empresa || null,
      cargo: data.cargo || null,
      dataInscricao,
    });

  return db
    .prepare(
      `SELECT
        id,
        nome,
        email,
        telefone,
        empresa,
        cargo,
        cidade,
        categoria,
        data_inscricao AS dataInscricao
      FROM inscricoes
      WHERE id = ?`
    )
    .get(result.lastInsertRowid);
}

export default function handler(req: VercelReq, res: VercelRes) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res.status(200).json(listInscricoes());
  }

  if (req.method === "POST") {
    if (!rateLimit(req)) {
      return res.status(429).json({
        error: "Muitas tentativas de inscrição. Aguarde alguns minutos e tente novamente.",
      });
    }

    try {
      const data = insertInscricaoSchema.parse(req.body);
      return res.status(201).json(createInscricao(data));
    } catch (err) {
      if (err instanceof ZodError) {
        return res.status(400).json({ error: "Dados inválidos", details: err.errors });
      }

      console.error(err);
      return res.status(500).json({ error: "Falha ao registrar inscrição" });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Método não permitido" });
}
