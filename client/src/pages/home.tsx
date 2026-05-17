import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Inscricao, InsertInscricao } from "@shared/schema";

type TabKey = "inscricao" | "dashboard";

const categorias = [
  "Parlamentar",
  "Assessoria parlamentar",
  "Empresa de navegação",
  "Sindicato ou Federação do setor",
  "Autoridade pública",
  "Imprensa",
  "Convidado institucional",
  "Outro",
];

const emptyForm: InsertInscricao = {
  nome: "",
  email: "",
  telefone: "",
  empresa: "",
  cargo: "",
  cidade: "",
  categoria: "",
};

export default function Home() {
  const [tab, setTab] = useState<TabKey>("inscricao");
  const [form, setForm] = useState<InsertInscricao>(emptyForm);
  const [feedback, setFeedback] = useState<
    { type: "success" | "error"; message: string } | null
  >(null);
  const [search, setSearch] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const { origin, pathname, search } = window.location;
      setShareUrl(`${origin}${pathname}${search}`);
    }
  }, []);

  const inscricoesQuery = useQuery<Inscricao[]>({
    queryKey: ["/api/inscricoes"],
    enabled: tab === "dashboard",
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertInscricao) => {
      const payload = {
        ...data,
        empresa: data.empresa || null,
        cargo: data.cargo || null,
      };
      const res = await apiRequest("POST", "/api/inscricoes", payload);
      return (await res.json()) as Inscricao;
    },
    onSuccess: () => {
      setFeedback({
        type: "success",
        message:
          "Sua inscrição foi registrada no evento Brasil em Movimento, a Nação que Navega para o Futuro. Aguardamos você no dia 18 de junho, das 15h às 17h, na sede da OAB-RO em Porto Velho. Em caso de dúvidas, entre em contato pelo (69) 98146-5000 ou pelo e-mail fenavega@fenavega.com.",
      });
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["/api/inscricoes"] });
      window.setTimeout(() => setFeedback(null), 12000);
    },
    onError: () => {
      setFeedback({
        type: "error",
        message: "Não foi possível registrar agora. Tente novamente.",
      });
    },
  });

  function update<K extends keyof InsertInscricao>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    createMutation.mutate(form);
  }

  const inscricoes = inscricoesQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inscricoes;
    return inscricoes.filter((i) =>
      [i.nome, i.empresa, i.cidade, i.categoria, i.cargo, i.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [inscricoes, search]);

  const stats = useMemo(() => {
    const total = inscricoes.length;
    const empresas = new Set(
      inscricoes
        .map((i) => (i.empresa || "").trim().toLowerCase())
        .filter(Boolean)
    ).size;
    const cidades = new Set(
      inscricoes
        .map((i) => (i.cidade || "").trim().toLowerCase())
        .filter(Boolean)
    ).size;
    const counts: Record<string, number> = {};
    inscricoes.forEach((i) => {
      if (i.categoria) counts[i.categoria] = (counts[i.categoria] || 0) + 1;
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { total, empresas, cidades, topCategoria: top?.[0] ?? "—" };
  }, [inscricoes]);

  function exportCSV() {
    if (!inscricoes.length) {
      setFeedback({
        type: "error",
        message: "Ainda não há inscrições para exportar.",
      });
      window.setTimeout(() => setFeedback(null), 5000);
      return;
    }
    const cols: (keyof Inscricao)[] = [
      "nome",
      "email",
      "telefone",
      "empresa",
      "cargo",
      "cidade",
      "categoria",
      "dataInscricao",
    ];
    const headers = [
      "Nome",
      "E-mail",
      "Telefone",
      "Empresa",
      "Cargo",
      "Cidade/UF",
      "Categoria",
      "Data inscrição",
    ];
    const lines = [headers.join(";")].concat(
      inscricoes.map((i) =>
        cols
          .map((c) => `"${String(i[c] ?? "").replace(/"/g, '""')}"`)
          .join(";")
      )
    );
    const blob = new Blob(["\ufeff" + lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fenavega_inscricoes_18jun2026.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function copiarLink() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("idle");
    }
  }

  return (
    <main className="fen-app" data-testid="fen-app">
      <h2 className="sr-only">
        Convite institucional e sistema de inscrições para o lançamento da
        Frente Parlamentar, do INB e do Projeto Nacional da Navegação Brasileira
        em 18 de junho de 2026 na sede da OAB-RO em Porto Velho, das 15h às 17h
      </h2>

      <section className="fen-hero" aria-labelledby="fen-hero-title">
        <div className="fen-hero-rule" />
        <p className="fen-marca">F E N A V E G A</p>
        <p className="fen-marca-sub">
          Federação Nacional das Empresas de Navegação Aquaviária
        </p>
        <div className="fen-orn" aria-hidden="true">
          <div className="fen-orn-line" />
          <div className="fen-orn-dot" />
          <div className="fen-orn-line" />
        </div>
        <p className="fen-kicker">C O N V I T E&nbsp;&nbsp;I N S T I T U C I O N A L</p>
        <h1 className="fen-title" id="fen-hero-title">
          Brasil em Movimento,
          <br />
          a Nação que Navega para o Futuro
        </h1>
        <p className="fen-subtitle">
          A Navegação como Força do Desenvolvimento Nacional
        </p>

        <div className="fen-evento-box">
          <div className="fen-evento-lbl">C E R I M Ô N I A&nbsp;&nbsp;D E&nbsp;&nbsp;L A N Ç A M E N T O</div>
          <div className="fen-evento-dt" data-testid="text-event-date">
            18 de Junho de 2026
          </div>
          <div className="fen-evento-hr">D A S&nbsp;&nbsp;1 5 H&nbsp;&nbsp;À S&nbsp;&nbsp;1 7 H</div>
          <div className="fen-evento-divider" />
          <div className="fen-evento-loc-lbl">L O C A L</div>
          <div className="fen-evento-loc">
            <strong>Sede da OAB — Rondônia</strong>
            <br />
            Rua Paulo Leal, 1300 — Nossa Senhora das Graças
            <br />
            CEP 76.804-128
          </div>
          <div className="fen-evento-cidade">
            P O R T O&nbsp;&nbsp;V E L H O&nbsp;&nbsp;·&nbsp;&nbsp;R O N D Ô N I A
          </div>
        </div>

        <div className="fen-hero-rule bottom" />
      </section>

      <p className="fen-abertura">
        Em <strong>18 de junho de 2026</strong>, em <strong>Porto Velho</strong>,
        a navegação brasileira inaugura um novo ciclo de expansão. Três marcos
        institucionais são lançados em um só dia para ampliar o potencial de um
        setor que transporta a maior parte de tudo o que o Brasil exporta e
        importa — agora com <strong>respaldo parlamentar</strong>,{" "}
        <strong>suporte técnico institucional</strong> e uma{" "}
        <strong>agenda nacional estruturada</strong> capazes de elevar a
        navegação ao patamar estratégico que o país precisa para crescer.
      </p>

      <header className="fen-section-title">
        <div className="kk">L A N Ç A M E N T O&nbsp;&nbsp;S I M U L T Â N E O</div>
        <div className="ttl">Três marcos para o setor de navegação brasileiro</div>
        <div className="rule" />
      </header>

      <article className="fen-card-lanc" data-testid="card-lancamento-1">
        <span className="num" aria-hidden="true">1</span>
        <span className="nome">
          Projeto Nacional de Desburocratização e Eficiência para a Navegação
          Brasileira
        </span>
        <p className="desc">
          Construído pela FENAVEGA em parceria com o INB, o projeto consolida em{" "}
          <strong>quatro eixos estratégicos e dezoito propostas concretas</strong>{" "}
          os principais desafios e oportunidades do setor aquaviário brasileiro.
          Da modernização regulatória à transição energética, passando pela
          formação de aquaviários, pela segurança da navegação e pelo
          desenvolvimento do turismo fluvial, o documento é o{" "}
          <strong>
            primeiro plano integrado já apresentado ao Congresso Nacional pelo
            setor
          </strong>
          , com diagnósticos fundamentados, referências de boas práticas
          internacionais e soluções legislativas viáveis.
        </p>
      </article>

      <article className="fen-card-lanc" data-testid="card-lancamento-2">
        <span className="num" aria-hidden="true">2</span>
        <span className="nome">Instituto de Navegação Brasileira — INB</span>
        <p className="desc">
          Centro independente de{" "}
          <strong>estudos, pesquisa e articulação institucional</strong> para o
          setor de navegação. O INB nasce com a missão de produzir conhecimento
          técnico qualificado, formular propostas de política pública,
          monitorar a evolução regulatória e dialogar com o Poder Legislativo,
          com os órgãos governamentais e com a sociedade. Será o{" "}
          <strong>braço técnico permanente</strong> que dará sustentação às
          pautas do setor no longo prazo.
        </p>
      </article>

      <article className="fen-card-lanc" data-testid="card-lancamento-3">
        <span className="num" aria-hidden="true">3</span>
        <span className="nome">Frente Parlamentar de Apoio à Navegação</span>
        <p className="desc">
          Presidida pelo <strong>Senador Marcos Rogério</strong>, a Frente
          reúne parlamentares comprometidos com a defesa e o fortalecimento do
          setor de navegação no Congresso Nacional. É o{" "}
          <strong>canal institucional permanente</strong> entre as empresas, os
          trabalhadores e as entidades do setor e o Poder Legislativo — o
          espaço onde as propostas do Projeto Nacional ganharão tramitação,
          debate qualificado e força política para se converterem em leis que
          transformem a navegação brasileira.
        </p>
      </article>

      <aside className="fen-callout">
        <p>
          Mais do que uma cerimônia, <strong>18 de junho</strong> será o dia em
          que a navegação brasileira ganha <strong>voz unificada</strong>,{" "}
          <strong>instrumento técnico próprio</strong> e{" "}
          <strong>respaldo parlamentar permanente</strong> — três pilares que
          abrirão um novo ciclo de crescimento para o setor que transporta a
          maior parte de tudo o que o Brasil exporta e importa.
        </p>
        <span className="ultima">
          Sua presença em Porto Velho é parte deste marco histórico.
        </span>
      </aside>

      <section className="fen-section" aria-label="Inscrições e painel">
        <div className="fen-tabs" role="tablist" aria-label="Seções">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "inscricao"}
            className={`fen-tab ${tab === "inscricao" ? "active" : ""}`}
            onClick={() => setTab("inscricao")}
            data-testid="tab-inscricao"
          >
            Confirmar presença
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "dashboard"}
            className={`fen-tab ${tab === "dashboard" ? "active" : ""}`}
            onClick={() => setTab("dashboard")}
            data-testid="tab-dashboard"
          >
            Painel de inscrições
          </button>
        </div>

        {tab === "inscricao" && (
          <div role="tabpanel" aria-label="Confirmar presença">
            <p className="fen-form-intro">
              Confirme sua participação no evento de lançamento. Os campos
              marcados com asterisco são obrigatórios.
            </p>

            <form onSubmit={handleSubmit} noValidate data-testid="form-inscricao">
              <div className="fen-form-group">
                <label htmlFor="in-nome">Nome completo *</label>
                <input
                  id="in-nome"
                  type="text"
                  name="nome"
                  required
                  autoComplete="name"
                  value={form.nome}
                  onChange={(e) => update("nome", e.target.value)}
                  data-testid="input-nome"
                />
              </div>
              <div className="fen-form-row">
                <div className="fen-form-group">
                  <label htmlFor="in-email">E-mail *</label>
                  <input
                    id="in-email"
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    data-testid="input-email"
                  />
                </div>
                <div className="fen-form-group">
                  <label htmlFor="in-telefone">Telefone / WhatsApp *</label>
                  <input
                    id="in-telefone"
                    type="tel"
                    name="telefone"
                    required
                    autoComplete="tel"
                    value={form.telefone}
                    onChange={(e) => update("telefone", e.target.value)}
                    data-testid="input-telefone"
                  />
                </div>
              </div>
              <div className="fen-form-row">
                <div className="fen-form-group">
                  <label htmlFor="in-empresa">Empresa / Instituição</label>
                  <input
                    id="in-empresa"
                    type="text"
                    name="empresa"
                    autoComplete="organization"
                    value={form.empresa ?? ""}
                    onChange={(e) => update("empresa", e.target.value)}
                    data-testid="input-empresa"
                  />
                </div>
                <div className="fen-form-group">
                  <label htmlFor="in-cargo">Cargo / Função</label>
                  <input
                    id="in-cargo"
                    type="text"
                    name="cargo"
                    autoComplete="organization-title"
                    value={form.cargo ?? ""}
                    onChange={(e) => update("cargo", e.target.value)}
                    data-testid="input-cargo"
                  />
                </div>
              </div>
              <div className="fen-form-row">
                <div className="fen-form-group">
                  <label htmlFor="in-cidade">Cidade / Estado *</label>
                  <input
                    id="in-cidade"
                    type="text"
                    name="cidade"
                    required
                    placeholder="Ex.: Manaus / AM"
                    value={form.cidade}
                    onChange={(e) => update("cidade", e.target.value)}
                    data-testid="input-cidade"
                  />
                </div>
                <div className="fen-form-group">
                  <label htmlFor="in-categoria">Categoria *</label>
                  <select
                    id="in-categoria"
                    name="categoria"
                    required
                    value={form.categoria}
                    onChange={(e) => update("categoria", e.target.value)}
                    data-testid="select-categoria"
                  >
                    <option value="">Selecione...</option>
                    {categorias.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="fen-submit"
                disabled={createMutation.isPending}
                data-testid="button-submit"
              >
                {createMutation.isPending ? "ENVIANDO..." : "CONFIRMAR PRESENÇA"}
              </button>
            </form>

            {feedback && (
              <div
                className={feedback.type === "success" ? "fen-success" : "fen-error"}
                role="status"
                aria-live="polite"
                data-testid={`feedback-${feedback.type}`}
              >
                {feedback.type === "success" && (
                  <>
                    <strong>Presença confirmada.</strong>
                    <br />
                  </>
                )}
                {feedback.message}
              </div>
            )}
          </div>
        )}

        {tab === "dashboard" && (
          <div role="tabpanel" aria-label="Painel de inscrições">
            <div className="fen-stats">
              <div className="fen-stat" data-testid="stat-total">
                <div className="num">{stats.total}</div>
                <div className="lbl">INSCRITOS</div>
              </div>
              <div className="fen-stat" data-testid="stat-empresas">
                <div className="num">{stats.empresas}</div>
                <div className="lbl">EMPRESAS</div>
              </div>
              <div className="fen-stat" data-testid="stat-cidades">
                <div className="num">{stats.cidades}</div>
                <div className="lbl">CIDADES</div>
              </div>
              <div className="fen-stat" data-testid="stat-top-categoria">
                <div className="num top-group">{stats.topCategoria}</div>
                <div className="lbl">MAIOR GRUPO</div>
              </div>
            </div>

            <div className="fen-toolbar">
              <label htmlFor="fen-search" className="sr-only">
                Buscar inscrições
              </label>
              <input
                id="fen-search"
                type="text"
                placeholder="Buscar por nome, empresa, cidade..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search"
              />
              <button
                type="button"
                onClick={exportCSV}
                data-testid="button-export"
              >
                Exportar CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  queryClient.invalidateQueries({ queryKey: ["/api/inscricoes"] })
                }
                data-testid="button-refresh"
              >
                {inscricoesQuery.isFetching ? "Atualizando..." : "Atualizar"}
              </button>
            </div>

            <div className="fen-list" data-testid="list-inscricoes">
              {inscricoesQuery.isLoading ? (
                <div className="fen-empty">Carregando inscrições...</div>
              ) : filtered.length === 0 ? (
                <div className="fen-empty">
                  {inscricoes.length === 0
                    ? "Ainda não há inscrições registradas."
                    : "Nenhuma inscrição corresponde à busca."}
                  <br />
                  As confirmações aparecerão aqui em tempo real.
                </div>
              ) : (
                filtered.map((i) => (
                  <div
                    className="fen-row"
                    key={i.id}
                    data-testid={`row-inscricao-${i.id}`}
                  >
                    <div>
                      <div className="nm" data-testid={`text-nome-${i.id}`}>
                        {i.nome}
                      </div>
                      <div className="meta">
                        {(i.empresa && i.empresa.trim()) || "Sem empresa"} ·{" "}
                        {i.cidade} · {i.email}
                      </div>
                    </div>
                    <div className="fen-badge">{i.categoria}</div>
                  </div>
                ))
              )}
            </div>

            <div className="fen-share">
              <div className="fen-share-lbl">LINK PARA DIVULGAR O CONVITE</div>
              <div className="fen-share-box">
                <code data-testid="text-share-url">{shareUrl || "—"}</code>
                <button
                  type="button"
                  onClick={copiarLink}
                  data-testid="button-copy-link"
                >
                  {copyState === "copied" ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="fen-contato" aria-labelledby="contato-titulo">
        <div className="fen-contato-kk">F A L E&nbsp;&nbsp;C O N O S C O</div>
        <h2 className="fen-contato-ttl" id="contato-titulo">
          Informações e contato institucional
        </h2>
        <p className="fen-contato-sub">
          Estamos à disposição para esclarecer dúvidas sobre o evento e o
          projeto
        </p>

        <div className="fen-contato-grid">
          <div className="fen-contato-item">
            <div className="fen-contato-icon" aria-hidden="true">☎</div>
            <div className="fen-contato-lbl">TELEFONE</div>
            <div className="fen-contato-val">
              <a href="tel:+5569981465000" data-testid="link-telefone">
                (69) 98146-5000
              </a>
            </div>
          </div>
          <div className="fen-contato-item">
            <div className="fen-contato-icon" aria-hidden="true">✉</div>
            <div className="fen-contato-lbl">E-MAIL</div>
            <div className="fen-contato-val">
              <a
                href="mailto:fenavega@fenavega.com"
                data-testid="link-email"
              >
                fenavega@fenavega.com
              </a>
            </div>
          </div>
          <div className="fen-contato-item">
            <div className="fen-contato-icon" aria-hidden="true">⊕</div>
            <div className="fen-contato-lbl">SITE</div>
            <div className="fen-contato-val">
              <a
                href="https://www.fenavega.net"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-site"
              >
                www.fenavega.net
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="fen-realiz">
        <div className="lbl">R E A L I Z A Ç Ã O</div>
        <div className="nomes">FENAVEGA&nbsp;&nbsp;·&nbsp;&nbsp;INB</div>
        <div className="lbl" style={{ marginTop: "0.6rem" }}>
          A P O I O&nbsp;&nbsp;I N S T I T U C I O N A L
        </div>
        <div className="apoio">Frente Parlamentar de Apoio à Navegação</div>
      </footer>
    </main>
  );
}
