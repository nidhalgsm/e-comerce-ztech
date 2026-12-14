import { Fragment } from 'react';

/** Mini-rendu Markdown sûr (titres ##/###, listes -, paragraphes, **gras**) pour les pages d’information. */
function inline(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}

export function Markdown({ source }: { source: string }) {
  const blocks = source.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-4 leading-relaxed text-[#444]">
      {blocks.map((b, i) => {
        const t = b.trim();
        if (!t) return null;
        if (t.startsWith('### '))
          return (
            <h3 key={i} className="text-ink pt-2 text-lg font-semibold">
              {t.slice(4)}
            </h3>
          );
        if (t.startsWith('## ')) {
          const [title, ...rest] = t.split('\n');
          return (
            <Fragment key={i}>
              <h2 className="text-ink pt-3 text-[22px] font-semibold">{title!.slice(3)}</h2>
              {rest.length > 0 && <p>{inline(rest.join(' '))}</p>}
            </Fragment>
          );
        }
        if (t.split('\n').every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-6">
              {t.split('\n').map((l, k) => (
                <li key={k}>{inline(l.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {inline(t)}
          </p>
        );
      })}
    </div>
  );
}
