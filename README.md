# Piano Basics

A web app for learning to read music at a real piano. It shows notes and chords on treble and bass staves,
listens through the device's microphone, and waits until the right notes are played.

- **Learning path:** the lessons in order, with a test for each level.
- **Playing at a tempo:** lessons can scroll without waiting.
- **Rhythm:** read a rhythm and tap it on any one key.
- **Away from the piano:** name notes on buttons, read the theory pages, or print them with worksheets.
- **Your own music:** open sheet music from a MusicXML file.

It needs no MIDI. Every exercise is generated from music theory rules, so no songs are included.

## Private by design

**Everything stays on your device. There are no accounts, no tracking and no server that receives your data.**

- **No accounts.** There is nothing to sign up for. A profile is only a name saved in your browser, to keep
  the scores of people who share a device apart.
- **No usage data is collected.** The app has no analytics, ads or cookies. Your scores, practice time and
  settings are saved only in your browser, so that you can see your own progress. Nobody else receives them.
- **Sound is never recorded or sent.** The microphone is analysed on the device as you play.
- **Your data is yours to keep or delete.** Because there is no copy anywhere else, clearing the browser's data
  removes it. Export a backup file from the app to keep it or to move to another device.

The published app is a static site. Its host, GitHub Pages, sees ordinary web requests when the app is
downloaded or updated, as any website's host does, but nothing about what you play.

## Running it

    npm install
    npm run dev       # http://localhost:5173
    npm test
    npm run build     # static site in dist/

Browsers only allow microphone access on `localhost` or over `https`, so to use it on a
phone it has to be hosted.

Pushing to `main` tests, builds and publishes the app to GitHub Pages
(`.github/workflows/deploy.yml`). In the repository settings, set Pages > Source to
"GitHub Actions" first.

## Without a piano

Under `npm run dev`, open `/?sim`. The on-screen keys play synthesized notes into the
same detector the microphone uses. This is left out of production builds.

## Layout

`src/music/`, `src/data.ts` and `src/progress.ts` use no browser features, so the tests can run them directly.

### Listening and sound: `src/audio/`

- `mic.ts`: microphone access and playback
- `detector.ts`: checks the sound against the notes the lesson expects
- `follow.ts`: listens to lessons that scroll, with a detector for each step that is due
- `onset.ts`: finds when notes start, whatever their pitch, for tapping rhythms
- `speaker.ts`: the audio clock and clicks for music that isn't listened to, without the microphone
- `clock.ts`, `beats.ts` and `click.ts`: steady beats on the audio clock, what to do as each one is heard, and the metronome's click

### Music: `src/music/`

Lessons:

- `theory.ts`: pitches, chords and scales with correct spelling
- `signatures.ts`: the sharps and flats of every key, and the keys offered for sight reading
- `lessons.ts`: the lessons and their groups; add new lessons to the list near the bottom
- `chance.ts`: random choices, which repeat when given the same numbers
- `path.ts`: the learning path: its levels, when a lesson is ready, and how tests are made and marked
- `fingering.ts`: the usual fingers for scales and chords
- `hand.ts`: where a drawn hand rests for some fingers on some keys, worked out and never posed by hand
- `references.ts`: the few notes labelled on the staff to count the others from, which ones a player may choose, and when to suggest
  adding or removing one
- `naming.ts`: naming notes on buttons, for lessons marked `away`. Their mistakes stay apart from those made at the piano
- `pace.ts` and `score.ts`: note lengths, count-in and top tempos of lessons that scroll, and the notes, rests and ties that fill each bar
- `tapping.ts`: the rhythms to tap, how taps are marked, and how the device's delay is worked out
- `musicxml.ts` and `piece.ts`: read the player's own music, turn some bars into an exercise, and say what is left out or not checked
- `sheet.ts`: the same music as it is written, with its rhythm, to play without listening: voices, stems, beams, accidentals, beats and spacing

Theory pages and worksheets:

- `topics.ts`: the list of pages
- `harmony.ts` and `terms.ts`: intervals, chords in a key and relative keys, and the signs and words
- `building.ts`: the worked examples for naming a key and building a scale
- `keys.ts`, `staves.ts` and `rhythm.ts`: what the pictures of keys, staves and example bars show
- `worksheets.ts`: each level's worksheet with its answers. A sheet number always gives the same questions

