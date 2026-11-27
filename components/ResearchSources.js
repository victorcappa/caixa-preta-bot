import { normalizeWebSources } from "@/lib/research/webSources";
import styles from "./ResearchSources.module.css";

export default function ResearchSources({ sources }) {
  const links = normalizeWebSources(sources);
  if (!links.length) return null;
  return <nav className={styles.sources} aria-label="Fontes da pesquisa" data-research-sources>
    <span>FONTES</span>
    {links.map(({ title, url }, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"
      title={title || url}>{index + 1}. {title || new URL(url).hostname}</a>)}
  </nav>;
}
