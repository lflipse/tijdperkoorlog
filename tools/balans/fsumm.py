import json,sys,math,statistics as S,collections
from obj import p
def fun(f,show=True):
  a=json.load(open(f));M=collections.defaultdict(list)
  for g in a:
    q=p(g);M[(g['a'],g['b'])].append(q);M[(g['b'],g['a'])].append(1-q)
  names=sorted({g['a'] for g in a}|{g['b'] for g in a})
  avg={r:100*S.mean([S.mean(M[(r,c)]) for c in names if c!=r]) for r in names}
  first=S.median([min(x['first'] for x in g['stat'] if x['first']>=0) if any(x['first']>=0 for x in g['stat']) else 1200 for g in a])
  evo=[e for g in a for e in g['evo']];gen1=S.median(evo)/60
  gpm=S.median([x['gold0']/(e/60) for g in a for x,e in zip(g['stat'],g['evo']) if e>10])
  kv=[x['kv'] for g in a for x in g['stat']];tot=sum(k['u']+k['t']+k['s'] for k in kv)
  sp=100*sum(k['s'] for k in kv)/tot;tu=100*sum(k['t'] for k in kv)/tot
  roi=sum(x['kv']['t'] for g in a for x in g['stat'] if x['tspend']>0)/max(1,sum(x['tspend'] for g in a for x in g['stat']))
  op=100*sum(g['w']<0 for g in a)/len(a);med=S.median([g['t']/60 for g in a])
  pw=[p(g) if g['a']=='push' else 1-p(g) for g in a if {g['a'],g['b']}=={'push','wait'}]
  cr=S.mean([g['fr']['cross'] for g in a if g.get('fr')] or [0]);mid=100*S.mean([g['fr']['mid'] for g in a if g.get('fr')] or [0])
  cb=[(1-p(g)) if g['sn']['l3']>0 else p(g) for g in a if g.get('sn') and g['sn']['l3'] is not None and abs(g['sn']['l3'])>.3]
  lc=S.mean([g['sn']['lc'] for g in a if g.get('sn')] or [0])
  KT=[0,0,0];UT=[0,0,0]
  for g in a:
    for x in g['stat']:
      if 'kt' in x:
        for i in range(3):KT[i]+=x['kt'][i];UT[i]+=x['ut'][i]
  eff=[round(KT[i]/UT[i],2) if UT[i] else None for i in range(3)]
  ts=sorted(g['t']/60 for g in a);q=lambda pp:ts[min(len(ts)-1,int(pp*len(ts)))]
  ag=round(avg['adapt']-avg['fixed']) if 'adapt' in avg and 'fixed' in avg else None
  sty=[v for k,v in avg.items() if k not in('adapt','fixed')]
  TS=sum(x['tspend'] for g in a for x in g['stat']);US=sum(sum(x.get('ut',[0])) for g in a for x in g['stat'])
  r=dict(tshare=round(100*TS/max(1,TS+US)),agency=ag,maxw=round(max(sty)),n40=sum(v>=40 for v in sty),eff=eff,p25=round(q(.25),1),p75=round(q(.75),1),comeback=round(100*S.mean(cb)) if cb else None,leadch=round(lc,1),pushwait=round(100*S.mean(pw)) if pw else None,cross=round(cr,1),mid=round(mid),avg={k:round(v) for k,v in avg.items()},open=round(op),med=round(med,1),first=round(first),gen1=round(gen1,1),gpm=round(gpm),spec=round(sp),turkill=round(tu),roi=round(roi,2))
  if show:print(json.dumps(r))
  return r
if __name__=='__main__':
  for f in sys.argv[1:]:fun(f)
