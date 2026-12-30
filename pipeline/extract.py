"""Pull serial novels apart at the instalment breaks their first publishers printed."""
import json, pathlib, re, sys
from html.parser import HTMLParser
from ws import api, wikitext
OUT = pathlib.Path(__file__).parent / "serials"; OUT.mkdir(exist_ok=True)
SKIP_CLASS = re.compile(r"noprint|ws-noexport|reference|mw-editsection|pagenum|PageNumber|headertemplate|header_notes|ws-summary|navigation|catlinks|toc\b", re.I)
VOID = {"br","img","hr","meta","link","input","wbr","source"}
class P(HTMLParser):
    """Flat stream of paragraphs, headings and id anchors, in reading order."""
    def __init__(s): super().__init__(); s.out=[]; s.buf=""; s.stack=[]; s.skip=0
    def flush(s):
        t=re.sub(r"\s+"," ",s.buf.replace("\u00ad","")).strip(); s.buf=""
        if t: s.out.append(["p",t])
    def handle_starttag(s,t,a):
        a=dict(a); 
        if a.get("id"): s.flush() if t in("p","div") else None; s.out.append(["id",a["id"]]) if re.match(r"\d{4} Heft",a["id"].replace("_"," ")) else None
        if t=="br": s.buf+=" "
        if t in VOID: return
        hide = t in("style","script","table","sup") or bool(SKIP_CLASS.search((a.get("class") or "")+" "+(a.get("id") or "")))
        s.stack.append((t,hide)); s.skip+=hide
        if t in("p","div","h1","h2","h3","h4","li","dd"): s.flush()
    def handle_endtag(s,t):
        if t in VOID or not any(x[0]==t for x in s.stack): return
        while s.stack:
            tag,h=s.stack.pop(); s.skip-=h
            if tag==t: break
        if t in("p","div","h1","h2","h3","h4","li","dd"): s.flush()
    def handle_data(s,d):
        if not s.skip: s.buf+=d
def stream(lang,title):
    h=api(lang,action="parse",page=title,prop="text",redirects=1,disablelimitreport=1)["parse"]["text"]
    p=P(); p.feed(h); p.flush(); return p.out
MARK=re.compile(r"^\W*(Fortsetzung( und Schluß)?( folgt)?|Schluß( folgt)?|Nachdruck verboten.*|Se continuará.*|Se concluirá.*|Continuaci[oó]n.*|La (suite|fin|dernière partie|seconde partie|deuxième partie|troisième partie|quatrième partie).*(prochain|n[°o]).*|(Première|Deuxième|Seconde|Troisième|Quatrième|Cinquième|Sixième|Dernière) partie\W*)\W*$",re.I)
HEAD=re.compile(r"^\W*([IVXLC]+|[ivxlc]+|\d{1,2})\W*$")
JUNK=re.compile(r"^(Nota: se ha|_+$|M\. Fernandez y González|George Sand\.?$|Page:Revue|NOVELA$|por$|DON MANUEL|LA FE DEL AMOR|Von .{3,40}\.$|(Roman|Novelle|Erzählung)\b.{0,60}$|\(?Alle Rechte)",re.I)
GAP="[[untranscribed page]]"
def clean(paras):
    out=[]; heads=[]
    for t in paras:
        t=re.sub(r"\[\d+\]|\{\{.*?\}\}","",t).strip()
        if "djvu/" in t: out.append(GAP); continue   # page never transcribed: the text is broken here
        if not t or MARK.match(t) or JUNK.match(t): continue
        if HEAD.match(t): heads.append(len(out)); continue
        out.append(t)
    return out,heads
def gartenlaube(title):
    parts=[]; cur=None; ids=set()
    for k,v in stream("de",title):
        if k=="id":
            if v in ids: continue
            ids.add(v); cur={"label":v.replace("_"," "),"raw":[]}; parts.append(cur)
        elif cur is not None: cur["raw"].append(v)
    return parts
if __name__=="__main__":
    titles,cont=[],{}
    for _ in range(3):
        d=api("de",action="query",list="embeddedin",eititle="Vorlage:GartenlaubenFortsetzung",einamespace=0,eilimit=500,**cont)
        titles+=[x["title"] for x in d["query"]["embeddedin"]]
        if "continue" not in d: break
        cont={"eicontinue":d["continue"]["eicontinue"]}
    (OUT/"_de_titles.json").write_text(json.dumps(titles,ensure_ascii=False,indent=0),"utf-8")
    print(len(titles),"pages use the continuation template"); print(" | ".join(titles[:60]))
