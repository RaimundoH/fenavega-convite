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

type SupabaseRow = {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  empresa: string | null;
  cargo: string | null;
  cidade: string;
  categoria: string;
  data_inscricao: string;
};

type Attempt = {
  count: number;
  resetAt: number;
};

declare global {
  // eslint-disable-next-line no-var
  var fenavegaAttempts: Map<string, Attempt> | undefined;
}

const attempts = (globalThis.fenavegaAttempts ||= new Map<string, Attempt>());
const categoriasPermitidas = new Set([
  "Parlamentar",
  "Assessoria parlamentar",
  "Empresa de navegação",
  "Sindicato ou Federação do setor",
  "Autoridade pública",
  "Imprensa",
  "Convidado institucional",
  "Outro",
]);

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function validateBody(body: unknown) {
  if (!body || typeof body !== "object") {
    return { ok: false as const, error: "Dados inválidos" };
  }

  const raw = body as Record<string, unknown>;
  const data = {
    nome: clean(raw.nome),
    email: clean(raw.email),
    telefone: clean(raw.telefone),
    empresa: clean(raw.empresa),
    cargo: clean(raw.cargo),
    cidade: clean(raw.cidade),
    categoria: clean(raw.categoria),
  };

  if (data.nome.length < 2) return { ok: false as const, error: "Informe o nome completo." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return { ok: false as const, error: "Informe um e-mail válido." };
  }
  if (data.telefone.length < 8) return { ok: false as const, error: "Informe o telefone." };
  if (data.cidade.length < 2) return { ok: false as const, error: "Informe cidade/estado." };
  if (!categoriasPermitidas.has(data.categoria)) {
    return { ok: false as const, error: "Selecione uma categoria válida." };
  }

  return { ok: true as const, data };
}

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

function assertSupabaseConfig() {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase não configurado");
  }
}

function mapRow(row: SupabaseRow): InscricaoApi {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    telefone: row.telefone,
    empresa: row.empresa,
    cargo: row.cargo,
    cidade: row.cidade,
    categoria: row.categoria,
    dataInscricao: row.data_inscricao,
  };
}

async function supabaseRequest(path: string, init: RequestInit = {}) {
  assertSupabaseConfig();
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: supabaseAnonKey!,
      Authorization: `Bearer ${supabaseAnonKey}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Supabase ${response.status}: ${text}`);
  }

  return response.json();
}

async function listInscricoes() {
  const rows = (await supabaseRequest(
    "inscricoes?select=id,nome,email,telefone,empresa,cargo,cidade,categoria,data_inscricao&order=data_inscricao.desc"
  )) as SupabaseRow[];
  return rows.map(mapRow);
}

async function createInscricao(data: {
  nome: string;
  email: string;
  telefone: string;
  empresa?: string | null;
  cargo?: string | null;
  cidade: string;
  categoria: string;
}) {
  const rows = (await supabaseRequest(
    "inscricoes?select=id,nome,email,telefone,empresa,cargo,cidade,categoria,data_inscricao",
    {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        nome: data.nome,
        email: data.email,
        telefone: data.telefone,
        empresa: data.empresa || null,
        cargo: data.cargo || null,
        cidade: data.cidade,
        categoria: data.categoria,
      }),
    }
  )) as SupabaseRow[];

  return mapRow(rows[0]);
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    try {
      return res.status(200).json(await listInscricoes());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Falha ao carregar inscrições" });
    }
  }

  if (req.method === "POST") {
    if (!rateLimit(req)) {
      return res.status(429).json({
        error: "Muitas tentativas de inscrição. Aguarde alguns minutos e tente novamente.",
      });
    }

    try {
      const parsed = validateBody(req.body);
      if (!parsed.ok) {
        return res.status(400).json({ error: parsed.error });
      }

      return res.status(201).json(await createInscricao(parsed.data));
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Falha ao registrar inscrição" });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Método não permitido" });
}
