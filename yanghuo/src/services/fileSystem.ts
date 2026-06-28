// File system service — uses Tauri fs on native, localStorage on web
// Wrapped to use platform abstraction layer

import { readFile, writeFile, deleteFile } from './platform';

export async function readTextFile(path: string): Promise<string> {
  return readFile(path);
}

export async function writeTextFile(path: string, data: string): Promise<void> {
  await writeFile(path, data);
}

export async function removeFile(path: string): Promise<void> {
  await deleteFile(path);
}
