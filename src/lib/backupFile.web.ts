/** Web: the backup downloads as a file, and restoring opens the browser's file chooser. */
export async function saveBackupFile(name: string, text: string): Promise<'shared' | 'unavailable'> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'shared';
}

export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    let settled = false;
    const done = (v: string | null) => { if (!settled) { settled = true; input.remove(); resolve(v); } };
    input.onchange = async () => { const f = input.files?.[0]; done(f ? await f.text() : null); };
    input.addEventListener('cancel', () => done(null));
    document.body.appendChild(input);
    input.click();
  });
}
