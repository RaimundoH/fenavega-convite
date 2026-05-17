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

type InscricaoApi = {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  empresa: string | null;
  cargo: string | null;
  cidade: string;
  categoria: string;
  dataInscricao: string;
};

type Attempt = {
  count: number;
  resetAt: number;
};

declare global {
  // Vercel serverless instances may keep this warm between requests, but it is
  // not a durable database. Use the Express/SQLite app on a persistent Node host
  // for production-grade RSVP storage.
  // eslint-disable-next-line no-var
  var fenavegaInscricoes: InscricaoApi[] | undefined;
  // eslint-disable-next-line no-var
  var fenavegaAttempts: Map<string, Attempt> | undefined;
}

const inscricoes = (globalThis.fenavegaInscricoes ||= []);
const attempts = (globalThis.fenavegaAttempts ||= new Map<string, Attempt>());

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

export default function handler(req: VercelReq, res: VercelRes) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res.status(200).json([...inscricoes].sort((a, b) => b.id - a.id));
  }

  if (req.method === "POST") {
    if (!rateLimit(req)) {
      return res.status(429).json({
        error: "Muitas tentativas de inscrição. Aguarde alguns minutos e tente novamente.",
      });
    }

    try {
      const data = insertInscricaoSchema.parse(req.body);
      const created: InscricaoApi = {
        id: Date.now(),
        nome: data.nome,
        email: data.email,
        telefone: data.telefone,
        empresa: data.empresa || null,
        cargo: data.cargo || null,
        cidade: data.cidade,
        categoria: data.categoria,
        dataInscricao: new Date().toISOString(),
      };

      inscricoes.push(created);
      return res.status(201).json(created);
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
