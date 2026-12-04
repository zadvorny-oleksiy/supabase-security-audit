import DOMPurify from 'dompurify'
import { marked } from 'marked'

// Notes can come from outside visitors (payment notes), so the HTML that marked produces
// is sanitised before it reaches the DOM: no scripts, event handlers or javascript: URLs.
export function Markdown({ text }: { text: string }) {
  const html = DOMPurify.sanitize(marked.parse(text, { async: false }))
  return (
    <div
      className="prose-sm space-y-2 [&_a]:text-indigo-600 [&_a]:underline [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
