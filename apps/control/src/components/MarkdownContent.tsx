import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'

const markdownComponents: Components = {
  h1: ({ children }) => <h4 className="vc-md-h1">{children}</h4>,
  h2: ({ children }) => <h4 className="vc-md-h2">{children}</h4>,
  h3: ({ children }) => <h5 className="vc-md-h3">{children}</h5>,
  p: ({ children }) => <p className="vc-md-p">{children}</p>,
  ul: ({ children }) => <ul className="vc-md-ul">{children}</ul>,
  ol: ({ children }) => <ol className="vc-md-ol">{children}</ol>,
  li: ({ children }) => <li className="vc-md-li">{children}</li>,
  strong: ({ children }) => <strong className="vc-md-strong">{children}</strong>,
  code: ({ children }) => <code className="vc-md-code">{children}</code>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="vc-md-link">
      {children}
    </a>
  ),
}

interface MarkdownContentProps {
  content: string
  className?: string
}

export function MarkdownContent({ content, className }: MarkdownContentProps) {
  return (
    <div className={className ? `vc-md ${className}` : 'vc-md'}>
      <ReactMarkdown components={markdownComponents}>{content}</ReactMarkdown>
    </div>
  )
}
