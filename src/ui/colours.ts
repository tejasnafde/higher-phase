// The inks and papers of the interface. ui.css declares the same values; a test
// keeps the two equal and checks every pair of ink and ground for contrast.
// Lamp yellow is one thing everywhere: hours that are people's own.
export const COLOURS = {
  paper: '#d8d8d0', shade: '#c6c7be', ink: '#11161c', soft: '#43484c', red: '#a3121a', night: '#11161c', chalk: '#e6e5dc', dust: '#a6aaa8', lamp: '#f2b544', sound: '#28603d',
  key: '#f4f2ea', slate: '#2f3b45',
} as const;
type Name = keyof typeof COLOURS;
/** Text colour, ground, and where the pair is used. */
export const PAIRS: [Name, Name, string][] = [
  ['ink', 'paper', 'tables'], ['ink', 'shade', 'dock and panels'], ['soft', 'paper', 'notes'], ['soft', 'shade', 'notes in the dock'],
  ['red', 'paper', 'compulsory and broken'], ['red', 'shade', 'broken, in the dock'], ['chalk', 'red', 'compulsory stamp'],
  ['paper', 'ink', 'focus'], ['chalk', 'night', 'head and foot'], ['dust', 'night', 'notes in the head'], ['ink', 'lamp', 'hours of one\'s own'],
  ['sound', 'paper', 'the word beside a ghost that fits'], ['chalk', 'sound', 'the mark of a sound ghost'],
  ['ink', 'key', 'a plate on paper'], ['soft', 'key', 'units on a plate'], ['red', 'key', 'trouble on a plate'], ['chalk', 'slate', 'a plate on the night bar'], ['dust', 'slate', 'units on it'],
];
