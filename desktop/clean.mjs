// Takes out of a text what could say who somebody is or where a machine stands: addresses, rooms, folders, and the
// words it is told to hide. The shell's log and the monitor of the page (src/monitor) both go through it.

/** A script keeps its name and its line, or no error could be read. Any other address goes as a whole, and with it a room's code. */
const shortened = (url) => {
  const script = /^[a-z:]+:\/\/[^/]*(\/[\w./@-]*\.(?:m?[jt]s|css|html|wasm))(?:\?[^:]*)?((?::\d+){0,2})/.exec(url);
  return script ? script[1] + script[2] : '<address>';
};

const RULES = [
  [/\b(?:blob:)?(?:https?|wss?):\/\/[^\s'"()<>]*/g, shortened],
  [/\b(?:stun|turn)s?:[^\s'"()<>]+/g, '<address>'],
  // A browser quotes what it could not read, and that may be a save with names in it.
  [/(?:\.{3})?"[^\n]*"(?:\.{3})? is not valid JSON/g, '<text> is not valid JSON'],
  // Also where the shell has already put <folder> or <user> (stripPaths in report.mjs): the folders below it go too.
  [/(?:<folder>|(?:\b[A-Za-z]:)?[\\/](?:Users|home)[\\/](?:<user>|[^\\/:*?"'<>|\n]+))(?:[\\/][^\\/:*?"'<>|\n]+)*[\\/]/g, '<folder>/'],
  [/([\\/](?:Users|home)[\\/])[^\\/\s"'<]+/g, '$1<user>'],
  [/(?:\b[A-Za-z]:[\\/](?![\\/])|(?<![\w.>])\/(?:Users|home|Volumes|private|var|tmp|root)\/)(?:[^\\/:*?"'<>|\s]+[\\/])*/g, '<folder>/'],
  [/(?<![\w.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])(?::\d+)?/g, '<address>'],
  [/(?<![\w:])(?:[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){3,7}|[0-9a-f]{0,4}::[0-9a-f:]+)(?![\w:])/gi, '<address>'],
  [/\b[\w-]+\.local\b/g, '<address>'],
];

/** `hide`: names of players, room codes and the like. Each goes wherever it stands as a word of its own. */
export function clean(text, hide = []) {
  let out = String(text);
  for (const [what, instead] of RULES) out = out.replace(what, instead);
  // The longest first, or a short name would break up a longer one that holds it.
  for (const word of [...new Set(hide)].filter((w) => w.trim() !== '').sort((a, b) => b.length - a.length)) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'giu'), '<hidden>');
  }
  return out;
}
