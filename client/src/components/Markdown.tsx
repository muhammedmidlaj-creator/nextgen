import { useMemo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import hljs from 'highlight.js/lib/common';
import { copyText } from '../lib/api';
import { cn } from './ui';

const LANGUAGE_ALIASES: Record<string, string> = {
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  yml: 'yaml',
  htm: 'xml',
  html: 'xml',
};

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  const normalized = (language || '').toLowerCase().trim();
  const target = LANGUAGE_ALIASES[normalized] || normalized;

  const html = useMemo(() => {
    try {
      if (target && hljs.getLanguage(target)) {
        return hljs.highlight(code, { language: target, ignoreIllegals: true }).value;
      }
      return hljs.highlightAuto(code).value;
    } catch {
      return escapeHtml(code);
    }
  }, [code, target]);

  const onCopy = async () => {
    if (await copyText(code)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="code-block my-3">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5">
        <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--muted)]">{target || 'code'}</span>
        <button type="button" onClick={onCopy} className="btn btn-ghost btn-sm" aria-label="Copy code">
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] as string);
}

interface CodeElementProps {
  className?: string;
  children?: ReactNode;
}

export function Markdown({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn('md', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
          code: ({ className: codeClass, children, ...rest }: CodeElementProps & { inline?: boolean }) => {
            const match = /language-([\w+#-]+)/.exec(codeClass || '');
            const raw = String(children ?? '');
            const isBlock = Boolean(match) || raw.includes('\n');
            if (!isBlock) {
              return (
                <code className="code-inline" {...rest}>
                  {children}
                </code>
              );
            }
            return <CodeBlock code={raw.replace(/\n$/, '')} language={match?.[1]} />;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
