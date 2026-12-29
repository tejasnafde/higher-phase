// electron-builder calls this when the packages are made. A Mac app is one
// thing in the zip, so the notes for testers are laid beside it.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export default function addNotes({ artifactPaths }) {
  const folder = mkdtempSync(path.join(tmpdir(), 'higher-phase-'));
  const notes = path.join(folder, 'READ ME FIRST.txt');
  copyFileSync(path.join(import.meta.dirname, 'notes-mac.txt'), notes);
  for (const zip of artifactPaths.filter((p) => /-mac-.*\.zip$/.test(p))) execFileSync('zip', ['-q', '-j', zip, notes]);
  rmSync(folder, { recursive: true });
  // Made for an updater, which this game does not have.
  for (const file of artifactPaths.filter((p) => p.endsWith('.blockmap'))) rmSync(file);
  return [];
}
