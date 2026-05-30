'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState, useCallback } from 'react';
import { Check, Copy, Code2 } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function CodeBlock({ className, children }: { className?: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const language = className?.replace('language-', '') || '';
  const code = String(children).replace(/\n$/, '');

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [code]);

  return (
    <div className="group relative my-4 rounded-xl overflow-hidden border border-white/10 bg-[#0d1525]">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-white/5 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Code2 size={12} className="text-on-surface-variant" />
          <span className="text-[10px] uppercase tracking-widest font-bold text-on-surface-variant select-none">
            {language || 'code'}
          </span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-medium text-on-surface-variant hover:text-on-surface hover:bg-white/10 transition-all"
        >
          {copied ? (
            <>
              <Check size={12} className="text-green-400" />
              <span className="text-green-400">Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      {/* Code content */}
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed">
        <code className={`${className || ''} text-on-surface/90`}>
          {code}
        </code>
      </pre>
    </div>
  );
}

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <div className="prose-dark">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Code blocks
          code({ className, children, ...props }) {
            const isBlock = className?.startsWith('language-') || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{String(children)}</CodeBlock>;
            }
            return (
              <code
                className="px-1.5 py-0.5 bg-white/10 rounded-md text-primary font-mono text-[0.85em] border border-white/5"
                {...props}
              >
                {children}
              </code>
            );
          },
          // Paragraphs
          p({ children }) {
            return <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>;
          },
          // Headings
          h1({ children }) {
            return <h1 className="text-xl font-bold text-white mt-6 mb-3 first:mt-0">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="text-lg font-bold text-white mt-5 mb-2 first:mt-0">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="text-base font-semibold text-white mt-4 mb-2 first:mt-0">{children}</h3>;
          },
          // Strong / Bold
          strong({ children }) {
            return <strong className="font-bold text-white">{children}</strong>;
          },
          // Links
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:text-primary/80 underline underline-offset-2 transition-colors"
              >
                {children}
              </a>
            );
          },
          // Unordered lists
          ul({ children }) {
            return <ul className="list-disc list-inside mb-3 space-y-1 marker:text-primary/60">{children}</ul>;
          },
          // Ordered lists
          ol({ children }) {
            return <ol className="list-decimal list-inside mb-3 space-y-1 marker:text-primary/60">{children}</ol>;
          },
          // List items
          li({ children }) {
            return <li className="leading-relaxed text-on-surface">{children}</li>;
          },
          // Blockquotes
          blockquote({ children }) {
            return (
              <blockquote className="border-l-2 border-primary/40 pl-4 my-3 text-on-surface-variant italic">
                {children}
              </blockquote>
            );
          },
          // Tables
          table({ children }) {
            return (
              <div className="overflow-x-auto my-4 rounded-xl border border-white/10">
                <table className="w-full text-sm">{children}</table>
              </div>
            );
          },
          thead({ children }) {
            return <thead className="bg-white/5 border-b border-white/10">{children}</thead>;
          },
          th({ children }) {
            return (
              <th className="px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="px-4 py-2.5 border-t border-white/5 text-on-surface">
                {children}
              </td>
            );
          },
          // Horizontal rules
          hr() {
            return <hr className="my-4 border-white/10" />;
          },
          // Pre (wrapper for code blocks — handled by code component)
          pre({ children }) {
            return <>{children}</>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
