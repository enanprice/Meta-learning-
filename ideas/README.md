# Idea Pocket

A phone app for catching ideas by voice. Live at
https://enanprice.github.io/Meta-learning-/ideas/ (add it to your home screen).

- **Record tab:** one button. Tap to record, tap again to save. Pick a topic first if you like.
- **Ideas tab:** a tab per topic. Play recordings back, move notes between topics, edit, delete.
- Speech is turned into text on the phone with Whisper (`whisper-worker.js`); the model
  downloads once (~77 MB) and then works offline.
- Everything is stored on the phone (IndexedDB). Settings has backup and restore, recordings included.

## Pairing your own AI

Open `index.html` and find `pairAI(note)` near the top of the script. It runs every time a
note has been written out. It gets:

```js
{ id, topic, raw, created, hasAudio, dur, title, idea, next }
// raw     = what you said (the transcript)
// topic   = the tab it's in
// created = time in milliseconds
// dur     = length of the recording in seconds
```

Return any fields to save on the note, for example:

```js
async function pairAI(note) {
  const res = await fetch("https://your-ai.example.com/idea", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(note)
  });
  return await res.json();   // e.g. { title, idea, next, topic }
}
```

- `title` shows as the card's heading, `idea` replaces the transcript on the card, and `next`
  shows as a "Next:" line.
- Return `topic` with one of your topic names to file the note automatically.
- Return nothing to leave the note as it is. Errors are caught, so a broken AI never loses a note.

A backup file from Settings is plain JSON (`{ topics, notes: [...] }`, with recordings as
data URLs), which is handy for testing an AI on your real notes.
