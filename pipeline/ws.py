"""Polite, cached client for the Wikisource APIs (one request at a time, spaced out)."""
import hashlib, json, pathlib, time, urllib.parse, urllib.request, urllib.error
CACHE = pathlib.Path(__file__).parent / ".cache"; CACHE.mkdir(exist_ok=True)
UA = "the-cut-serial-fiction/0.1 (educational prototype)"
_last = 0.0
def api(lang, **params):
    global _last
    params = {"format": "json", "formatversion": "2", "maxlag": "5", **params}
    url = f"https://{lang}.wikisource.org/w/api.php?" + urllib.parse.urlencode(sorted(params.items()))
    f = CACHE / (hashlib.sha1(url.encode()).hexdigest() + ".json")
    if f.exists(): return json.loads(f.read_text("utf-8"))
    for attempt in range(4):
        time.sleep(max(0, 2.0 - (time.time() - _last)))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                body = r.read().decode("utf-8")
            _last = time.time(); data = json.loads(body)
            if "error" in data: raise ValueError(data["error"].get("code"))
            f.write_text(body, "utf-8"); return data
        except (urllib.error.HTTPError, ValueError) as e:
            wait = int(getattr(e, "headers", None) and e.headers.get("Retry-After") or 0) or 5 * (attempt + 1)
            _last = time.time(); time.sleep(min(wait, 30)); err = e
    raise RuntimeError(f"{lang} API failed: {err}")
def search(lang, q, ns=0, n=20):
    return api(lang, action="query", list="search", srsearch=q, srnamespace=ns, srlimit=n)["query"]
def wikitext(lang, title):
    p = api(lang, action="query", prop="revisions", rvprop="content|ids", rvslots="main", titles=title, redirects=1)["query"]["pages"][0]
    if "missing" in p: return None
    return p["revisions"][0]["slots"]["main"]["content"]
