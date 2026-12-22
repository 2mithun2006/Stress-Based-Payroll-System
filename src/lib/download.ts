/** Saves text as a file. */
export function download(name: string, text: string, type: 'text/csv' | 'application/json') {
  // The mark at the front tells Excel that a CSV file is UTF-8.
  const content = type === 'text/csv' ? `\uFEFF${text}` : text
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
