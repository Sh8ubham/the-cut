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

The site is plain HTML, CSS and JavaScript, with no build step and no AI calls.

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
