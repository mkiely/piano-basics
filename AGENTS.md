# Piano Basics

A web app that teaches music reading by listening to a real piano through the microphone.
`README.md` describes the source layout.

## Constraints

- Microphone only, no MIDI: some major browsers block it.
- No built-in songs, to avoid copyright problems. Exercises are generated from theory rules. Players may open their own MusicXML files,
  which stay on the device.
- Audio is analysed on the device and never recorded or sent.
- Main targets are modern phones and tablets in **landscape**, and laptops and desktops. A playing session must never need
  scrolling there. Menus and settings may scroll.
- Don't bend over backwards for the smallest phones, such as 667x325. Never make the design worse on the main targets, or add much
  code, just to suit them.
- Notation is drawn by VexFlow.
- Pushing `main` publishes the app through GitHub Pages (`.github/workflows/deploy.yml`).

## Commands

- `npm run dev`; `.claude/launch.json` runs it on port 5183.
- `npm test`: about 15 s. Files run in parallel and keep every core busy, so make slow tests cheaper before splitting them into more files.
- `npm run build`: includes the type-check. It can run at the same time as the tests.

## Branches

- Build each roadmap item on its own new branch, started from an up-to-date `main` and named for the item, such as
  `feature/keyboard-map`. Don't mix items, and don't reuse a branch once it is merged.
- Merge into `main` only when Matt says so, with `git merge --no-ff`. The merge commit keeps the item together, so
  `git revert -m 1 <merge>` undoes all of it.
- Pushing a feature branch doesn't publish anything. Pushing `main` does.

## Roadmap

`ROADMAP.md` is Matt's local to-do list, untracked on purpose. Never commit it. Keep it to work that is left, because it is read into
context:

- When an item is finished and merged, cut it to one line under "Done". Keep its number, and don't reuse it.
- First move out what is still needed: traps and limits to this file, how the code works to a comment or `README.md`, unfinished checks
  and ideas to their lists in the roadmap. Drop the rest.
- Git can't restore the roadmap, so don't remove anything unfinished without asking Matt.
- `ROADMAP-archive.md` has the full notes on items finished by 2026-12-23. Don't read it routinely, and don't add to it.

## Shared code

Use these before writing another copy. `README.md` lists the rest.

- Screens: `Header` for the top of a page, `LessonTop`, `Notices` and `LessonKeys` for a lesson, `Panel` for a box that opens over the
  screen, `Buttons` or `ButtonChoice` for a few short options, `Choice` for a menu of many, and `useSize` to measure an element.
- `countPractice` for practice time, `startBeats` for anything on the beat, and `readEntry` and `writeEntry` for `localStorage`.
- `styles.css` gives every table its width and lines, so a new one only needs its own spacing.
- Tests: `make` and `context` in `tests/made.ts` for a lesson, and `fakeStorage` in `tests/storage.ts`.
- In `chance.ts`, `pick` and `pickByShare` each use exactly one random number. Changing how many are used, or their order, changes every
  numbered worksheet.

## Testing the microphone

- `/?sim` (dev only) plays the on-screen keys into the detector and **never opens the microphone**.
  Use the plain URL to test the mic.
- To test the real mic path without a mic, replace `navigator.mediaDevices.getUserMedia` in the page
  with one that returns a `MediaStreamAudioDestinationNode`'s stream, then play oscillators into it.
- The mic stops whenever the page is hidden. Some automated screenshot tools hide the page for a
  moment, so a mic that looks "off" afterwards is expected.
- After 60 seconds with nothing played or tapped, practice pauses: the clocks stop, but the mic stays on so that
  a note can resume it. The screen may sleep 10 minutes after that (`src/ui/useAwake.ts`), because an unheard chord looks like a pause. Each on-screen key press counts as a tap, so to test resuming by sound alone, stop
  `pointerdown` from reaching `document`.
- Pages in background tabs don't get resize events, so the staff may not draw there.
- Settings persist in `localStorage`, in entries starting with `piano-basics`. "Always show" keys can stay on from an
  earlier check. Clear them before and after testing, or test on a name of your own such as `http://check.localhost:<port>`,
  which has separate storage.
- The plain `piano-basics` entry is from before profiles. It is converted once, when no profile exists yet, and kept so that
  reverting to an older version loses little.
- Synthesized sound isn't proof that a real piano works.

## Note detector (`src/audio/detector.ts`)

It checks for the notes the lesson expects; it doesn't transcribe. The numbers were tuned against
`tests/piano.ts`, then tried on a real piano, so change them only with a failing test first. Turn
each real misheard note into a test.

From strike to accepted, a note takes about 70 ms high up, 80 in the middle, 150 low down and 120 to 185 in chords. Some 40 ms of that is
confirming it (`LOOK_MS` and `CONFIRM_CORRECT_MS`); the rest is filling the analysis window, which low notes and chords need.
`tests/detector-delay.test.ts` guards this. The microphone, browser and screen add their own.

What broke during tuning, and why the code looks the way it does:

- Shared overtones can fake a missing chord note (E3 and G3 together look like C3). Only overtones
  that no other expected note could make count as evidence.
