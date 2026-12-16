import json,sys,statistics as S,collections,nash
from obj import p
for f in sys.argv[1:]:
  a=json.load(open(f));n,P=nash.matrix(f);x=nash.nash(P);vs=P@x
  mix={n[i]:round(100*x[i]) for i in x.argsort()[::-1] if x[i]>.03}
  avg={n[i]:round(100*P[i].mean()) for i in range(len(n))}
  last=100*sum(g['pt']['maxSt']>=4 for g in a)/len(a)
  dec=collections.Counter(g['endSt'] for g in a if g['w']>=0)
  stall=100*sum(g['pt']['stall']>=120 for g in a)/len(a)
  stshare=100*sum(g['pt']['stall'] for g in a)/sum(g['t'] for g in a)
  op=100*sum(g['w']<0 for g in a)/len(a);t=sorted(g['t']/60 for g in a)
  print(f"== {f}\n Nash-mix {mix}\n tegen mix: wait {round(100*vs[n.index('wait')])} tank {round(100*vs[n.index('tank')])} tankrange {round(100*vs[n.index('tankrange')])} | gem tank {avg['tank']} tankrange {avg['tankrange']} wait {avg['wait']}")
  print(f" laatste gen beide: {last:.0f}% | beslist in generatie {dict(sorted(dec.items()))} | patstelling(>=2min stil): {stall:.0f}% van potjes, {stshare:.0f}% van speeltijd | niet beslist na 40 min {op:.0f}% | duur p25/50/75 {t[len(t)//4]:.1f}/{S.median(t):.1f}/{t[3*len(t)//4]:.1f}")
