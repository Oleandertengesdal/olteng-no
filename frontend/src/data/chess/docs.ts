/**
 * The "How it works" page, as data. Each section is a list of blocks; the
 * view renders them in order. Keep the text true to the code in olteng-chess:
 * when something changes there, change it here, and mark plans as plans.
 */
import type { Bilingual } from './progress'

export type DocBlock =
  | { kind: 'p'; text: Bilingual }
  | { kind: 'list'; items: Bilingual[] }
  | { kind: 'code'; code: string; caption?: Bilingual }
  | {
      kind: 'figure'
      figure: 'architecture' | 'network' | 'pipeline' | 'search'
      caption: Bilingual
    }
  | { kind: 'table'; head: Bilingual[]; rows: Bilingual[][] }
  | { kind: 'formula'; tex: string; caption: Bilingual }

export interface DocSection {
  id: string
  title: Bilingual
  status: 'built' | 'planned'
  blocks: DocBlock[]
}

const same = (text: string): Bilingual => ({ en: text, nb: text })

export const docSections: DocSection[] = [
  /* ── Architecture ─────────────────────────────────────────────────── */
  {
    id: 'architecture',
    title: { en: 'One source, two programs', nb: 'Én kildekode, to programmer' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'Everything that plays chess lives in one static library, olteng_core. Two thin entry points sit on top of it: main.cpp turns it into a desktop program that reads UCI commands on standard input, and wasm_api.cpp exposes a single function, uci_command, to JavaScript. The browser therefore speaks exactly the same protocol as any chess GUI.',
          nb: 'Alt som spiller sjakk ligger i ett statisk bibliotek, olteng_core. To tynne inngangspunkter ligger oppå: main.cpp gjør det til et program for skrivebordet som leser UCI-kommandoer fra standard inn, og wasm_api.cpp gir JavaScript én eneste funksjon, uci_command. Nettleseren snakker dermed nøyaktig samme protokoll som et hvilket som helst sjakkprogram.',
        },
      },
      {
        kind: 'figure',
        figure: 'architecture',
        caption: {
          en: 'The same engine code ends up in three places: the test suite, the match runner and this page.',
          nb: 'Den samme motorkoden havner tre steder: testene, matchkjøreren og denne siden.',
        },
      },
      {
        kind: 'p',
        text: {
          en: 'UCI (Universal Chess Interface) is a plain-text protocol. The GUI says which position to look at and how long to think; the engine streams progress lines while it searches and finishes with its chosen move:',
          nb: 'UCI (Universal Chess Interface) er en ren tekstprotokoll. Programmet rundt sier hvilken stilling motoren skal se på og hvor lenge den får tenke; motoren sender fremdriftslinjer mens den søker og avslutter med trekket den velger:',
        },
      },
      {
        kind: 'code',
        code: `> position startpos moves e2e4 e7e5
> go movetime 1000
< info depth 7 score cp 2 nodes 736539 nps 6349474 time 116 pv e2e4 e7e5 b1c3 …
< info depth 8 score cp 10 nodes 4967341 nps 6201424 time 801 pv …
< bestmove g1f3`,
      },
      {
        kind: 'p',
        text: {
          en: 'CI builds both targets on every push: a debug build with AddressSanitizer and UndefinedBehaviorSanitizer runs the tests on Linux and macOS, a release build runs the full move-generation suite, and Emscripten produces engine.js and engine.wasm.',
          nb: 'CI bygger begge målene ved hver push: et debug-bygg med AddressSanitizer og UndefinedBehaviorSanitizer kjører testene på Linux og macOS, et release-bygg kjører hele testsettet for trekkgenerering, og Emscripten lager engine.js og engine.wasm.',
        },
      },
    ],
  },

  /* ── Board ────────────────────────────────────────────────────────── */
  {
    id: 'board',
    title: { en: 'The board and its moves', nb: 'Brettet og trekkene' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'The board is stored as bitboards: one 64-bit integer per piece type and colour, where bit n is set if such a piece stands on square n (a1 = 0, h8 = 63). Questions like "which squares does this knight attack that are not my own pieces?" become a table lookup and a single AND instruction.',
          nb: 'Brettet lagres som bitbrett: ett 64-bits heltall per brikketype og farge, der bit n er satt hvis en slik brikke står på felt n (a1 = 0, h8 = 63). Spørsmål som «hvilke felt angriper denne springeren som ikke er mine egne brikker?» blir et tabelloppslag og én enkelt AND-instruksjon.',
        },
      },
      {
        kind: 'list',
        items: [
          {
            en: 'A move fits in 16 bits: 6 for the from-square, 6 for the to-square, 4 for a flag (capture, castling, en passant, promotion piece).',
            nb: 'Et trekk får plass i 16 bit: 6 for fra-feltet, 6 for til-feltet, 4 for et flagg (slag, rokade, en passant, forvandlingsbrikke).',
          },
          {
            en: 'Moves are generated pseudo-legally and checked after being played: if the own king is left in check, the move is taken back and skipped. Cheaper than proving legality up front for every move.',
            nb: 'Trekk genereres pseudolovlig og kontrolleres etter at de er spilt: står egen konge i sjakk, tas trekket tilbake og hoppes over. Billigere enn å bevise lovligheten på forhånd for hvert trekk.',
          },
          {
            en: 'Each position has a Zobrist hash — 64 random bits XOR-ed together per piece, square, castling right and en passant file — updated incrementally on every move. It detects repetitions now and will index the transposition table later.',
            nb: 'Hver stilling har en Zobrist-hash — 64 tilfeldige bit XOR-et sammen per brikke, felt, rokaderett og en passant-linje — som oppdateres trinnvis ved hvert trekk. Den oppdager gjentakelser nå og skal brukes som nøkkel i transposisjonstabellen senere.',
          },
          {
            en: 'Sliding pieces (bishop, rook, queen) use ray tables for now. Magic bitboards, a faster lookup, are on the roadmap.',
            nb: 'Langtrekkende brikker (løper, tårn, dronning) bruker stråletabeller foreløpig. Magiske bitbrett, et raskere oppslag, står i veikartet.',
          },
        ],
      },
      {
        kind: 'p',
        text: {
          en: 'Move generation is verified with perft: count every position reachable to a given depth and compare with numbers the chess-programming community has agreed on for years. One missing en passant edge case shows up as a wrong count. The tests also check that every move can be unmade back to the exact same position and hash.',
          nb: 'Trekkgenereringen kontrolleres med perft: tell alle stillinger som kan nås til en gitt dybde, og sammenlign med tall sjakkprogrammeringsmiljøet har vært enige om i årevis. Ett glemt spesialtilfelle i en passant gir feil tall. Testene sjekker også at hvert trekk kan angres tilbake til nøyaktig samme stilling og hash.',
        },
      },
      {
        kind: 'table',
        head: [
          { en: 'Position', nb: 'Stilling' },
          { en: 'Depth', nb: 'Dybde' },
          { en: 'Positions', nb: 'Stillinger' },
        ],
        rows: [
          [{ en: 'Start position', nb: 'Startstillingen' }, same('6'), same('119 060 324')],
          [same('Kiwipete'), same('4'), same('4 085 603')],
          [same('Position 3'), same('6'), same('11 030 083')],
          [same('Position 5'), same('4'), same('2 103 487')],
        ],
      },
    ],
  },

  /* ── Search ───────────────────────────────────────────────────────── */
  {
    id: 'search',
    title: { en: 'Search', nb: 'Søk' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'The engine looks ahead by building a tree: every legal move, every reply to it, every reply to that, and so on. Chess has around 35 legal moves per position, so the tree explodes — six moves deep is already about two billion leaves. Searching it well is mostly about not searching most of it.',
          nb: 'Motoren ser framover ved å bygge et tre: hvert lovlige trekk, hvert svar på det, hvert svar på det igjen, og så videre. Sjakk har rundt 35 lovlige trekk per stilling, så treet eksploderer — seks trekk dypt er allerede rundt to milliarder blader. Å søke godt handler mest om å la være å søke det meste av det.',
        },
      },
      {
        kind: 'figure',
        figure: 'search',
        caption: {
          en: 'Alpha-beta: once one reply refutes a move, the remaining replies to it never need to be looked at.',
          nb: 'Alfa-beta: så snart ett svar tilbakeviser et trekk, trenger ingen av de andre svarene på det å bli sett på.',
        },
      },
      {
        kind: 'list',
        items: [
          {
            en: 'Negamax with alpha-beta pruning. Each node keeps a window of scores still worth knowing about; a move that proves the opponent would never allow this line ends the search of that node immediately.',
            nb: 'Negamax med alfa-beta-beskjæring. Hver node holder et vindu av scorer det fortsatt er verdt å vite om; et trekk som viser at motstanderen aldri ville tillatt denne linjen, avslutter søket i den noden med en gang.',
          },
          {
            en: 'Iterative deepening: search to depth 1, then 2, then 3… Each finished depth is a valid answer if time runs out, and its best line is searched first in the next, which makes alpha-beta cut far more.',
            nb: 'Iterativ fordypning: søk til dybde 1, så 2, så 3 … Hver ferdig dybde er et gyldig svar hvis tiden renner ut, og den beste linjen derfra søkes først i neste runde, slik at alfa-beta kutter langt mer.',
          },
          {
            en: 'Move ordering decides how much alpha-beta can cut: the previous best line first, then captures by most valuable victim and least valuable attacker (MVV-LVA), promotions, and two "killer" quiet moves per depth that caused a cut-off nearby.',
            nb: 'Trekksortering avgjør hvor mye alfa-beta får kuttet: forrige beste linje først, så slag etter mest verdifulle offer og minst verdifulle angriper (MVV-LVA), forvandlinger, og to «killer»-trekk per dybde — stille trekk som nylig ga et kutt i nærheten.',
          },
          {
            en: 'Quiescence search: at the end of the main search the engine keeps playing captures until the position is quiet. Without it, it would stop in the middle of an exchange and think it had won a queen.',
            nb: 'Stillhetssøk: på slutten av hovedsøket fortsetter motoren å spille slag til stillingen er rolig. Uten det ville den stoppet midt i en avbytting og trodd den hadde vunnet en dronning.',
          },
          {
            en: 'Check extension: a position in check is searched one move deeper, so forcing lines are not cut off half-way.',
            nb: 'Sjakkforlengelse: en stilling der kongen står i sjakk søkes ett trekk dypere, slik at tvingende linjer ikke kuttes på halvveien.',
          },
          {
            en: 'Time management: from the clock it budgets roughly remaining time ÷ 30 plus ¾ of the increment. It will not start a new depth after half the budget, and it aborts at the full budget — keeping the last finished depth.',
            nb: 'Tidsstyring: ut fra klokka setter den av omtrent gjenstående tid ÷ 30 pluss ¾ av tillegget. Den starter ikke en ny dybde etter halve budsjettet, og avbryter ved fullt budsjett — og beholder da siste ferdige dybde.',
          },
        ],
      },
      {
        kind: 'p',
        text: {
          en: 'From the start position this reaches depth 8 in under a second at around 5–6 million positions per second. That is modest: there is no transposition table yet, so the same position reached by different move orders is searched again every time. That is the next step.',
          nb: 'Fra startstillingen når dette dybde 8 på under ett sekund med rundt 5–6 millioner stillinger i sekundet. Det er beskjedent: det finnes ingen transposisjonstabell ennå, så samme stilling nådd i ulik trekkrekkefølge søkes på nytt hver gang. Det er neste steg.',
        },
      },
    ],
  },

  /* ── Evaluation ───────────────────────────────────────────────────── */
  {
    id: 'evaluation',
    title: { en: 'Evaluation today', nb: 'Evaluering i dag' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'At the leaves of the tree the engine has to put a number on a position without looking further: positive if the side to move is better, in centipawns (100 = one pawn). The current evaluation is about eighty lines of hand-written chess knowledge, deliberately simple, because it is going to be thrown away.',
          nb: 'I bladene på treet må motoren sette et tall på en stilling uten å se lenger: positivt hvis siden som skal trekke står best, i centibønder (100 = én bonde). Dagens evaluering er rundt åtti linjer håndskrevet sjakkunnskap, bevisst enkel, fordi den skal kastes.',
        },
      },
      {
        kind: 'table',
        head: [
          { en: 'Term', nb: 'Ledd' },
          { en: 'What it rewards', nb: 'Hva det belønner' },
        ],
        rows: [
          [
            { en: 'Material', nb: 'Materiell' },
            {
              en: 'Pawn 100, knight 320, bishop 330, rook 500, queen 900',
              nb: 'Bonde 100, springer 320, løper 330, tårn 500, dronning 900',
            },
          ],
          [
            { en: 'Pawns', nb: 'Bønder' },
            {
              en: 'Advancing, up to +60 one step from promotion; centre pawns past the third rank',
              nb: 'Å gå framover, opptil +60 ett steg fra forvandling; sentrumsbønder forbi tredje rad',
            },
          ],
          [
            { en: 'Minor pieces and queen', nb: 'Lette offiserer og dronning' },
            { en: 'Standing close to the centre', nb: 'Å stå nær sentrum' },
          ],
          [
            { en: 'Rooks', nb: 'Tårn' },
            {
              en: 'Seventh rank +20, open file +15, half-open file +8',
              nb: 'Sjuende rad +20, åpen linje +15, halvåpen linje +8',
            },
          ],
          [{ en: 'Bishop pair', nb: 'Løperparet' }, same('+30')],
          [
            { en: 'King', nb: 'Konge' },
            {
              en: 'Middlegame: tucked in a corner on the back rank. Endgame: walk to the centre.',
              nb: 'Midtspill: gjemt i et hjørne på bakerste rad. Sluttspill: gå mot sentrum.',
            },
          ],
          [
            { en: 'Tempo', nb: 'Tempo' },
            { en: '+10 for the side to move', nb: '+10 til siden som skal trekke' },
          ],
        ],
      },
      {
        kind: 'p',
        text: {
          en: 'The king terms are tapered: a phase counter starts at 24 with every piece on the board (minor piece 1, rook 2, queen 4) and falls as pieces come off, and the middlegame and endgame scores are blended in that proportion. The king hides while the queens are on and becomes a fighting piece when they are gone.',
          nb: 'Kongeleddene er glidende: en fasetelling starter på 24 med alle brikkene på brettet (lett offiser 1, tårn 2, dronning 4) og synker etter hvert som brikker forsvinner, og midtspill- og sluttspillscoren blandes i det forholdet. Kongen gjemmer seg mens dronningene er på brettet og blir en kjempende brikke når de er borte.',
        },
      },
    ],
  },

  /* ── Training ─────────────────────────────────────────────────────── */
  {
    id: 'training',
    title: { en: 'How it will be trained', nb: 'Slik skal den trenes' },
    status: 'planned',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'The hand-written evaluation will be replaced by NNUE — an "efficiently updatable neural network", the approach Stockfish moved to in 2020 and that almost every strong engine now uses. Instead of me deciding that a rook on an open file is worth 15, the engine learns what positions are worth from games it has played itself.',
          nb: 'Den håndskrevne evalueringen skal byttes ut med NNUE — et «effektivt oppdaterbart nevralt nettverk», tilnærmingen Stockfish gikk over til i 2020 og som nesten alle sterke motorer bruker nå. I stedet for at jeg bestemmer at et tårn på åpen linje er verdt 15, lærer motoren hva stillinger er verdt fra partier den har spilt selv.',
        },
      },
      {
        kind: 'figure',
        figure: 'network',
        caption: {
          en: 'The first network: 768 inputs, one hidden layer of 256, one output. Small on purpose — it has to run millions of times per second, also in a browser.',
          nb: 'Det første nettverket: 768 innganger, ett skjult lag på 256, én utgang. Lite med vilje — det skal kjøres millioner av ganger i sekundet, også i en nettleser.',
        },
      },
      {
        kind: 'list',
        items: [
          {
            en: 'Input: 768 = 2 colours × 6 piece types × 64 squares. Each input is 1 if that piece stands on that square, otherwise 0. At most 32 of them are ever on at once.',
            nb: 'Inngang: 768 = 2 farger × 6 brikketyper × 64 felt. Hver inngang er 1 hvis den brikken står på det feltet, ellers 0. Aldri mer enn 32 av dem er på samtidig.',
          },
          {
            en: 'Hidden layer: 256 neurons with clipped ReLU (values held between 0 and 1). Output: a single number, the score in centipawns.',
            nb: 'Skjult lag: 256 nevroner med klippet ReLU (verdier holdt mellom 0 og 1). Utgang: ett enkelt tall, scoren i centibønder.',
          },
          {
            en: 'The "efficiently updatable" part: a move changes only two to four inputs. So the hidden layer — the accumulator — is never recomputed; the engine subtracts the weights for the square a piece left and adds those for the square it arrived on, inside make/unmake. That makes the net nearly as cheap as the hand-written evaluation.',
            nb: 'Det «effektivt oppdaterbare»: et trekk endrer bare to til fire innganger. Det skjulte laget — akkumulatoren — regnes derfor aldri ut på nytt; motoren trekker fra vektene for feltet en brikke forlot og legger til vektene for feltet den kom til, inne i make/unmake. Da blir nettet nesten like billig som den håndskrevne evalueringen.',
          },
        ],
      },
      {
        kind: 'figure',
        figure: 'pipeline',
        caption: {
          en: 'The training loop. Each turn of it should produce a stronger net — and the SPRT step decides whether it did.',
          nb: 'Treningssløyfen. Hver runde skal gi et sterkere nett — og SPRT-steget avgjør om den gjorde det.',
        },
      },
      {
        kind: 'p',
        text: {
          en: 'Data comes from self-play: the native engine plays itself from varied openings with a small, fixed search per move, and every position is written down with two labels — the score its search gave, and how the game eventually ended. Positions in check or where the best move is a capture are dropped, since a static evaluation cannot be expected to see through them. The first nets will train on tens of millions of positions; strong engines use billions.',
          nb: 'Dataene kommer fra selvspill: native-motoren spiller mot seg selv fra varierte åpninger med et lite, fast søk per trekk, og hver stilling skrives ned med to merkelapper — scoren søket ga, og hvordan partiet til slutt endte. Stillinger med sjakk eller der beste trekk er et slag fjernes, siden en statisk evaluering ikke kan forventes å se gjennom dem. De første nettene skal trenes på titalls millioner stillinger; sterke motorer bruker milliarder.',
        },
      },
      {
        kind: 'formula',
        tex: 'target = λ · result + (1 − λ) · σ(score / K)',
        caption: {
          en: 'The training target blends the game result (1, ½ or 0) with the search score squeezed through a sigmoid into an expected result. λ sets how much to trust the outcome over the search; K converts centipawns to win probability. The loss is the squared difference between σ(net / K) and this target.',
          nb: 'Treningsmålet blander partiresultatet (1, ½ eller 0) med søkescoren, presset gjennom en sigmoid til et forventet resultat. λ bestemmer hvor mye utfallet skal veie mot søket; K gjør om centibønder til vinnersjanse. Tapet er kvadrert avvik mellom σ(nett / K) og dette målet.',
        },
      },
      {
        kind: 'p',
        text: {
          en: 'Training runs in PyTorch under training/ in the repo. The trained weights are then quantised to 16-bit integers, written to a file the C++ build embeds in the binary, and evaluated with SIMD instructions — AVX2 or NEON natively, and WebAssembly SIMD (already switched on with -msimd128) in the browser. A new net is only kept if it beats the current evaluation in an SPRT match, exactly like a code change.',
          nb: 'Treningen kjøres i PyTorch under training/ i repoet. De ferdige vektene kvantiseres så til 16-bits heltall, skrives til en fil C++-bygget bygger inn i programmet, og evalueres med SIMD-instruksjoner — AVX2 eller NEON på maskinen, og WebAssembly SIMD (allerede slått på med -msimd128) i nettleseren. Et nytt nett får bare bli hvis det slår dagens evaluering i en SPRT-match, akkurat som en kodeendring.',
        },
      },
    ],
  },

  /* ── Testing ──────────────────────────────────────────────────────── */
  {
    id: 'testing',
    title: { en: 'How strength is measured', nb: 'Slik måles styrken' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'Most ideas that sound good make an engine weaker. The only way to know is to play games, and a lot of them: a 10 Elo improvement means winning about 51.4 % of the points, which is invisible in fifty games. So every change goes through the same test.',
          nb: 'De fleste ideer som høres lure ut, gjør en motor svakere. Den eneste måten å vite det på er å spille partier, og mange av dem: en forbedring på 10 Elo betyr å ta omtrent 51,4 % av poengene, noe som er usynlig over femti partier. Derfor går hver endring gjennom samme test.',
        },
      },
      {
        kind: 'list',
        items: [
          {
            en: 'testing/sprt.sh builds the new code ("dev") and the previous commit ("base") and lets them play each other with fastchess, a match runner, at 8 seconds + 0.08 seconds per move.',
            nb: 'testing/sprt.sh bygger den nye koden («dev») og forrige commit («base») og lar dem spille mot hverandre med fastchess, en matchkjører, på 8 sekunder + 0,08 sekunder per trekk.',
          },
          {
            en: 'Games start from balanced eight-move openings, each played twice with colours swapped, so neither engine benefits from a lucky opening.',
            nb: 'Partiene starter fra balanserte åpninger på åtte trekk, og hver spilles to ganger med byttede farger, så ingen av motorene tjener på en heldig åpning.',
          },
          {
            en: 'An SPRT (sequential probability ratio test) watches the results after every game and stops as soon as the evidence is strong enough: a big change is settled in a few hundred games, a small one can take several thousand.',
            nb: 'En SPRT (sekvensiell sannsynlighetsratetest) følger resultatene etter hvert parti og stopper så snart bevisene er sterke nok: en stor endring avgjøres på noen hundre partier, en liten kan ta flere tusen.',
          },
          {
            en: 'Every run is appended to testing/results/history.txt in the repo. That file is what the progress page is built from.',
            nb: 'Hver kjøring legges til i testing/results/history.txt i repoet. Det er den filen fremgangssiden bygges fra.',
          },
        ],
      },
      {
        kind: 'table',
        head: [
          { en: 'Result', nb: 'Resultat' },
          { en: 'Meaning', nb: 'Betydning' },
        ],
        rows: [
          [
            same('H1 accepted'),
            {
              en: 'dev is stronger — the change is kept',
              nb: 'dev er sterkere — endringen beholdes',
            },
          ],
          [
            same('H0 accepted'),
            {
              en: 'no proven gain — the change is dropped or reworked',
              nb: 'ingen bevist gevinst — endringen droppes eller skrives om',
            },
          ],
        ],
      },
      {
        kind: 'code',
        code: `Elo: -401.92 +/- 128.33, nElo: -524.36 +/- 68.10
Games: 100, Wins: 7, Losses: 89, Draws: 4, Points: 9.0 (9.00 %)
LLR: -1.88 (-63.9%) (-2.94, 2.94) [0.00, 10.00]`,
        caption: {
          en: 'A sanity check of the test itself: quiescence search switched off on purpose. After 100 games the log-likelihood ratio (LLR) is heading for −2.94, where the test rejects the change.',
          nb: 'En kontroll av selve testen: stillhetssøket slått av med vilje. Etter 100 partier er log-likelihood-forholdet (LLR) på vei mot −2,94, der testen forkaster endringen.',
        },
      },
    ],
  },

  /* ── Browser ──────────────────────────────────────────────────────── */
  {
    id: 'browser',
    title: { en: 'In the browser', nb: 'I nettleseren' },
    status: 'built',
    blocks: [
      {
        kind: 'p',
        text: {
          en: 'Emscripten compiles the engine to engine.wasm plus a small JavaScript loader. The page starts it inside a Web Worker, because a search blocks for as long as it runs — on the main thread, the page would freeze while the engine thinks. The board and the rules (legal moves, checkmate, repetition) are handled separately in the page by chess.js, so the engine only ever receives positions and returns moves.',
          nb: 'Emscripten kompilerer motoren til engine.wasm og en liten JavaScript-laster. Siden starter den i en Web Worker, fordi et søk blokkerer så lenge det varer — på hovedtråden ville siden frosset mens motoren tenker. Brettet og reglene (lovlige trekk, matt, gjentakelse) håndteres for seg i siden av chess.js, så motoren får bare stillinger inn og gir trekk tilbake.',
        },
      },
      {
        kind: 'code',
        code: `const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
worker.postMessage({ type: 'init', base: '/chess/engine/v0.1/' })
worker.postMessage('position startpos moves e2e4')
worker.postMessage('go movetime 1000')
worker.onmessage = (e) => { if (e.data.startsWith('bestmove')) play(e.data.split(' ')[1]) }`,
      },
      {
        kind: 'p',
        text: {
          en: 'Each engine version gets its own folder on the site, and the page names the version it plays. A weak training run or a bug can therefore never go live by accident: a new version has to be copied in deliberately.',
          nb: 'Hver motorversjon får sin egen mappe på nettsiden, og siden oppgir hvilken versjon den spiller. Et svakt treningsforsøk eller en feil kan derfor aldri komme ut ved et uhell: en ny versjon må kopieres inn med vilje.',
        },
      },
    ],
  },

  /* ── Limits ───────────────────────────────────────────────────────── */
  {
    id: 'limits',
    title: { en: 'Known limitations', nb: 'Kjente begrensninger' },
    status: 'built',
    blocks: [
      {
        kind: 'list',
        items: [
          {
            en: 'The search is synchronous, so "stop" is ignored and infinite analysis is capped at ten seconds. The page works around it by restarting the worker when you take a move back mid-search.',
            nb: 'Søket er synkront, så «stop» ignoreres og uendelig analyse er begrenset til ti sekunder. Siden kommer rundt det ved å starte workeren på nytt hvis du tar tilbake et trekk midt i et søk.',
          },
          {
            en: 'No transposition table yet, so search depth is modest.',
            nb: 'Ingen transposisjonstabell ennå, så søkedybden er beskjeden.',
          },
          {
            en: 'The evaluation is a placeholder until the first network is trained.',
            nb: 'Evalueringen er en plassholder til det første nettverket er trent.',
          },
          {
            en: 'No opening book and no endgame tablebases: every move, including the first, is the engine’s own.',
            nb: 'Ingen åpningsbok og ingen sluttspilltabeller: hvert trekk, også det første, er motorens eget.',
          },
        ],
      },
    ],
  },
]
