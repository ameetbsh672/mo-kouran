import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { Strings } from './i18n';
import { makeBackup, readBackup, readingsOf, toKey, type Meter, type State } from './power';
import { readPhotos } from './photos';
import { readingsHtml } from './report';

export async function shareReadings(t: Strings, s: State, meter: Meter) {
  const photos = await readPhotos({ ...s, readings: readingsOf(s, meter.id) });
  // A4, in points.
  const { uri } = await Print.printToFileAsync({ html: readingsHtml(t, s, meter, photos), width: 595, height: 842 });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: t.sharePdf });
}

export async function shareBackup(t: Strings, s: State) {
  const file = new File(Paths.cache, `mo-kouran-${toKey(new Date())}.json`);
  file.create({ overwrite: true });
  await file.write(makeBackup(s, await readPhotos(s)));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t.saveBackup });
}

/** null when the user closes the picker. Throws when the file is not a valid backup. */
export async function pickBackup() {
  const picked = await File.pickFileAsync({ mimeTypes: ['*/*'] });
  return picked.canceled ? null : readBackup(await picked.result.text());
}
