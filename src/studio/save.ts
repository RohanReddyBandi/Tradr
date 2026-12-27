// Saves a file into the project's social/ folder while a studio script is
// running, or downloads it the usual way if the page was opened without one.
export async function save(name: string, blob: Blob): Promise<'folder' | 'download'> {
  const response = await fetch(`/__save?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'x-studio': '1' }, body: blob }).catch(() => null)
  if (response?.ok && (await response.text()) === 'Saved') return 'folder'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  return 'download'
}
