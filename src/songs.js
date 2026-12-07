// Public-domain carols (plus one original lullaby written for this scene),
// transcribed as melody + chord charts and arranged live by audio.js.
// Melody tokens are NOTE:BEATS; bars are separated by | for readability.
// Chord tokens are SYMBOL or SYMBOL:BEATS.

export const SONGS = [
  {
    title: 'Silent Night',
    credit: 'Franz Xaver Gruber, 1818 · public domain',
    bpm: 84, bpb: 3, pickup: 0,
    melody: `G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 |
      A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3 |
      D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1.5 G4:.5 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | C4:3`,
    chords: 'C|C|C|C|G7|G7|C|C|F|F|C|C|F|F|C|C|G7|G7|C|C|C|G7|C|C',
    passes: [
      { voice: 'piano', oct: 0, acc: 'arp', pad: true },
      { voice: 'box', oct: 1, acc: 'arp', pad: true, bells: true },
      { voice: 'piano', oct: 0, acc: 'block', pad: true, vel: 0.62 },
    ],
  },
  {
    title: 'Snowfall Lullaby',
    credit: 'Original, written for this scene · free to use',
    bpm: 78, bpb: 3, pickup: 0,
    melody: `A4:2 C5:1 | D5:2 A4:1 | Bb4:1.5 A4:.5 G4:1 | G4:3 | A4:2 C5:1 | E5:2 C5:1 | D5:1.5 C5:.5 Bb4:1 | C5:3 |
      D5:2 F5:1 | D5:1.5 C5:.5 Bb4:1 | A4:2 C5:1 | G4:3 | F4:1 G4:1 A4:1 | Bb4:1.5 A4:.5 G4:1 | F4:3 | F4:3`,
    chords: 'F|Dm|Bb|C|F|Am|Bb|C|Dm|Bb|F|C|Bb|C7|F|F',
    passes: [
      { voice: 'box', oct: 1, acc: 'arp', pad: true },
      { voice: 'piano', oct: 0, acc: 'arp', pad: true, bells: true },
      { voice: 'box', oct: 1, acc: 'block', pad: true, vel: 0.7 },
    ],
  },
  {
    title: 'Jingle Bells',
    credit: 'James Lord Pierpont, 1857 · public domain',
    bpm: 100, bpb: 4, pickup: 0,
    melody: `D4:1 B4:1 A4:1 G4:1 | D4:3 D4:.5 D4:.5 | D4:1 B4:1 A4:1 G4:1 | E4:4 | E4:1 C5:1 B4:1 A4:1 | F#4:4 | D5:1 D5:1 C5:1 A4:1 | B4:4 |
      D4:1 B4:1 A4:1 G4:1 | D4:4 | D4:1 B4:1 A4:1 G4:1 | E4:3 E4:1 | E4:1 C5:1 B4:1 A4:1 | D5:1 D5:1 D5:1 D5:1 | E5:1 D5:1 C5:1 A4:1 | G4:4 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 | C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 | C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4`,
    chords: 'G|G|G|C|Am|D7|D7|G|G|G|G|C|Am|D7|D7|G|G|G|G|G|C|G|A7|D7|G|G|G|G|C|G|D7|G',
    passes: [
      { voice: 'box', oct: 1, acc: 'block', sleigh: true },
      { voice: 'piano', oct: 0, acc: 'arp', pad: true, sleigh: true },
    ],
  },
  {
    title: 'Greensleeves',
    credit: 'English traditional, 16th century · public domain',
    bpm: 92, bpb: 3, pickup: 1,
    melody: `A4:1 | C5:2 D5:1 | E5:1.5 F5:.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:.5 B4:1 | C5:2 A4:1 | A4:1.5 G#4:.5 A4:1 | B4:2 G#4:1 | E4:2 A4:1 |
      C5:2 D5:1 | E5:1.5 F5:.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:.5 B4:1 | C5:1.5 B4:.5 A4:1 | G#4:1.5 F#4:.5 G#4:1 | A4:3 |
      G5:3 | G5:1.5 F#5:.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:.5 B4:1 | C5:2 A4:1 | A4:1.5 G#4:.5 A4:1 | B4:2 G#4:1 | E4:3 |
      G5:3 | G5:1.5 F#5:.5 E5:1 | D5:2 B4:1 | G4:1.5 A4:.5 B4:1 | C5:1.5 B4:.5 A4:1 | G#4:1.5 F#4:.5 G#4:1 | A4:3`,
    chords: 'Am|C|G|Em|Am|F|E|E|Am|C|G|Em|Am|E|Am|C|G|G|Em|Am|F|E|E|C|G|G|Em|Am|E|Am',
    passes: [
      { voice: 'piano', oct: 0, acc: 'arp', pad: true },
      { voice: 'box', oct: 0, acc: 'arp', pad: true, bells: true },
    ],
  },
  {
    title: 'Deck the Halls',
    credit: 'Welsh traditional · public domain',
    bpm: 96, bpb: 4, pickup: 0, oct: 1,
    melody: `G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4:1 B3:1 C4:2 |
      G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4:1 B3:1 C4:2 |
      D4:1.5 E4:.5 F4:1 D4:1 | E4:1.5 F4:.5 G4:1 D4:1 | E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 | B4:1 A4:1 G4:2 |
      G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4:1 D4:1 C4:2`,
    chords: 'C|C|G7:2 C:2|G7:2 C:2|C|C|G7:2 C:2|G7:2 C:2|G7|C:2 G:2|D7:2 G:2|D7:2 G:2|C|C|F:2 C:2|G7:2 C:2',
    passes: [
      { voice: 'piano', oct: -1, acc: 'arp', pad: true },
      { voice: 'box', oct: 0, acc: 'block', bells: true },
    ],
  },
  {
    title: 'Good King Wenceslas',
    credit: 'Tune from Piae Cantiones, 1582 · public domain',
    bpm: 88, bpb: 4, pickup: 0,
    melody: `G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D5:1 C5:1 B4:1 A4:1 | B4:1 A4:1 G4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D4:1 D4:1 E4:1 F#4:1 | G4:1 G4:1 A4:2 | D5:1 C5:1 B4:1 A4:1 | G4:2 C5:2 | G4:4`,
    chords: 'G|G:2 D:2|C:2 D:2|G|G|G:2 D:2|C:2 D:2|G|G:2 D:2|G|C:2 D:2|G|D|G:2 D:2|G:2 D:2|Em:2 C:2|G',
    passes: [
      { voice: 'piano', oct: 0, acc: 'arp', pad: true },
      { voice: 'box', oct: 1, acc: 'arp', pad: true, bells: true },
    ],
  },
  {
    title: 'We Wish You a Merry Christmas',
    credit: 'English traditional · public domain',
    bpm: 108, bpb: 3, pickup: 1,
    melody: `D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 |
      G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3`,
    chords: 'G|C|A7|D|B7|Em|C:1 D7:2|G|G|D|Em|D|G|D|C:1 D7:2|G',
    passes: [
      { voice: 'box', oct: 1, acc: 'waltz' },
      { voice: 'piano', oct: 0, acc: 'arp', pad: true, bells: true },
    ],
  },
];