- A replayed note under the pedal can cancel its own fundamental, so its other overtones count too.
- The previous chord's overtones swell as they fade, which looked like wrong high notes. Anything on
  an overtone of the current or previous notes is never reported as a mistake.
- A note held for several steps does this the whole time, even in single-note steps, and each false alarm restarts the
  background, which can swallow the right note. So lessons pass held notes to `setTarget`. Holding itself isn't checked.
- So an extra note an octave above an expected one goes unnoticed. Known limit; lessons avoid it.
- Small microphones lose low fundamentals, so low notes are judged by several overtones.
- `FLOORS` was once eight times higher, so soft playing moved the meter but wasn't recognized (reported on an iPad). `tests/quiet.test.ts` guards
  this. Other tests play loudly, so they don't notice a floor that is too high.
- Scrolling lessons (`follow.ts`) give each step its own detector, with overlapping times, because one detector ignores sound just after
  its target changes. Tested up to the tempos in `FASTEST` in `pace.ts`, so don't raise those without tests. Eighth notes under the
  pedal start to be missed above 80. A chord with one wrong note sometimes passes.
- The two-hand drills (`drill` in `lessons.ts`) do have octaves. `maskedIn` lists their `unchecked` notes, and each chord keeps its root and
  third checked. Fifths in the left hand stay at A2 or above: lower, F then G was missed every time (`tests/hand-drills.test.ts`).
- The metronome click lies entirely above `MAX_HZ`, so the detector can't hear it. Raising `MAX_HZ` or
  lowering the click breaks that.
- Music the player brings in has the octaves that most lessons avoid. `prepare` in `piece.ts` lists the upper notes in `unchecked`, and `alsoSounding`
  passes them to the detector as held notes, so that they are never called mistakes. Never draw a note below C2 in a lesson that listens: played, it hides the others.
- A full chord right after another can be missed when a ringing note covers the overtones of a middle one. Playing it again works
  (`tests/heard-pieces.test.ts`).

## Tapping rhythms (`src/audio/onset.ts`)

- It hears that something started, not what: a voice or a knock near the microphone can count as an extra tap.
- The delay between a click and its tap being heard differs by device, and Bluetooth adds a lot. It is learned by tapping along with
  clicks, and saved apart from the settings so that a backup doesn't carry it to another device.
- Tested up to `FASTEST_TAPS`, so don't raise that without tests.

## Browser and layout traps

- An analyser asked for fewer samples than its `fftSize` gives the oldest, not the newest. Read the sound only through `mic.read`.
- Open the microphone before creating the `AudioContext`. This is a precaution for Safari, which may
  change sample rate when capture starts.
- Echo cancellation, noise suppression and auto gain stay off: they treat held notes as noise.
- Safari asks for the mic on every visit unless the player sets it to Allow for the site. Code can't
  change that.
- Safari only allows a screen wake lock just after a touch, and hiding the page drops it. `src/wake.ts` retries on each touch.
  Home Screen apps before iOS 18.4 ignore the lock, which code can't fix.
- `fit()` in `useLines.ts` sizes the music. Notes per line deliberately ignore the keyboard strip and the
  reference notes, so showing them doesn't move the player's place.
- Many lessons are drawn with the empty signature of C without being in C major, such as random chords. Name a key only where `hasKey` says so.
- A test in the learning path is `Practice` with `test` set, which hides everything that helps. Hide any new help there too. Chord names stay,
  because the lessons show them.
- Keys that open as a hint must not move the music: `.sheet.spare` keeps it where it will be with the keys open, and their space stays
  until the next line. The simulator always shows the keys, so check this with a fake microphone.
- Playing without listening (`Along.tsx`) must never open the microphone. `speaker.ts` tells Safari the sound is for playback, so that the
  silent switch doesn't mute the click, and must set it back to `auto` when it stops, or the microphone may not open.
- `PieceNotes.tsx` draws only the bars near the line, because a whole piece is too big to draw at once. So nothing in it may need a bar
  that isn't drawn yet: ties are drawn by hand from the first note.
- Pieces opened before 2026-12-26 have no `written` rhythm. Opening the same file again adds it to the saved piece.
- `ScrollNotes.tsx` draws a whole lesson once, then only moves and recolours it. Don't make it redraw on each beat.
- Feedback text has a fixed height so that a longer message doesn't resize the music.
- Check practice at 844x340, 932x365, 1024x700, 1180x750, 1440x800 and 390x664, with the keys open.
  Both staves with the keys open at 844x340 is the tightest case.
- The timer's panel sits inside every header, and the metronome's inside the lesson's row. So style lesson buttons with `.tool`, or the
  rules reach the panels too.
- A lesson has one row of controls, one button high, that never wraps. Before adding a button, check the row at every size above with the
  longest feedback text, in a lesson with fingerings. `Extras.tsx` and `styles.css` share the query for where "More" appears.
- Theory pages must each print on one sheet (or one for each `.sheet-each`), and a level's printed pack on four, on both A4 and US Letter.
  After changing one, print it to PDF in headless Chrome and count the pages, for several worksheet numbers.
- Imported music is in IndexedDB, because filling `localStorage` would stop scores from being saved.
- `Stave` in the code is VexFlow's class, not the app's old name. Don't bulk-rename it.
