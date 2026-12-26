# Piano Basics

A web app for learning to read music at a real piano. It shows notes and chords on
treble and bass staves, listens through the device microphone, and waits until the
right notes are played. A learning path puts the lessons in order, with a test for each level. Lessons can also scroll at a set tempo without waiting. Written rhythms can be tapped on any one key. Away from the piano, notes can be named on buttons instead. It needs no MIDI, and every exercise is generated from music
theory rules, so no songs are included. Players can open their own sheet music from a MusicXML file.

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

- `src/audio/detector.ts`: checks the sound against the notes the lesson expects
- `src/audio/follow.ts`: listens to lessons that scroll, with a detector for each step that is due
- `src/audio/onset.ts`: finds when notes start, whatever their pitch, for tapping rhythms
- `src/audio/mic.ts`: microphone access and playback
- `src/audio/clock.ts` and `src/audio/click.ts`: steady beats on the audio clock, and the metronome's click
- `src/music/theory.ts`: pitches, chords and scales with correct spelling
- `src/music/lessons.ts`: the lessons and their groups; add new lessons to the list near the bottom
- `src/music/path.ts`: the learning path: its levels, when a lesson is ready, and how tests are made and marked. `src/ui/Path.tsx` shows it, and `src/ui/Test.tsx` runs a test
- `src/music/pace.ts`: note lengths, count-in and top tempos of lessons that scroll. `src/music/score.ts` turns them into notes, rests and ties that fill each bar. `src/ui/Scroll.tsx` is their screen, and `src/ui/ScrollNotes.tsx` draws the moving notes
- `src/music/tapping.ts`: the rhythms to tap, how taps are marked, and how the device's delay is worked out. `src/timing-delay.ts` saves the delay, `src/ui/Tap.tsx` is the screen, and `src/ui/TapNotes.tsx` draws the rhythm
- `src/music/signatures.ts`: the sharps and flats of every key, and the keys offered for sight reading
- `src/music/fingering.ts`: the usual fingers for scales and chords, shown on the keys in lessons that have them
- `src/music/references.ts`: the few notes labelled on the staff to count the others from, which ones a player may choose, ready-made sets, and when to suggest adding or removing one. `src/ui/ReferencePicker.tsx` is the picker in Settings
- `src/music/topics.ts`: the list of theory pages. `src/ui/Theory.tsx` has the basic ones, `src/ui/TheoryKeys.tsx` key signatures and building scales, `src/ui/TheoryHarmony.tsx` the others about keys and chords, and `src/ui/TheoryPlaying.tsx` posture, fingerings, symbols, the review and staff paper. `src/ui/Music.tsx` draws their notes and `src/ui/KeyPictures.tsx` shows them on the keys
- `src/music/harmony.ts` and `src/music/terms.ts`: intervals, chords in a key and relative keys, and the signs and words, for the theory pages and worksheets
- `src/music/building.ts`: the worked examples for naming a key and building a scale
- `src/music/worksheets.ts`: each level's worksheet with its answers. A sheet number always gives the same questions. `src/ui/Packet.tsx` prints it with a summary and a practice log
- `src/music/keys.ts`: key names, black key groups and key positions, drawn by `src/ui/KeyDiagram.tsx` with a label on any key
- `src/music/staves.ts`: the notes drawn on the theory page about the staff
- `src/music/rhythm.ts`: note lengths and the example bars on the theory pages, drawn by `src/ui/Rhythm.tsx`
- `src/progress.ts`: what a run shows: step times, how far off wrong notes were, repeated mistakes and trends
- `src/music/naming.ts`: naming notes on buttons, for lessons marked `away`, and what to say about a wrong answer. `src/ui/Naming.tsx` is their screen, and never opens the microphone. Their scores are saved, but their mistakes stay apart from those made at the piano
- `src/by-ear.ts`: which notes a lesson played by ear keeps off the staff, and what it asks for. Its mistakes aren't counted as reading mistakes
- `src/read-ahead.ts`: when sight reading hides the current note, so that the player reads the next one
- `src/open-music.ts`: opens a MusicXML file the player chose, using `src/unzip.ts` for the compressed kind. `src/music/musicxml.ts` reads the notes, and `src/music/piece.ts` turns some bars into an exercise and says what is left out or not checked. `src/pieces.ts` keeps the music on the device, apart from the scores and not in backups. `src/ui/Pieces.tsx` has the screens
- `src/route.ts`: the app's addresses, and which pages an update may reload
- `src/piano.ts`: keyboard sizes and the range of keys the player has
- `src/practice-time.ts`: counts time really spent playing, by day and lesson; `src/timer.ts`: the time a player set out to practise. `src/ui/Timer.tsx` shows both in every header, and `src/ui/Time.tsx` has the weekly goal, what today covered and the totals
- `src/data.ts`: what is saved, its version, and how it is checked when loaded
- `src/store.ts`: saving and loading, for the device and for each player's profile; `src/ui/Profiles.tsx` manages them, and `src/ui/Welcome.tsx` asks a new player for a name
- `src/backup.ts` and `src/reminder.ts`: backup files and when to suggest one. A file holds every profile
- `src/theme.ts`: applies the theme; the colours are in `src/styles.css`
- `src/wake.ts`: keeps the screen on during a lesson
- `src/update.ts`: updates the installed app, but never during a lesson
- `src/ui/Progress.tsx` and `src/ui/Chart.tsx`: each lesson's progress page and its charts
- `src/ui/`: React screens; `Staff.tsx` draws notation with VexFlow, at the positions in `staff-layout.ts`
- `tests/`: `piano.ts` synthesizes piano-like audio for the detector tests

## Known limits

- The detector has been tuned on synthesized piano sound. Constants are at the top of
  `detector.ts`.
- An extra note that lies on an overtone of an expected note (an octave above, for
  example) can't be told apart from it, so it isn't flagged. Lessons avoid asking for these.
- Lessons stay between C2 and C6.
- In the player's own music, an upper note on an overtone of a lower one, such as its octave, is drawn but not checked, and the app says so.
  Notes outside C2 to C6 are left out. Rhythm isn't shown.
