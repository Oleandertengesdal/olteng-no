/**
 * Interface text for the chess section. Kept here rather than in
 * locales/*.json because most of it is long-form documentation that reads
 * better next to its translation than split across two files.
 */
import { useI18n } from 'vue-i18n'
import type { Bilingual } from './progress'

export function useTx() {
  const { locale } = useI18n()
  const tx = (text: Bilingual) => (locale.value === 'en' ? text.en : text.nb)
  const lang = () => (locale.value === 'en' ? 'en' : 'nb') as 'en' | 'nb'
  return { tx, lang, locale }
}

export const ui = {
  eyebrow: { en: 'Chess engine · in progress', nb: 'Sjakkmotor · under arbeid' },
  tagline: {
    en: 'A chess engine I am writing from scratch in C++ — on its way from hand-written rules to a neural network it trains itself, with every step measured.',
    nb: 'En sjakkmotor jeg skriver fra bunnen av i C++ — på vei fra håndskrevne regler til et nevralt nettverk den trener selv, med hvert steg målt.',
  },
  tabs: {
    overview: { en: 'Overview', nb: 'Oversikt' },
    play: { en: 'Play', nb: 'Spill' },
    docs: { en: 'How it works', nb: 'Slik virker den' },
    progress: { en: 'Progress', nb: 'Fremgang' },
  },
  sectionLabel: { en: 'Chess engine sections', nb: 'Deler av sjakkmotoren' },
  github: { en: 'Source on GitHub', nb: 'Kildekoden på GitHub' },

  play: {
    youPlay: { en: 'You play', nb: 'Du spiller' },
    white: { en: 'White', nb: 'Hvit' },
    black: { en: 'Black', nb: 'Svart' },
    level: { en: 'Engine strength', nb: 'Motorstyrke' },
    newGame: { en: 'New game', nb: 'Nytt parti' },
    undo: { en: 'Take back', nb: 'Ta tilbake' },
    flip: { en: 'Flip board', nb: 'Snu brettet' },
    copyPgn: { en: 'Copy PGN', nb: 'Kopier PGN' },
    copied: { en: 'Copied', nb: 'Kopiert' },
    moves: { en: 'Moves', nb: 'Trekk' },
    noMoves: { en: 'No moves yet. White starts.', nb: 'Ingen trekk ennå. Hvit begynner.' },
    yourMove: { en: 'Your move', nb: 'Ditt trekk' },
    engineThinking: { en: 'olteng is thinking…', nb: 'olteng tenker …' },
    loading: { en: 'Loading engine…', nb: 'Laster motoren …' },
    showLine: { en: 'Show the engine’s line', nb: 'Vis motorens plan' },
    depth: { en: 'Depth', nb: 'Dybde' },
    nodes: { en: 'Positions', nb: 'Stillinger' },
    speed: { en: 'Speed', nb: 'Fart' },
    perSecond: { en: '/s', nb: '/s' },
    line: { en: 'Expected line', nb: 'Forventet fortsettelse' },
    eval: { en: 'Evaluation', nb: 'Vurdering' },
    evalHint: {
      en: 'From White’s side, in pawns. Updated every time olteng searches.',
      nb: 'Sett fra hvit, i bønder. Oppdateres hver gang olteng søker.',
    },
    runsLocally: {
      en: 'The engine runs in your browser as WebAssembly, in a background thread. Nothing is sent to a server.',
      nb: 'Motoren kjører i nettleseren din som WebAssembly, i en egen tråd. Ingenting sendes til en server.',
    },
    missingTitle: { en: 'The engine is not deployed yet', nb: 'Motoren er ikke lagt ut ennå' },
    missingBody: {
      en: 'The board still works — you can play both sides and every rule is enforced — but there is no opponent to play against until the WebAssembly build is copied in.',
      nb: 'Brettet virker likevel — du kan spille begge sider, og alle regler håndheves — men det er ingen motstander før WebAssembly-bygget er kopiert inn.',
    },
    errorTitle: { en: 'The engine failed to start', nb: 'Motoren klarte ikke å starte' },
    twoPlayer: { en: 'Playing both sides', nb: 'Du spiller begge sider' },
    result: {
      checkmateWin: { en: 'Checkmate — you won.', nb: 'Sjakkmatt — du vant.' },
      checkmateLoss: { en: 'Checkmate — olteng won.', nb: 'Sjakkmatt — olteng vant.' },
      checkmate: { en: 'Checkmate.', nb: 'Sjakkmatt.' },
      stalemate: { en: 'Stalemate — draw.', nb: 'Patt — remis.' },
      repetition: { en: 'Threefold repetition — draw.', nb: 'Tredobbel gjentakelse — remis.' },
      material: { en: 'Insufficient material — draw.', nb: 'Ikke nok materiell — remis.' },
      fifty: { en: 'Fifty-move rule — draw.', nb: 'Femti-trekksregelen — remis.' },
    },
    levels: [
      {
        id: 'd2',
        depth: 2,
        label: { en: 'Casual', nb: 'Lett' },
        hint: { en: 'depth 2', nb: 'dybde 2' },
      },
      {
        id: 'd4',
        depth: 4,
        label: { en: 'Club', nb: 'Klubb' },
        hint: { en: 'depth 4', nb: 'dybde 4' },
      },
      {
        id: 't1',
        movetime: 1000,
        label: { en: 'Full', nb: 'Full' },
        hint: { en: '1 s per move', nb: '1 s per trekk' },
      },
      {
        id: 't3',
        movetime: 3000,
        label: { en: 'Slow', nb: 'Lang' },
        hint: { en: '3 s per move', nb: '3 s per trekk' },
      },
    ],
  },
} as const