### Progress and saving: `src/`

- `progress.ts`: what a run shows: how much of it was in time, late changes, step times, how far off wrong notes were,
  repeated mistakes and trends
- `practice-time.ts`, `count-practice.ts` and `timer.ts`: time really spent playing, counting it during a lesson, and the time a player
  set out to practise
- `data.ts`: what is saved, its version, and how it is checked when loaded
- `store.ts` and `entries.ts`: saving and loading, for the device and for each player's profile
- `backup.ts` and `reminder.ts`: backup files, which hold every profile, and when to suggest one
- `timing-delay.ts`: the delay learned for tapping on this device
- `open-music.ts`, `unzip.ts` and `pieces.ts`: open a MusicXML file the player chose, and keep it on the device, apart from the scores and
  not in backups

### How lessons and the app behave: `src/`

- `by-ear.ts`: which notes a lesson played by ear keeps off the staff. Its mistakes aren't counted as reading mistakes
- `read-ahead.ts`: when sight reading hides the current note, so that the player reads the next one
- `route.ts`: the app's addresses, and which pages an update may reload
- `piano.ts`: keyboard sizes and the range of keys the player has
- `theme.ts`: applies the theme; the colours are in `styles.css`
- `wake.ts`: keeps the screen on during a lesson, through `ui/useAwake.ts`
- `update.ts`: updates the installed app, but never during a lesson
- `words.ts`: singular and plural wording

### Screens: `src/ui/`

- Playing: `Practice.tsx` waits for each note, `Scroll.tsx` keeps a tempo, `Tap.tsx` is for rhythms, and `Naming.tsx` is for buttons and
  never opens the microphone. `Along.tsx` plays the player's own music at a tempo without listening. `Test.tsx` runs a level's test
- After playing: `Results.tsx`, `ScrollResults.tsx`, and `Progress.tsx` with its `Chart.tsx`
- Choosing: `Home.tsx`, `Group.tsx`, `Path.tsx` and `Pieces.tsx`
- Theory: `Theory.tsx` has the basic pages, `TheoryKeys.tsx` key signatures and scales, `TheoryHarmony.tsx` the others about keys and
  chords, and `TheoryPlaying.tsx` posture, fingerings, symbols, the review and staff paper. `Packet.tsx` prints a level's worksheet with
  a summary and a practice log
- The player: `Settings.tsx`, `ReferencePicker.tsx`, `Profiles.tsx`, `Welcome.tsx`, `BackupControls.tsx`, and `Time.tsx` for the weekly
  goal and totals
- Drawing music: `Staff.tsx` with VexFlow, at the positions in `staff-layout.ts`. `useLines.ts` fits a lesson to the screen one line at a
  time. `ScrollNotes.tsx` and `TapNotes.tsx` draw notes that scroll and rhythms to tap, `PieceNotes.tsx` the player's own music one bar at a time, and `Music.tsx`, `Rhythm.tsx`, `KeyPictures.tsx`
  and `KeyDiagram.tsx` the theory pages, with `HandShape.tsx` for a hand on them
- Shared parts: `Header.tsx`, `LessonParts.tsx` (the top, notices and keys of a lesson), `ResultParts.tsx`, `Card.tsx`, `Choice.tsx`,
  `Panel.tsx`, `Meter.tsx` and `ReferencesButton.tsx`, with `useSize.ts` and `useMusicFonts.ts`

### Tests: `tests/`

- `piano.ts` synthesizes piano-like audio for the detector tests
- `made.ts` makes a lesson the same way each time, `storage.ts` stands in for the browser's storage, and `xml.ts` writes MusicXML
- Files ending in `-cases.ts` hold slow checks that several test files share, so that they run in parallel

## Known limits

- The detector has been tuned on synthesized piano sound. Constants are at the top of
  `detector.ts`.
- An extra note that lies on an overtone of an expected note (an octave above, for
  example) can't be told apart from it, so it isn't flagged. Lessons avoid asking for these.
- Lessons stay between C2 and C6.
- In the player's own music, an upper note on an overtone of a lower one, such as its octave, is drawn but not checked, and the app says so.
  Notes outside C2 to C6 are left out. Rhythm isn't shown.
