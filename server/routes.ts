import type { Express, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { storage } from "./storage";
import { insertInscricaoSchema } from "@shared/schema";
import { ZodError } from "zod";

const inscricaoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Muitas tentativas de inscrição. Aguarde alguns minutos e tente novamente.",
  },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/inscricoes", async (_req: Request, res: Response) => {
    try {
      const rows = await storage.listInscricoes();
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Falha ao carregar inscrições" });
    }
  });

  app.post("/api/inscricoes", inscricaoLimiter, async (req: Request, res: Response) => {
    try {
      const data = insertInscricaoSchema.parse(req.body);
      const created = await storage.createInscricao(data);
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof ZodError) {
        return res.status(400).json({ error: "Dados inválidos", details: err.errors });
      }
      console.error(err);
      res.status(500).json({ error: "Falha ao registrar inscrição" });
    }
  });

  return httpServer;
}
