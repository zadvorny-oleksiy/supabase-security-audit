import { marked } from 'marked'

export function Markdown({ text }: { text: string }) {
  return (
    <div
      className="prose-sm space-y-2 [&_a]:text-indigo-600 [&_a]:underline [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: marked.parse(text, { async: false }) }}
    />
  )
}
