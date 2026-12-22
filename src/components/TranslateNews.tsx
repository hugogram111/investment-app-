import { Languages } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import type { StockNewsItem } from '@/lib/types';
const labels = {
  da: ['Oversæt', 'Artikel', 'Overskrift og resumé'],
  en: ['Translate', 'Article', 'Headline and summary'],
  de: ['Übersetzen', 'Artikel', 'Titel und Zusammenfassung'],
  es: ['Traducir', 'Artículo', 'Titular y resumen'],
  fr: ['Traduire', 'Article', 'Titre et résumé'],
  pl: ['Przetłumacz', 'Artykuł', 'Nagłówek i streszczenie'],
  pt: ['Traduzir', 'Artigo', 'Título e resumo'],
  ru: ['Перевести', 'Статья', 'Заголовок и краткое содержание'],
  zh: ['翻译', '文章', '标题和摘要'],
};
export function TranslateNews({ article }: { article: StockNewsItem }) {
  const { lang } = useLang();
  const [title, full, summary] = labels[lang];
  const tl = lang === 'zh' ? 'zh-CN' : lang;
  const url =
    'https://translate.google.com/translate?' + new URLSearchParams({ sl: 'auto', tl, u: article.url });
  const snippet =
    'https://translate.google.com/?' +
    new URLSearchParams({
      sl: 'auto',
      tl,
      text: [article.title, article.summary].filter(Boolean).join('\n\n'),
      op: 'translate',
    });
  return (
    <details className="my-2 text-xs font-semibold text-blue-700">
      <summary className="cursor-pointer">
        <Languages size={14} className="inline" /> {title} · {tl.toUpperCase()}
      </summary>
      <div className="flex flex-wrap gap-2 py-2">
        <a className="underline" target="_blank" rel="noopener noreferrer" href={url}>
          {full} ↗
        </a>
        <a className="underline" target="_blank" rel="noopener noreferrer" href={snippet}>
          {summary} ↗
        </a>
      </div>
      <span className="text-slate-500">Google Translate</span>
    </details>
  );
}
