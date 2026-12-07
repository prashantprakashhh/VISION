"use client";

import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";

/** Normalise model output: \( \) / \[ \] LaTeX delimiters to $ form and [E1] evidence refs to citation links. */
function normalise(source: string) {
  return source
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `$$${body}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body}$`)
    .replace(/\[(E\d{1,2})\](?!\()/g, "[$1](#cite-$1)");
}

const components: Components = {
  a: ({ href, children }) =>
    href?.startsWith("#cite-") ? (
      <span className="cite" title={`Evidence ${href.slice(6)} from your course documents`}>{children}</span>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    ),
  table: ({ children }) => (
    <div className="table-wrap"><table>{children}</table></div>
  ),
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
};

export const Markdown = memo(function Markdown({ children, streaming, className }: { children: string; streaming?: boolean; className?: string }) {
  return (
    <div className={cn("prose-vision", streaming && "prose-stream", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false }]]}
        components={components}
        skipHtml
      >
        {normalise(children)}
      </ReactMarkdown>
    </div>
  );
});
