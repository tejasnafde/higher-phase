// The inks and papers of the interface. ui.css declares the same values; a test
// keeps the two equal and checks every pair of ink and ground for contrast.
export const COLOURS = {
  paper: '#d8d8d0', shade: '#c6c7be', ink: '#11161c', soft: '#43484c', red: '#a3121a', night: '#11161c', chalk: '#e6e5dc', dust: '#a6aaa8', lamp: '#f2b544', sound: '#28603d',
} as const;
type Name = keyof typeof COLOURS;
/** Text colour, ground, and where the pair is used. */
export const PAIRS: [Name, Name, string][] = [
  ['ink', 'paper', 'tables'], ['ink', 'shade', 'dock and panels'], ['soft', 'paper', 'notes'], ['soft', 'shade', 'notes in the dock'],
  ['red', 'paper', 'compulsory and broken'], ['red', 'shade', 'broken, in the dock'], ['chalk', 'red', 'compulsory stamp'],
  ['paper', 'ink', 'focus'], ['chalk', 'night', 'head and foot'], ['dust', 'night', 'notes in the head'], ['ink', 'lamp', 'who loses a shift'],
  ['sound', 'paper', 'the word beside a ghost that fits'], ['lamp', 'night', 'a figure that falls short, in the strip'], ['chalk', 'sound', 'the mark of a sound ghost'],
];
