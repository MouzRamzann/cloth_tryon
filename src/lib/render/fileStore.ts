/**
 * Where rendered images live on the device: <documents>/lookbooks/…
 * Wrapped behind a tiny interface so the render providers can be tested without a file system.
 */
import { Directory, File, Paths } from 'expo-file-system';

export type ImageStore = {
  /** Writes PNG bytes at a relative path and returns a `file://` URI. */
  write(relPath: string, bytes: Uint8Array): Promise<string>;
  /** URI of an existing file, or null. */
  existing(relPath: string): string | null;
  /** Deletes a file by URI if it lives in the store. */
  remove(uri: string): void;
};

const ROOT = 'lookbooks';

function dirFor(relPath: string): Directory {
  const parts = relPath.split('/').slice(0, -1);
  const dir = new Directory(Paths.document, ROOT, ...parts);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export const deviceImageStore: ImageStore = {
  async write(relPath, bytes) {
    const dir = dirFor(relPath);
    const file = new File(dir, relPath.split('/').at(-1)!);
    if (file.exists) file.delete();
    file.create();
    await file.write(bytes);
    return file.uri;
  },
  existing(relPath) {
    const file = new File(Paths.document, ROOT, relPath);
    return file.exists ? file.uri : null;
  },
  remove(uri) {
    const file = new File(uri);
    if (file.uri.includes(`/${ROOT}/`) && file.exists) file.delete();
  },
};
