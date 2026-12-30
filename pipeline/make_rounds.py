"""Build site/rounds.js from the source serials. Every original line is copied from the source by
position, never typed by hand; only the English translations, contexts and notes are written here."""
import json, pathlib, re
from extract import clean, gartenlaube, stream, GAP
HERE=pathlib.Path(__file__).parent
_c={}
def parts(key):
    if key in _c: return _c[key]
    if key=="goldelse": v=[clean(p["raw"])[0] for p in gartenlaube("Goldelse")]
    else:
        lang,pages=PAGES[key]; v=[clean([t for k,t in stream(lang,p) if k=="p"])[0] for p in pages]
    _c[key]=v; return v
PAGES={
 "mauprat":("fr",[f"Mauprat (RDDM)/{i}" for i in range(1,5)]),
 "ville":("fr",[f"La Ville noire (RDDM)/{i}" for i in range(1,4)]),
 "tamaris":("fr",[f"Tamaris (RDDM)/0{i}" for i in range(1,5)]),
 "fe":("es",["La Fe del Amor, Capítulo I","La Fe del Amor, Capítulo II","La Fe del Amor, Capítulos III-IV"]),
}
WORK={
 "goldelse":dict(title="Goldelse",author="E. Marlitt",year=1866,mag="Die Gartenlaube",url="https://de.wikisource.org/wiki/Goldelse"),
 "mauprat":dict(title="Mauprat",author="George Sand",year=1837,mag="Revue des Deux Mondes",url="https://fr.wikisource.org/wiki/Mauprat_(RDDM)"),
 "ville":dict(title="La Ville noire",author="George Sand",year=1860,mag="Revue des Deux Mondes",url="https://fr.wikisource.org/wiki/La_Ville_noire_(RDDM)"),
 "tamaris":dict(title="Tamaris",author="George Sand",year=1862,mag="Revue des Deux Mondes",url="https://fr.wikisource.org/wiki/Tamaris_(RDDM)"),
 "fe":dict(title="La fe del amor",author="Manuel Fernández y González",year=1870,mag="La Ilustración Española y Americana",url="https://es.wikisource.org/wiki/La_Fe_del_Amor"),
}
# Beat: (position, english, options). Negative positions count back from the printed break; 0, 1, 2... follow it.
# keep = pieces of a long paragraph to show, as (start, end) markers. An omission is always shown as […].
def B(pos,en,**o): return dict(pos=pos,en=en,**o)
ROUNDS=[
 dict(id="de-1",lang="de",work="goldelse",brk=13,when={"de":"Heft 15, 1866","en":"issue 15, 1866"},
  context={"de":"Die kranke Helene liebt ihren Vetter Hollfeld. Er hat ihr gerade erklärt, dass er eine andere heiraten will.","en":"Helene, who is ill, loves her cousin Hollfeld. He has just told her he means to marry someone else."},
  note={"de":"Die Redaktion hörte auf, bevor Hollfeld draußen sein wahres Gesicht zeigt. Der Verdacht blieb, die Bestätigung kam erst im nächsten Heft.","en":"The magazine stopped before Hollfeld shows his real face outside the door. Readers were left with a suspicion, and the proof came in the next issue."},
  beats=[
   B(-7,"“And do you feel strong enough to live beside a wife who does not have your heart?”"),
   B(-6,"He wisely held back a mocking smile, for Helene’s eyes were fixed on his lips."),
   B(-5,"“I can do anything I want to,” he answered, “and having you near will give me strength… But I ask one thing of you: say nothing yet to my mother about this important matter. […]”",keep=[("„Ich kann","wichtigen Angelegenheit.")],end_cut=True),
   B(-2,"“But Helene, what are you thinking of?” cried Hollfeld, hiding his impatience only with effort. “Who thinks of death at your age! … We want to live, live, and in time be truly happy, I am quite sure of it… I will leave you alone now. Think it over, and you will come to the same conclusion as I have.”"),
   B(-1,"He pressed her hands tenderly to his lips, breathed a kiss on her forehead, which he had never done before, took his hat and quietly left the room."),
   B(0,"Outside, with only the door between him and poor deceived Helene, Hollfeld smiled slyly and snapped his fingers. How mean and knavish he looked at that moment! He was exceedingly pleased with himself… […]",keep=[("Draußen","zufrieden mit sich selbst…")],end_cut=True),
   B(2,"As soon as he had left the room, Helene staggered to the door and pushed the bolt across. Only now did she give way completely to her despair."),
  ]),
 dict(id="de-2",lang="de",work="goldelse",brk=10,when={"de":"Heft 12, 1866","en":"issue 12, 1866"},
  context={"de":"Elisabeth bringt keinen Glückwunsch heraus. Herr von Walde schlägt vor, ihn ihr vorzusprechen.","en":"Elisabeth cannot get her good wishes out. Herr von Walde offers to say them for her to repeat."},
  note={"de":"Der entscheidende Satz bricht ab, dann platzt jemand herein. Die Zeitschrift hörte bei der Störung auf, nicht beim Satz.","en":"The sentence that matters breaks off, then someone bursts in. The magazine stopped on the interruption, not on the broken sentence."},
  beats=[
   B(-7,"She turned pale at these words and stopped without meaning to."),
   B(-6,"“You will?” he asked more gently. […] “Then let me make you an offer… I will say the good wishes to you, roughly as I had hoped to hear them from your lips, but on one condition: you repeat them word for word.”",keep=[("„Sie wollen?“ frug er milder.","er milder."),("„Nun, dann will","nachsprechen.“")]),
   B(-5,"Now a smile appeared on Elisabeth’s face again, and she nodded."),
   B(-4,"“First you give the… the friend your hand,” he began, and took her hand in his. She trembled but did not draw it back. “And you say: […] ‘It is my own unshakeable wish and will that it never leave you again. Here is my hand as the pledge of an unspeakable happiness.’”",keep=[("„Zuerst","und spricht:"),("Es ist mein eigener","Glückes.‘“")]),
   B(-3,"Until then she had faithfully repeated these very strange good wishes. At the last sentence she stepped back in surprise and hesitated. But he seized her other hand too and urged her: “Go on, go on!”"),
   B(-2,"“Here is my…” she began at last."),
   B(-1,"“How delightful, Herr von Walde,” Cornelie’s voice suddenly called through the bushes, “that we should meet you here! Now I shall have the triumph of being welcomed with music at your side!”"),
   B(0,"Never in her whole life had Elisabeth seen such a terrible change in a human face as the one that came over Herr von Walde when Fräulein von Quittelsdorf suddenly appeared. […]",keep=[("Nie in ihrem","vor sich ging.")],end_cut=True),
   B(1,"“What a face, Herr von Walde!” cried Fräulein von Quittelsdorf, jumping into the middle of the path. “Really, you look at us as if we were bandits after your life, or at least your most precious possessions!”"),
  ]),
 dict(id="de-3",lang="de",work="goldelse",brk=15,when={"de":"Heft 17, 1866","en":"issue 17, 1866"},
  context={"de":"Elisabeth hat sich vor einer Verfolgerin auf einen Turm im Wald gerettet. Jetzt ist die Frau fort.","en":"Elisabeth has escaped a pursuer by climbing a tower in the forest. The woman has now gone."},
  note={"de":"Kein Schrei, keine Frage. Die Zeitschrift hörte auf, als es still und dunkel wurde und niemand sie hören konnte.","en":"No scream and no question. The magazine stopped as it grew quiet and dark, with nobody near enough to hear her."},
  beats=[
   B(-5,"[…] To her horror she found that the bolt had sprung across. It had protected her bravely, but now it also held her prisoner. However she tried and strained, it would not move. Exhausted and disheartened, the girl at last let her hands fall.",keep=[("Mit Schrecken","Hände sinken.")]),
   B(-4,"What now? She thought anxiously of her parents, who must already be worried that she had not come, for of course she had meant to be at the burial."),
   B(-2,"Elisabeth gave up at once any hope of being seen, and her faint cry for help, she told herself, was bound to go unheard. The tower lay deep in the forest and no busy road passed near it. As evening fell, who would still walk the silent paths that led nowhere but to the Nuns’ Tower?"),
   B(-1,"She tried all the same and sent a call out into the air. How weak it sounded! […] It had only startled a few ravens close by, which now flew croaking over the girl’s head. Then it was quiet again, eerily quiet. […] In the west a faint red still glowed, softly edging a few small clouds, but the forest already lay in deep evening shadow.",keep=[("Trotzdem machte","klang er!"),("er hatte nur","schaurig still."),("Im Westen","Abendschatten.")]),
   B(0,"Helpless, Elisabeth walked up and down the platform of the Nuns’ Tower. […] At last she gave up and sat down on the bench […].",keep=[("Rathlos","hin und her."),("Endlich gab","auf die Bank,")],end_cut=True),
   B(1,"She was not afraid of having to spend the night up here, for they would surely search the forest for her. But until they found her in her prison, what hours of agonising uncertainty and fear her family would have to live through!"),
  ]),
 dict(id="fr-1",lang="fr",work="ville",brk=1,when={"fr":"deuxième partie, 1860","en":"part two, 1860"},
  context={"fr":"Sept-Épées, jeune armurier ambitieux, tente de vendre la production de son atelier, qu’il a laissé à un contremaître.","en":"Sept-Épées, an ambitious young armourer, is on the road selling what his workshop makes. He has left a foreman in charge."},
  note={"fr":"La revue annonce un désastre et s’arrête avant de dire lequel. Il fallait attendre la livraison suivante pour entrer dans l’atelier.","en":"The magazine announces a disaster and stops before saying what it is. Readers had to wait for the next part to see inside the workshop."},
  beats=[
   B(-4,"[…] “Didn’t Tonine tell me I must persevere? She would surely despise me if I gave up and went to cry at her door like a beaten dog. Come now! Perhaps a day will come when she sees who I am, when facts will convince her better than fine words could move her!”",keep=[("Tonine ne m’a-t-elle","l’attendrir !")]),
   B(-3,"Sept-Épées had not made his dreams of comfort come true. He had neither strong mules to carry his goods nor a good little horse to carry him to see the retailers. He went along the roads on foot, gloomy, haughty and in no mood to win customers by persuasion."),
   B(-2,"And so he did little business. He had been quite wrong the day he thought himself made for trade. […]",keep=[("Aussi fit-il","propre au commerce.")],end_cut=True),
   B(-1,"One day Sept-Épées came back to the workshop, very unhappy with his situation, and found things there in a state that finished dismaying him."),
   B(1,"Va-sans-Peur was a very honest man, devoted to his duty, but very hot-tempered when the work got on his nerves. […] In short, the workshop was almost deserted when Sept-Épées came back from one of his rounds on the plain […].",keep=[("Va-sans-Peur était","excitait les nerfs."),("Bref, l’atelier","Sept-Épées y rentra,")],end_cut=True),
   B(2,"At that moment Sept-Épées could not help missing the peaceable Audebert […]. By trying to do too well, Va-sans-Peur had made a desert around him.",keep=[("Sept-Épées fut obligé","pacifique Audebert,"),("Va-sans-Peur, pour vouloir","autour de lui.")]),
  ]),
 dict(id="fr-2",lang="fr",work="tamaris",brk=2,when={"fr":"troisième partie, 1862","en":"part three, 1862"},
  context={"fr":"Un médecin aime la marquise en secret. Elle est promise à un autre, et elle vient de lui avouer qu’elle a peur.","en":"A doctor is secretly in love with the marquise. She is promised to someone else, and has just told him she is afraid."},
  note={"fr":"Pas de coup de théâtre. La revue s’est arrêtée sur un homme qui cache ses larmes, alors que la marquise a promis de tout lui dire demain.","en":"No twist here. The magazine stopped on a man hiding his tears, just after the marquise promised to tell him more tomorrow."},
  beats=[
   B(-3,"And as she was still crying […] and broke off to tell me, in a faltering voice, that I was the best of men, I scolded her for speaking to me like that. […]",keep=[("Et comme elle pleurait encore","pleurait encore"),("en m’interrompant pour","me parler ainsi.")],end_cut=True),
   B(-2,"I no longer know what else I said to her. […] Then she stood up and said: “You have done me a good I cannot tell you about now. Here comes Paul. Go, he must not see you crying. I have many things to tell you, and the baron too, tomorrow! … or the day after! […] In the name of a friendship whose pact is sacred from today, I forbid it.”",keep=[("Je ne sais ce que","dis encore."),("Puis elle se leva","après demain !"),("Au nom d’une amitié","je vous le défends.")]),
   B(-1,"She went to meet Paul. I ran and shut myself in my room. I was broken, I could no longer see, tears were choking me, and I felt as weak as a child."),
   B(0,"I could not dine with the baron. I claimed a violent migraine. He was worried and came several times to see me. […] Two hours later the baron came back, questioned me and, thinking me better, said he would wait until the next day to talk to me about some interesting things.",keep=[("Je ne pus dîner","fois me voir."),("Deux heures après","choses intéressantes.")]),
   B(1,"“Yes, yes,” I answered. “Just now I really need rest. Tomorrow I shall be all yours.”"),
  ]),
 dict(id="fr-3",lang="fr",work="mauprat",brk=2,when={"fr":"troisième partie, 1837","en":"part three, 1837"},
  context={"fr":"Caché dans un massif, Bernard écoute un moine parler à l’abbé. Il a reconnu son oncle, Jean Mauprat.","en":"Hidden in the bushes, Bernard listens to a monk talking with the abbé. He has recognised his uncle, Jean Mauprat."},
  note={"fr":"L’avertissement ne suffisait pas. La revue a gardé une phrase de plus, qui dit au lecteur que l’abbé a raison sans dire pourquoi.","en":"The warning was not enough. The magazine kept one more line, which tells readers the abbé is right without telling them why."},
  beats=[
   B(-6,"“May I ask,” said the abbé, “what you have to do with this young man today? Are you not afraid that he will refuse to see you, embittered by the ill treatment he was not spared at La Roche-Mauprat?”"),
   B(-5,"“I am certain he will refuse, for I know the hatred he bears me,” said the Trappist, turning once more towards the place where I was. “But I hope you will persuade him to grant me this meeting, for you are generous and good, Monsieur l’abbé. […]”",keep=[("— Je suis certain","monsieur l’abbé.")],end_cut=True),
   B(-2,"[…] “Do not despise the weakness of your enemy. Who knows what cunning and hatred can do? They can take the place of the just man and throw him on the dunghill. They can cast their crime on someone else, and soil the robe of innocence with their shame. You may not be finished with the Mauprats!”",keep=[("ne méprisez pas la faiblesse","avec les Mauprat !")]),
   B(-1,"The poor abbé did not know how truly he spoke."),
   B(0,"After careful thought about what the Trappist probably intended, I decided I must grant the meeting he had asked for. […] So the very next day I went to the town, towards the end of vespers, and rang, not without emotion, at the Carmelites’ door.",keep=[("Après avoir réfléchi","l’entrevue demandée."),("Je me rendis donc","porte des carmes.")]),
   B(1,"The refuge the Trappist had chosen was one of those countless mendicant communities that France used to feed. […]",keep=[("La retraite choisie","France nourrissait ;")],end_cut=True),
  ]),
 dict(id="es-1",lang="es",work="fe",brk=1,when={"es":"final del capítulo II, 1870","en":"end of chapter II, 1870"},
  context={"es":"Gabriela, casada, se ve en secreto con Esteban. El pueblo entero lo sabe, y ella teme a su marido.","en":"Gabriela is married and meets Esteban in secret. The whole town knows, and she is afraid of her husband."},
  note={"es":"La revista no paró en el juramento de venganza. Dejó al marido galopando hacia Madrid, así que quien leía sabía que algo venía, pero no qué.","en":"The magazine did not stop on the oath of revenge. It left the husband galloping to Madrid, so readers knew something was coming but not what."},
  beats=[
   B(-7,"“Yes, yes, it is horrible!” Gabriela cried, weeping. “They have spied on us! They know everything! […] Tomorrow he will know, and when he does!… Save me, Esteban, save me, you who have ruined me! […]”",keep=[("—¡Sí, sí, horrible!","lo saben todo!"),("¡mañana lo sabrá él","me has perdido!")],end_cut=True),
   B(-5,"It was very late when they went back, she to her farm and he to the town."),
   B(-4,"They had hardly gone when a tall, stiff man, on whose face the moon showed a terrifying expression, rose from the undergrowth a short way from where the two lovers had been sitting."),
   B(-3,"That man was Juan el Pintado."),
   B(-2,"“So it was true?” he exclaimed in a tight, terrible voice. “Very well, I will take a revenge such as no one has ever taken!”"),
   B(-1,"Then he came out from among the old walls, went along a path, entered a thicket, untied a horse that was there, reached the main road and galloped away towards Madrid."),
   B(1,"Such was the situation of some of the people who were at the Salve of Our Lady of Butarque."),
   B(2,"Why was Esteban going there when the Salve was almost over? He was looking for doña Eufemia, whom he never managed to see at home. The old woman shut herself in tight and it was no use calling."),
  ]),
 dict(id="es-2",lang="es",work="fe",brk=0,when={"es":"final del capítulo I, 1870","en":"end of chapter I, 1870"},
  context={"es":"De noche, Elena habla con Esteban por encima de la tapia de su casa. Él quiere pedir su mano.","en":"At night, Elena talks to Esteban over her garden wall. He wants to ask for her hand."},
  note={"es":"Fue un final feliz, y aun así dejó dos cosas pendientes: la visita a la tía y el miedo de Elena a ese lugar.","en":"It was a happy ending that still left two things open: the visit to the aunt, and Elena’s fear of that place."},
  beats=[
   B(-7,"“My aunt is very strict.”"),
   B(-6,"“What does that matter?”"),
   B(-5,"“She will want to know how you behave. If your record is not spotless, do not take that step. I could be forgiving, I could wait until experience showed me that you truly loved me, but my aunt…”"),
   B(-3,"“No, no. I am worried for you too. This place is very lonely and very frightening. It feels like a bad omen. I am afraid. Do not press me, do not make me think badly of you. Goodbye.”"),
   B(-2,"“Ah, as you wish, but until tomorrow!”\n“One word: at midday I will come to see your aunt, and at midnight to see you.”\n“Oh, what madness! Goodbye! Be careful on the road.”\n“Oh, my angel!”"),
   B(-1,"Elena disappeared down the ladder she had used to look over the wall, and Esteban, dreaming of his love, went back to town drunk with happiness."),
   B(1,"The next day, dressed in his best, at midday, when the children were coming out of school, Esteban went to the house at La Enramadilla.",keep=[("Al día siguiente y vestido","Enramadilla.")]),
   B(2,"He found Elena sitting at the door, sewing."),
   B(3,"The girl blushed deeply when she saw Esteban, and before he could greet her she went inside."),
  ]),
 dict(id="es-3",lang="es",work="fe",brk=2,when={"es":"final de la entrega III-IV, 1870","en":"end of instalment III-IV, 1870"},
  context={"es":"Esteban sale de noche a caballo. Le han advertido que alguien quiere hacerle daño.","en":"Esteban rides out at night. He has been warned that someone means him harm."},
  note={"es":"Un grito en la oscuridad y nada más. El texto de la siguiente entrega no está transcrito en Wikisource, así que nosotros tampoco sabemos quién gritó.","en":"A shout in the dark and nothing more. The next instalment has not been transcribed on Wikisource, so we do not know who shouted either."},
  beats=[
   B(-7,"Esteban urged on the mare, which was big and strong. He crossed the town and came out onto the main road."),
   B(-6,"It was dark and deserted. The trees looked like great sinister ghosts, the fields were lost in shadow, and the stars barely shone in a gloomy sky."),
   B(-5,"For half a league nothing happened."),
   B(-4,"Esteban, troubled by old Loperas’s advice and by a vague foreboding, carried a pistol in his hand."),
   B(-3,"When he reached the bad crossing at the Butarque stream, Esteban cocked the pistol."),
   B(-2,"At that moment, from the gloomy thicket came an anguished voice that said:"),
   B(-1,"“Murderers! Thieves!”"),
  ]),
]
def tidy(t):
    t=t.replace(".…„begann","…“ begann").replace(" ,",",")
    return re.sub(r"\s+"," ",t).strip()
