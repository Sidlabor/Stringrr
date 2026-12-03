/* Struna – knihovna vážné hudby (volná díla, zjednodušená témata v 1. poloze kytary) */
(() => {
  'use strict';
  const D = window.STRUNA;
  const pieces = [
    { id: 'k10', composer: 'W. A. Mozart', title: 'Petite Pièce C dur', kind: 'notes', bpm: 120, sig: 2, level: 2,
      keys: 'mozart petite piece petit kousek mala skladba c dur',
      seq: 'r:1.5 1/3:.5 | 1/0:.5+5/3:1 2/1:.5 2/0:.5+4/0:1 2/3:.5 | 2/1:.5+4/2:1.5 3/0:1 3/0:.5+4/2:.5 | 3/2:.5+4/3:.5 3/2:.5+4/3:.5 2/0:.5+4/0:.5 2/0:.5+4/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 3/0:.5+4/2:.5 | 3/2:.5+4/3:.5 3/2:.5+4/3:.5 2/0:.5+4/0:.5 2/0:.5+4/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 1/0:.5+5/3:.5 | 2/3:.5+5/2:1 3/0:.5 4/4:.5+5/0:1 2/1:.5 | 2/0:.5+6/3:1.5 3/0:1 3/0:.5+5/2:.5 | 3/2:.5+5/3:1 3/1:.5 3/2:.5+4/0:1 2/0:.5 | 3/0:1.5+4/2:1.5 3/0:.5+5/2:.5 | 3/2:.25+5/3:1.5 3/1:.25 3/2:.25 3/1:.25 3/2:.5 2/0:.5+4/0:.5 | 3/0:1+6/3:1 1/3:1 | 1/0:.5+5/3:1 2/1:.5 2/0:.5+4/0:1 2/3:.5 | 2/1:.5+4/2:1.5 3/0:1 3/0:.5+4/2:.5 | 3/2:.5+4/3:.5 3/2:.5+4/3:.5 2/0:.5+4/0:.5 2/0:.5+4/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 3/0:.5+4/2:.5 | 3/2:.5+4/3:.5 3/2:.5+4/3:.5 2/0:.5+4/0:.5 2/0:.5+4/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 1/0:.5+5/3:.5 | 2/3:.5+5/2:1 3/0:.5 4/4:.5+5/0:1 2/1:.5 | 2/0:.5+6/3:1.5 3/0:1 3/0:.5+5/2:.5 | 3/2:.5+5/3:1 3/1:.5 3/2:.5+4/0:1 2/0:.5 | 3/0:1.5+4/2:1.5 3/0:.5+5/2:.5 | 3/2:.25+5/3:1.5 3/1:.25 3/2:.25 3/1:.25 3/2:.5 2/0:.5+4/0:.5 | 3/0:1+6/3:1 1/3:1 | 1/3:.5 2/5:.5 2/5:.5 2/2:.5 | 2/2:1+5/0:2 3/0:.5 3/2:.5 | 2/3:.5+4/3:1 3/2:.5 1/0:.5+5/4:1 3/2:.5 | 1/1:1.5+4/0:2 1/1:.5 | 1/1:.5 2/3:.5 2/3:.5 2/0:.5 | 2/0:1+6/3:2 4/3:.5 3/0:.5 | 2/1:.5+4/2:1 3/0:.5 2/3:.5+5/2:1 3/0:.5 | 1/0:1.5+5/3:2 1/3:.5 | 1/0:.5+5/3:1 2/1:.5 2/0:.5+4/0:1 2/3:.5 | 2/1:.5+4/2:1.5 3/0:1 3/0:.5+4/2:.5 | 3/2:.5+4/3:1 3/2:.5 2/0:.5+4/0:1 2/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 3/0:.5+4/2:.5 | 3/2:.5+4/3:1 3/2:.5 2/0:.5+4/0:1 2/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 2/1:.5+4/2:.5 | 2/3:.5+4/3:1 2/2:.5 2/3:.5+3/0:1 1/0:.5 | 2/1:1.5+3/2:1.5 2/1:.5+4/2:.5 | 2/3:.25+4/3:1.5 2/2:.25 2/3:.25 2/2:.25 2/3:.5 1/0:.5+3/0:.5 | 2/1:1+5/3:1 1/3:1 | 1/3:.5 2/5:.5 2/5:.5 2/2:.5 | 2/2:1+5/0:2 3/0:.5 3/2:.5 | 2/3:.5+4/3:1 3/2:.5 1/0:.5+5/4:1 3/2:.5 | 1/1:1.5+4/0:2 1/1:.5 | 1/1:.5 2/3:.5 2/3:.5 2/0:.5 | 2/0:1+6/3:2 4/3:.5 3/0:.5 | 2/1:.5+4/2:1 3/0:.5 2/3:.5+5/2:1 3/0:.5 | 1/0:1.5+5/3:2 1/3:.5 | 1/0:.5+5/3:1 2/1:.5 2/0:.5+4/0:1 2/3:.5 | 2/1:.5+4/2:1.5 3/0:1 3/0:.5+4/2:.5 | 3/2:.5+4/3:1 3/2:.5 2/0:.5+4/0:1 2/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 3/0:.5+4/2:.5 | 3/2:.5+4/3:1 3/2:.5 2/0:.5+4/0:1 2/0:.5 | 2/1:1.5+4/2:1.5+5/3:1.5 2/1:.5+4/2:.5 | 2/3:.5+4/3:1 2/2:.5 2/3:.5+3/0:1 1/0:.5 | 2/1:1.5+3/2:1.5 2/1:.5+4/2:.5 | 2/3:.25+4/3:1.5 2/2:.25 2/3:.25 2/2:.25 2/3:.5 1/0:.5+3/0:.5 | 2/1:1+5/3:1 r:1',
      tip: 'Melodie i basy podle tabulatury (classclef.com), s opakováním. Spojené tóny brnkni najednou – palec bas, prsty melodii. Tempo je originální (120) – zpomal si ho dole v přehrávači.' },
    { id: 'k1', composer: 'W. A. Mozart', title: 'Malá noční hudba (téma)', kind: 'notes', bpm: 90, sig: 4, level: 2,
      keys: 'mozart eine kleine nachtmusik serenada mala nocni hudba',
      seq: 'G3 r:.5 D3:.5 G3 r:.5 D3:.5 G3:.5 D3:.5 G3:.5 B3:.5 D4:2 C4 r:.5 A3:.5 C4 r:.5 A3:.5 C4:.5 A3:.5 F#3:.5 A3:.5 D3:2',
      tip: 'Slavný začátek serenády. Krátké tóny hraj ostře, pauzy dodrž.' },
    { id: 'k2', composer: 'W. A. Mozart', title: 'Turecký pochod (začátek)', kind: 'notes', bpm: 56, sig: 2, level: 3,
      keys: 'mozart rondo alla turca turecky pochod sonata',
      seq: 'B3:.25 A3:.25 G#3:.25 A3:.25 C4:.5 r:.5 D4:.25 C4:.25 B3:.25 C4:.25 E4:.5 r:.5 F4:.25 E4:.25 D#4:.25 E4:.25 B4:.25 A4:.25 G#4:.25 A4:.25 B4:.25 A4:.25 G#4:.25 A4:.25 C5:2',
      tip: 'Rychlé šestnáctiny – začni na 50 % tempa a se zapnutým „Čekat na mě“.' },
    { id: 'k3', composer: 'L. van Beethoven', title: 'Pro Elišku (Für Elise)', kind: 'notes', bpm: 120, sig: 3, level: 3,
      keys: 'beethoven fur elise pro elisku elise',
      seq: 'E4:.5 D#4:.5 E4:.5 D#4:.5 E4:.5 B3:.5 D4:.5 C4:.5 A3 r:.5 C3:.5 E3:.5 A3:.5 B3 r:.5 E3:.5 G#3:.5 B3:.5 C4 r:.5 E3:.5 E4:.5 D#4:.5 E4:.5 D#4:.5 E4:.5 B3:.5 D4:.5 C4:.5 A3 r:.5 C3:.5 E3:.5 A3:.5 B3 r:.5 E3:.5 C4:.5 B3:.5 A3:2',
      tip: 'Střídání E a D# je jen 1. a 4. pražec na struně D – drž ruku na místě.' },
    { id: 'k4', composer: 'Ch. Petzold (dříve J. S. Bach)', title: 'Menuet G dur', kind: 'notes', bpm: 100, sig: 3, level: 2,
      keys: 'bach petzold menuet minuet g dur anna magdalena',
      seq: 'D4 G3:.5 A3:.5 B3:.5 C4:.5 D4 G3 G3 E4 C4:.5 D4:.5 E4:.5 F#4:.5 G4 G3 G3 C4 D4:.5 C4:.5 B3:.5 A3:.5 B3 C4:.5 B3:.5 A3:.5 G3:.5 F#3 G3:.5 A3:.5 B3:.5 G3:.5 A3:3 D4 G3:.5 A3:.5 B3:.5 C4:.5 D4 G3 G3 E4 C4:.5 D4:.5 E4:.5 F#4:.5 G4 G3 G3 C4 D4:.5 C4:.5 B3:.5 A3:.5 B3 C4:.5 B3:.5 A3:.5 G3:.5 A3 B3:.5 A3:.5 G3:.5 F#3:.5 G3:3',
      tip: 'Ze Sešitu Anny Magdaleny Bachové. Tanec ve 3/4 – důraz na první dobu.' },
    { id: 'k5', composer: 'J. Brahms', title: 'Ukolébavka', kind: 'notes', bpm: 90, sig: 3, level: 2,
      keys: 'brahms ukolebavka wiegenlied lullaby',
      seq: 'B3:.5 B3:.5 D4:2 B3:.5 B3:.5 D4:2 B3:.5 D4:.5 G4 F#4:1.5 E4:.5 E4 D4 A3:.5 B3:.5 C4 A3 A3:.5 B3:.5 C4:2 A3:.5 C4:.5 F#4 E4 D4 F#4 G4:3',
      tip: 'Hraj jemně a nech tóny doznít.' },
    { id: 'k6', composer: 'A. Dvořák', title: 'Largo z Novosvětské', kind: 'notes', bpm: 60, sig: 4, level: 1,
      keys: 'dvorak novosvetska symfonie z noveho sveta largo goin home',
      seq: 'E4:1.5 G4:.5 G4:2 E4:1.5 D4:.5 C4:2 D4:1.5 E4:.5 G4:1.5 E4:.5 D4:4 E4:1.5 G4:.5 G4:2 E4:1.5 D4:.5 C4:2 D4:1.5 E4:.5 D4:1.5 C4:.5 C4:4',
      tip: 'Pomalá a zpěvná melodie, celá na strunách H a e.' },
    { id: 'k7', composer: 'E. Grieg', title: 'V jeskyni krále hor', kind: 'notes', bpm: 90, sig: 4, level: 2,
      keys: 'grieg peer gynt jeskyne krale hor hall of the mountain king',
      seq: 'A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4 D#4:.5 B3:.5 D#4 D4:.5 A#3:.5 D4 A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4:.5 A4:.5 G4:.5 E4:.5 C4:.5 E4:.5 G4:2',
      tip: 'Začni potichu a pomalu, pak můžeš zrychlovat.' },
    { id: 'k8', composer: 'J. Pachelbel', title: 'Kánon D dur (melodie)', kind: 'notes', bpm: 70, sig: 4, level: 1,
      keys: 'pachelbel kanon canon d dur',
      seq: 'F#4:2 E4:2 D4:2 C#4:2 B3:2 A3:2 B3:2 C#4:2 D4 C#4 B3 A3 G3 F#3 G3 E3 F#4:2 E4:2 D4:2 C#4:2 B3:2 A3:2 B3:2 C#4:2 D4:4',
      tip: 'Dlouhé tóny – drž prst na pražci, dokud tón nedozní.' },
    { id: 'k9', composer: 'anonym (16. stol.)', title: 'Greensleeves', kind: 'notes', bpm: 100, sig: 3, level: 2,
      keys: 'greensleeves anglicka lidova renesance',
      seq: 'A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:2 A3 A3:1.5 G#3:.5 A3 B3:2 G#3 E3:2 A3 C4:2 D4 E4:1.5 F4:.5 E4 D4:2 B3 G3:1.5 A3:.5 B3 C4:1.5 B3:.5 A3 G#3:1.5 F#3:.5 G#3 A3:3',
      tip: 'Renesanční píseň v a moll, 3/4.' },
  ];
  pieces.forEach(p => { p.song = true; p.classical = true; });
  D.COURSES.push({ id: 'klasika', title: 'Vážná hudba – témata', desc: 'Krátká známá témata. Celé skladby najdeš v Písních.', lessons: pieces });
})();
