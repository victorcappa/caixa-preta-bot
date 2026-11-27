"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ResearchSources from "./ResearchSources";
import styles from "./TarotReadingArchive.module.css";

const CardScene = dynamic(() => import("./TarotReadingScene"), { ssr: false });
const fold = value => `${value || ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const names = reading => reading.cards.map(card => card.name).join(" · ");
function date(value, short = false) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Data não registrada" : new Intl.DateTimeFormat("pt-BR", {
    dateStyle: short ? "short" : "long", timeStyle: "short", timeZone: "America/Sao_Paulo"
  }).format(parsed);
}

export default function TarotReadingArchive() {
  const [readings, setReadings] = useState([]), [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState(""), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const pending = useRef(null);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    const controller = new AbortController(); pending.current = controller;
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/tarot/readings", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("archive");
      const body = await response.json();
      if (!Array.isArray(body.readings)) throw new Error("archive");
      setReadings(previous => {
        const existing = new Map(previous.map(reading => [reading.id, reading]));
        const next = body.readings.map(reading => { const before = existing.get(reading.id); return before && JSON.stringify(before) === JSON.stringify(reading) ? before : reading; });
        return next.length === previous.length && next.every((reading, index) => reading === previous[index]) ? previous : next;
      });
      if (body.saveError) setError("Uma leitura recente ainda não pôde ser salva. Atualize para tentar novamente; as leituras já arquivadas continuam disponíveis.");
    } catch (cause) {
      if (cause.name !== "AbortError") setError("Não foi possível abrir as interpretações salvas. Tente atualizar o acervo.");
    } finally {
      if (pending.current === controller) { pending.current = null; setLoading(false); }
    }
  }, []);
  useEffect(() => {
    refresh();
    const visible = () => { if (!document.hidden) refresh(); };
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(visible, 10000);
    return () => { pending.current?.abort(); pending.current = null; window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", visible); };
  }, [refresh]);
  const filtered = useMemo(() => readings.filter(reading => fold(`${names(reading)} ${reading.question} ${reading.text} ${date(reading.createdAt)}`).includes(fold(query))), [readings, query]);
  const selected = filtered.find(reading => reading.id === selectedId) || filtered[0];

  return <section className={styles.archive} data-tarot-reading-archive aria-label="Interpretações salvas do Tarô">
    <header className={styles.heading}>
      <div><span className={styles.eyebrow}>TARÔ / MEMÓRIA DAS LEITURAS</span><h2>O que as cartas disseram.</h2><p>Cada interpretação guarda a pergunta, as cartas e a leitura para voltar a ela depois.</p></div>
      <div className={styles.count}><strong>{readings.length.toString().padStart(2, "0")}</strong><span>INTERPRETAÇÕES<br />SALVAS</span></div>
    </header>
    <div className={styles.toolbar}>
      <label className={styles.search}><span aria-hidden="true">⌕</span><input type="search" aria-label="Buscar interpretações do Tarô" placeholder="Buscar carta, pergunta ou interpretação" value={query} onChange={event => setQuery(event.target.value)} />{query && <button aria-label="Limpar busca do Tarô" onClick={() => setQuery("")}>×</button>}</label>
      <button className={styles.refresh} onClick={refresh} disabled={loading}>{loading ? "Atualizando…" : "↻ Atualizar leituras"}</button>
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {selected ? <div className={styles.layout}>
      <aside className={styles.history} aria-label="Histórico de interpretações">
        <div className={styles.historyTitle}>LEITURAS / {filtered.length}</div>
        <div className={styles.historyList}>{filtered.map((reading, index) => <button key={reading.id} data-tarot-reading-id={reading.id} aria-pressed={selected.id === reading.id} onClick={() => setSelectedId(reading.id)}>
          <span className={styles.readingDate}><span>{String(index + 1).padStart(2, "0")}</span><time dateTime={reading.createdAt}>{date(reading.createdAt, true)}</time></span>
          <strong>{names(reading)}</strong><p>{reading.question || "Leitura livre"}</p>
          <span className={styles.miniCards}>{reading.cards.map((card, cardIndex) => card.imageUrl ? <img key={`${card.id}-${cardIndex}`} src={card.imageUrl} alt="" width="34" height="54" loading="lazy" /> : <span className={styles.missingMini} key={`${card.id}-${cardIndex}`} aria-label={`Imagem indisponível: ${card.name}`}>◇</span>)}</span>
        </button>)}</div>
      </aside>
      <div className={styles.reading} data-tarot-reading-detail={selected.id}>
        <div className={styles.stageHeading}><span>CARTAS DA LEITURA / {selected.cards.length}</span><time dateTime={selected.createdAt}>{date(selected.createdAt, true)}</time></div>
        <CardScene key={selected.id} cards={selected.cards} />
        <article className={styles.interpretation} aria-label="Interpretação selecionada" aria-live="polite">
          <span className={styles.eyebrow}>{selected.question ? "A PERGUNTA" : "LEITURA LIVRE"}</span>
          {selected.question && <h3>{selected.question}</h3>}
          <p className={styles.cardNames}>{names(selected)}</p>
          <div className={styles.text} data-tarot-reading-text>{selected.text.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
          <ResearchSources sources={selected.webSources} />
          <div className={styles.readingFoot}><time dateTime={selected.createdAt}>{date(selected.createdAt)}</time><span>INTERPRETAÇÃO PRESERVADA</span></div>
        </article>
      </div>
    </div> : <div className={styles.empty} role="status"><span aria-hidden="true">◇</span><h3>{loading ? "Abrindo as leituras…" : error ? "O acervo está indisponível." : query ? "Nenhuma leitura encontrada." : "A primeira leitura fica aqui."}</h3><p>{loading ? "Buscando as interpretações salvas." : query ? "Tente o nome de uma carta ou outro trecho da pergunta." : "As interpretações concluídas no Tarô são salvas automaticamente e aparecem neste acervo."}</p></div>}
  </section>;
}
