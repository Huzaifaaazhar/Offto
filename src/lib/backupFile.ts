import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

/** Hands the backup to the system share sheet, where the traveller picks Google Drive, Files, iCloud, email… */
export async function saveBackupFile(name: string, text: string): Promise<'shared' | 'unavailable'> {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(text);
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Save your Offto backup', UTI: 'public.json' });
  return 'shared';
}

/** Lets the traveller pick a backup file and returns its text. */
export async function pickBackupFile(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  return await new File(res.assets[0].uri).text();
}
