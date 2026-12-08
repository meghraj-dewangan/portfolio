import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { remarkFontSize } from './remarkFontSize.js';

// raw HTML is not rendered, so stored text cannot inject scripts
const components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
};

export default function MarkdownRenderer({ children }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkFontSize]} components={components}>
      {children}
    </ReactMarkdown>
  );
}
