"""Do printed instalment breaks look different from ordinary paragraph ends?
Every count is per printed break; duplicates and breaks next to untranscribed pages are excluded."""
import glob, json, pathlib, random, re, statistics as st
HERE=pathlib.Path(__file__).parent; GAP="[[untranscribed page]]"
def kind(t):
    t=t.strip(); bare=re.sub(r"[\"»”“’')\]\s]+$","",t)
    if bare.endswith("?"): return "question"
    # „…?“ fragte sie hastig. A spoken question or cry with a short tag after it still ends on that line.
    tag=re.search(r"([?!])[“\"»”]\s+[^„“\"«»?!]{1,70}[.:]$",t)
    if tag: return "question" if tag[1]=="?" else "exclamation"
    if bare.endswith("!"): return "exclamation"
    if re.search(r"(…|\.\.\.|—|–|-)$",bare): return "breaks off"
    return "speech" if re.search(r"[\"»”“]$",t) or re.match(r"[—–-]",t) else "narration"
OPEN={"question","exclamation","breaks off"}
rows=[]; lengths=[]; info=[]; endings=[]
from extract import clean
for f in sorted(glob.glob(str(HERE/"serials"/"*.json"))):
    if pathlib.Path(f).name.startswith("_"): continue
    d=json.loads(pathlib.Path(f).read_text("utf-8")); P=[clean(p["paras"])[0] for p in d["parts"]]; cuts=[]
    base=[kind(x) for p in P for x in p[:-1] if x!=GAP and len(x)>20]
    for i,(a,b) in enumerate(zip(P,P[1:])):
        if len(a)<5 or len(b)<2 or a[-1]==GAP or b[0]==GAP: continue
        if a[-1].rstrip()[-1].isalpha(): continue   # text from a neighbouring article, not an ending
        cuts.append(kind(a[-1])); endings.append((d['lang'],d['title'],d['parts'][i]['label'],kind(a[-1]),a[-1][-160:]))
    lengths+=[sum(len(x.split()) for x in p) for p in P if GAP not in p and len(p)>4] if d["lang"]=="de" else []
    if cuts: rows.append((d["lang"],d["title"],cuts,base)); info.append((d["lang"],d["title"],d["year"],len(cuts)))
def share(xs,s): return sum(x in s for x in xs)/len(xs)
def compare(rows,want):
    """Share of breaks of the wanted kind, against ordinary paragraph ends in the same novels."""
    n=[len(r[2]) for r in rows]; hit=[sum(k in want for k in r[2]) for r in rows]; base=[share(r[3],want) for r in rows]
    T=sum(n); ids=range(len(rows)); rng=random.Random(1866); N=4000; diff=[]; sims=[]
    for _ in range(N):
        pick=[rng.choice(ids) for _ in ids]
        diff.append((sum(hit[i] for i in pick)-sum(n[i]*base[i] for i in pick))/sum(n[i] for i in pick))
        sims.append(sum(rng.random()<base[i] for i in ids for _ in range(n[i])))
    diff.sort(); H=sum(hit); lo=(sum(x<=H for x in sims)+1)/(N+1); hi=(sum(x>=H for x in sims)+1)/(N+1)
    return dict(count=H,breaks=T,at_cut=round(H/T,3),elsewhere=round(sum(a*b for a,b in zip(n,base))/T,3),
      diff_ci95=[round(diff[int(N*.025)],3),round(diff[int(N*.975)],3)],p_two_sided=round(min(1,2*min(lo,hi)),4),
      novels_lower=sum(h/m<b for h,m,b in zip(hit,n,base)),novels=len(rows))
de=[r for r in rows if r[0]=="de"]
K=["question","exclamation","breaks off","speech","narration"]
res={"source":"Die Gartenlaube","kinds":{k:compare(de,{k}) for k in K},"open_endings":compare(de,OPEN),
 "without_letters_novel":{k:compare([r for r in de if "Haushalt" not in r[1]],{k}) for k in ("question","narration")},
 "median_words_per_instalment":round(st.median(lengths)),"instalments_counted":len(lengths),"serials":info,
 "not_tested":"French and Spanish: too few breaks (%d)"%sum(len(r[2]) for r in rows if r[0]!="de")}
(HERE/"results.json").write_text(json.dumps(res,ensure_ascii=False,indent=1),"utf-8")
import csv
with open(HERE/"endings.csv","w",encoding="utf-8-sig",newline="") as fh:
    w=csv.writer(fh); w.writerow(["language","serial","part","ends_on","last_160_characters"]); w.writerows(endings)
if __name__=="__main__":
    for k,v in {**res["kinds"],"open":res["open_endings"],**{"nl_"+k:v for k,v in res["without_letters_novel"].items()}}.items(): print(k,v)
    print(res["median_words_per_instalment"],res["instalments_counted"],res["not_tested"])
