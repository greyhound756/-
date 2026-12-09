import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { GameState } from '@/engine';
import { parseSave } from './saves';

/** Write the save to a JSON file and open the system share sheet. */
export async function exportSave(state: GameState): Promise<void> {
  const agency = state.agencies[state.playerAgencyId];
  const safe = agency.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const name = `hockey-agent-${safe}-${state.date.season}-w${state.date.week}.json`;
  const json = JSON.stringify(state);
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: name, UTI: 'public.json' });
}

/** Let the user pick a JSON save file and parse it. Returns null if cancelled. */
export async function importSave(): Promise<GameState | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return parseSave(text);
}