def cutout(text,keep):
    pieces=[]; at=0
    for start,end in keep:
        i=text.find(start,at); j=text.find(end,i if i>=0 else 0)
        assert i>=0 and j>=0,(start,end,text[:200]); j+=len(end); pieces.append((i,j)); at=j
    out="" if pieces[0][0]==0 else "[…] "
    out+=" […] ".join(text[i:j] for i,j in pieces)
    return out+("" if pieces[-1][1]>=len(text) else " […]")
def build():
    data={"de":[],"fr":[],"es":[]}
    for r in ROUNDS:
        P=parts(r["work"]); A=P[r["brk"]]; N=P[r["brk"]+1] if r["brk"]+1<len(P) else []
        lo=min(b["pos"] for b in r["beats"]); hi=max(b["pos"] for b in r["beats"])
        assert GAP not in A[lo:] and GAP not in N[:hi+1], ("window crosses an untranscribed page",r["id"])
        beats=[]; cut=None; prev=None
        for b in r["beats"]:
            raw=A[b["pos"]] if b["pos"]<0 else N[b["pos"]]
            o=cutout(tidy(raw),b["keep"]) if "keep" in b else tidy(raw)
            if r["id"]=="es-2" and b["pos"]==-2: o=o.replace(" —","\n—")
            assert o.endswith("[…]")==bool(b.get("end_cut")),(r["id"],b["pos"],o[-60:])
            beats.append({"o":o,"e":b["en"],**({"open":True} if b.get("end_cut") else {})})
            # Paragraphs left out between two shown ones are marked for the reader.
            if prev is not None and (prev<0)==(b["pos"]<0) and b["pos"]-prev>1: beats[-1]["gap"]=True
            prev=b["pos"]
            if b["pos"]<0: cut=len(beats)-1
        assert not beats[cut].get("open")
        w=WORK[r["work"]]
        data[r["lang"]].append({"id":r["id"],"lang":r["lang"],**w,"when":r["when"],"context":r["context"],"note":r["note"],"cut":cut,"beats":beats})
    return data
if __name__=="__main__":
    d=build(); first=parts('goldelse')[0][-1]
    assert first.endswith('fragte sie hastig.')
    out=HERE.parent/"site"/"rounds.js"
    out.write_text("// Generated by pipeline/make_rounds.py. Do not edit by hand.\nexport const ROUNDS = "+json.dumps({"opening":{"o":first},**d},ensure_ascii=False,indent=1)+";\n","utf-8")
    for l in d.values():
        for r in l:
            print(r["id"],r["title"],"cut after",r["cut"],"of",len(r["beats"]))
            for i,b in enumerate(r["beats"]): print("   ","✂" if i==r["cut"] else " ",b["o"][:110],"...",b["o"][-60:])
