# The Cut

**[Play it](https://the-cut-flame.vercel.app)**

Real novels once ran in magazines, one part at a time. In this game you choose where to stop a scene, see where the magazine stopped it, then cut a scene of your own.

It is a prototype of an opt-in way to find audio-series writers in German, French and Spanish. Writers show they can end an episode, instead of being scraped and cold-messaged. [How it works, what the data shows and what is untested](https://the-cut-flame.vercel.app/how.html).

An independent project by Kumar Shubham, not made or endorsed by Pocket FM.

## Run it

```
python -m http.server 4178 --directory site
npm test
```

The site is plain HTML, CSS and JavaScript, with no build step. One small server function runs the agents.

## The agents

When a writer finishes their own scene, they can ask three agents to read it. Nothing is sent until they press the button.

| Agent | Sees | Does |
| --- | --- | --- |
| First listener | Only the text before the cut | Says what it is waiting to find out, and quotes the line that made it ask |
| Checker | Both questions and both sides of the cut | Says whether the writer's question came across, and may pick one other cut |
| Scout | The text before the cut and both questions | Writes an English brief for an editor who does not read the language |

If the checker picks another cut, a new listener hears that version from the start. The code rejects any quote that is not in the text, and no agent gives a score.

The models are open-weight and Apache 2.0 licensed: gpt-oss-20b, gpt-oss-120b and Qwen3.8-27B. They run on a host chosen through settings, so no provider is built in. If the host's limit is reached, the rest of the site still works. The logic is in `site/api/_crew.mjs`, with no agent framework.

### How well they work

`agents.eval.mjs` runs the real models on short scenes written for testing, where the right answer is known: a clear hook, a question answered too early, a question answered after the cut, a question the scene never raises, and a scene that leaves nothing open.

- The first version got 8 of 16 right on the story used for tuning. The listener never admitted that a finished scene was finished, and the scout gave away the held-back text.
- After the fixes, the checks on that story passed 15 of 16. The scout now never receives the held-back text.
- A second story, kept aside during tuning, passed 14 of 15 on its first run. That run also showed the listener sometimes replying in English. After fixing that, a rerun passed 15 of 15.

These are two small stories in three languages, not proof for every scene. Answers also vary between runs.

To run it locally, put the settings listed at the top of `site/api/_host.mjs` in `.env.local` (ignored by git), then run `node dev.mjs`. Without them the agents section stays hidden.

## The finding

In 24 serials from *Die Gartenlaube*, 11 of 317 printed breaks ended on a question (3.5%). Ordinary paragraphs in the same serials did so 14.6% of the time. Endings are sorted by punctuation, and breaks show where a magazine stopped, not what kept readers. `pipeline/endings.csv` lists every ending counted.

## Rebuild the data

Needs only Python 3. Wikisource limits fast requests, so the scripts wait between pages and the first run is slow.

```
python -X utf8 pipeline/build_corpus.py de    # then fr, then es
python -X utf8 pipeline/measure.py            # results.json and endings.csv
python -X utf8 pipeline/make_rounds.py        # site/rounds.js
```

`make_rounds.py` copies every original line from the source by position. It stops if a line does not match or if the scene crosses a page nobody has transcribed.

## Sources and licence

The novels are in the public domain. Transcriptions come from [Wikisource](https://wikisource.org/) contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the excerpts in `site/rounds.js` and `pipeline/endings.csv` are shared under the same licence. The English translations were made with AI. Built with Claude Code.
