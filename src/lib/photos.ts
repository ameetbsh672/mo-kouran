import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { isPhotoName, newId, type Photos, type State } from './power';

const MAX_WIDTH = 1280;
export const photosSupported = true;
const folder = () => new Directory(Paths.document, 'readings');
const fileFor = (name: string) => new File(folder(), name);
export const photoUri = (name: string) => fileFor(name).uri;

/** A temporary uri, or null when the user cancels or refuses the camera. */
export async function takePhoto(from: 'camera' | 'library'): Promise<string | null | 'refused'> {
  const options = { mediaTypes: ['images'], quality: 0.8 } satisfies ImagePicker.ImagePickerOptions;
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'refused';
  const result = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return result.canceled ? null : result.assets[0].uri;
}

/** Keeps a copy small enough for a backup and a PDF, with the numbers still readable. Returns its file name. */
export async function keepPhoto(uri: string) {
  folder().create({ intermediates: true, idempotent: true });
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const image = original.width > MAX_WIDTH ? await ImageManipulator.manipulate(original).resize({ width: MAX_WIDTH }).renderAsync() : original;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  const name = `${newId()}.jpg`;
  await new File(saved.uri).move(fileFor(name));
  return name;
}

export function deletePhoto(name: string | null) {
  if (!name) return;
  const file = fileFor(name);
  if (file.exists) file.delete();
}

/** Removes photos no reading uses. Run at launch, before anything can be adding one. */
export function prunePhotos(s: State | null) {
  const used = new Set(s?.readings.map((p) => p.photo));
  if (!folder().exists) return;
  for (const file of folder().list()) if (!used.has(file.name)) file.delete();
}

export async function readPhotos(s: State): Promise<Photos> {
  const photos: Photos = {};
  for (const { photo } of s.readings) {
    if (photo && fileFor(photo).exists) photos[photo] = await fileFor(photo).base64();
  }
  return photos;
}

export async function writePhotos(photos: Photos) {
  folder().create({ intermediates: true, idempotent: true });
  for (const [name, body] of Object.entries(photos)) {
    if (!isPhotoName(name)) continue;
    const file = fileFor(name);
    file.create({ overwrite: true });
    await file.write(body, { encoding: 'base64' });
  }
}
