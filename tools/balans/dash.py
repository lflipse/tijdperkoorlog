import json,sys,statistics as S,collections,nash
def econ(a):
  K=[0]*5;Gp=[0]*5;T=[0]*5
  for g in a:
    for x in g['stat']:
      for i in range(5):K[i]+=x['kgS'][i];Gp[i]+=x['gpS'][i];T[i]+=x['tS'][i]
  return [60*(K[i]+Gp[i])/T[i] if T[i]>30 else None for i in range(5)]
res={}
for f in sys.argv[1:]:
  a=json.load(open(f));n,P=nash.matrix(f);x=nash.nash(P)
  avg={n[i]:100*P[i].mean() for i in range(len(n))};mix={n[i]:round(100*x[i]) for i in x.argsort()[::-1] if x[i]>.03}
  dec=[g for g in a if g['w']>=0];late=100*sum(g['endSt']>=3 for g in dec)/max(1,len(dec))
  stall=100*sum(g['pt']['stall']>=120 for g in a)/len(a);open_=100*sum(g['w']<0 for g in a)/len(a)
  top=max(avg,key=avg.get);res[f]=dict(mix=mix,n=len(mix),top=top,topv=round(avg[top]),wait=round(avg['wait']),late=round(late),stall=round(stall),open=round(open_),econ=econ(a))
for f,r in res.items():
  print(f"== {f}\n Strategieruimte: {r['n']} strategieën in optimale mix {r['mix']}\n Dominantie: hoogste gemiddelde {r['top']} {r['topv']}% (afwachten {r['wait']}%)\n Afloop: {r['late']}% beslist in laatste twee generaties, patstelling {r['stall']}%, niet beslist na 25 min {r['open']}%")
fs=list(res)
if len(fs)==2:
  A,B=res[fs[0]]['econ'],res[fs[1]]['econ']
  print(' Economie B t.o.v. A per generatie:',' | '.join(f"gen{i+1} {round(100*(B[i]/A[i]-1)):+d}%" for i in range(5) if A[i] and B[i]))
