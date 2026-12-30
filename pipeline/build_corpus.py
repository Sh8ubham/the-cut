"""Collect fiction serials with printed instalment breaks -> pipeline/serials/*.json"""
import json, re, sys
from ws import api, wikitext
from extract import stream, clean, gartenlaube, OUT
FICTION=re.compile(r"roman|novelle|erzählung|geschichte aus|criminal|kriminal",re.I)
FR=[("Mauprat (RDDM)","George Sand",1837),("Valvèdre (RDDM)","George Sand",1861),("Tamaris (RDDM)","George Sand",1862),("Antonia (RDDM)","George Sand",1862),("Césarine Dietrich (RDDM)","George Sand",1870),("La Ville noire (RDDM)","George Sand",1860),("Le Dernier Amour (RDDM)","George Sand",1866),("Malgrétout (RDDM)","George Sand",1870)]
ES=["La Fe del Amor, Capítulo I","La Fe del Amor, Capítulo II","La Fe del Amor, Capítulos II-III","La Fe del Amor, Capítulos III-IV","La Fe del Amor, Capítulos IV-V"]
def save(lang,title,author,year,source,parts):
    done=[]; seen=set()
    for label,raw in parts:
        paras,heads=clean(raw)
        # Some Wikisource pages exist twice under different names: count each instalment once.
        key=" ".join(paras[5:12])
        if key in seen: print("  duplicate part dropped:",label); continue
        seen.add(key)
        done.append({"label":label,"paras":paras,"heads":heads,"starts_with_heading":bool(heads and heads[0]==0)})
    slug=re.sub(r"\W+","-",title.lower()).strip("-")
    (OUT/f"{lang}-{slug}.json").write_text(json.dumps({"lang":lang,"title":title,"author":author,"year":year,"source":source,"parts":done},ensure_ascii=False),"utf-8")
    print(lang,title,len(done),"parts",sum(len(p["paras"]) for p in done),"paras",flush=True)
def de(limit):
    titles=json.loads((OUT/"_de_titles.json").read_text("utf-8")); pick=[]
    for i in range(0,len(titles),20):
        for p in api("de",action="query",prop="revisions",rvprop="content",rvslots="main",titles="|".join(titles[i:i+20]))["query"]["pages"]:
            w=p["revisions"][0]["slots"]["main"]["content"]; n=w.count("{{GartenlaubenFortsetzung")
            meta=" ".join(re.findall(r"\|(?:SONSTIGES|KURZBESCHREIBUNG|TITEL|Untertitel)=(.*)",w)[:4])
            if n>=5 and FICTION.search(meta):
                a=re.search(r"\|AUTOR=(?:\[\[(?:[^|\]]*\|)?)?([^\]\n]*)",w); y=re.search(r"\|JAHR=(\d{4})",w)
                pick.append((n+1,p["title"],a and a.group(1),y and int(y.group(1))))
    pick.sort(reverse=True); print(len(pick),"German fiction serials with 6+ instalments")
    for n,t,a,y in pick[:limit]:
        try:
            ps=gartenlaube(t)
            if len(ps)>=n*0.7: save("de",t,a,y,"Die Gartenlaube",[(p["label"],p["raw"]) for p in ps])
            else: print("skip",t,len(ps),"of",n)
        except Exception as e: print("ERR",t,e)
def fr():
    for t,a,y in FR:
        subs=[x["title"] for x in api("fr",action="query",list="allpages",apprefix=t+"/",aplimit=30)["query"]["allpages"]]
        subs=sorted([s for s in subs if re.search(r"/0?\d$",s)],key=lambda s:int(s.split("/")[-1]))
        if len(subs)<2: print("skip",t,subs); continue
        save("fr",t.replace(" (RDDM)",""),a,y,"Revue des Deux Mondes",[(s,[v for k,v in stream("fr",s) if k=="p"]) for s in subs])
def es(): save("es","La Fe del Amor","Manuel Fernández y González",1870,"La Ilustración Española y Americana",[(s,[v for k,v in stream("es",s) if k=="p"]) for s in ES])
{"de":lambda:de(24),"fr":fr,"es":es}[sys.argv[1]]()
