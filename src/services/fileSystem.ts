import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

const isNative = Capacitor.isNativePlatform();

export async function readFile(path: string): Promise<string> {
  if (isNative) {
    const result = await Filesystem.readFile({
      path,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    return result.data as string;
  }
  // Web: localStorage fallback
  return localStorage.getItem(`yanghuo:file:${path}`) || '';
}

export async function writeFile(path: string, data: string): Promise<void> {
  if (isNative) {
    await Filesystem.writeFile({
      path,
      data,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } else {
    localStorage.setItem(`yanghuo:file:${path}`, data);
  }
}

export async function deleteFile(path: string): Promise<void> {
  if (isNative) {
    await Filesystem.deleteFile({
      path,
      directory: Directory.Data,
    });
  } else {
    localStorage.removeItem(`yanghuo:file:${path}`);
  }
}

export async function fileExists(path: string): Promise<boolean> {
  if (isNative) {
    try {
      await Filesystem.stat({ path, directory: Directory.Data });
      return true;
    } catch {
      return false;
    }
  } else {
    return localStorage.getItem(`yanghuo:file:${path}`) !== null;
  }
}

export async function listDir(path: string): Promise<string[]> {
  if (isNative) {
    try {
      const result = await Filesystem.readdir({
        path,
        directory: Directory.Data,
      });
      return result.files.map(f => f.name);
    } catch {
      return [];
    }
  } else {
    const prefix = `yanghuo:file:${path}/`;
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) {
        keys.push(key.slice(prefix.length));
      }
    }
    return keys;
  }
}