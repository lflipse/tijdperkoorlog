import json,math,statistics as S,collections
def p(g):
  if g['w']>=0: return 1.0 if g['w']==0 else 0.0
  d=3*(g['hp'][0]-g['hp'][1])+1.0*(g['st'][0]-g['st'][1])+1.5*math.log((g['wl'][0]+50)/(g['wl'][1]+50))+2*(g['adv'][0]-g['adv'][1])
  return 1/(1+math.exp(-d))
def stats(f):
  a=json.load(open(f));M=collections.defaultdict(list)
  for g in a:
    q=p(g);M[(g['a'],g['b'])].append(q);M[(g['b'],g['a'])].append(1-q)
  names=sorted({g['a'] for g in a});avg={r:100*S.mean([S.mean(M[(r,c)]) for c in names if c!=r]) for r in names}
  op=100*sum(g['w']<0 for g in a)/len(a);med=S.median([g['t']/60 for g in a])
  return avg,op,med
def J(f,nchg):
  avg,op,med=stats(f);rms=math.sqrt(S.mean([(v-50)**2 for v in avg.values()]))
  return rms+0.5*max(0,op-10)+3*max(0,abs(med-10)-2)+0.5*nchg,avg,op,med
