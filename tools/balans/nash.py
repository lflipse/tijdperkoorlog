import json,sys,collections,statistics as S
import numpy as np
from scipy.optimize import linprog
from obj import p
def matrix(f):
  a=json.load(open(f));M=collections.defaultdict(list)
  for g in a:
    q=p(g);M[(g['a'],g['b'])].append(q);M[(g['b'],g['a'])].append(1-q)
  n=sorted({g['a'] for g in a}|{g['b'] for g in a})
  P=np.array([[S.mean(M[(r,c)]) if r!=c else .5 for c in n] for r in n]);return n,P
def nash(P):
  k=len(P);A=P-.5
  c=np.zeros(k+1);c[-1]=-1
  Aub=np.hstack([-A.T,np.ones((k,1))]);bub=np.zeros(k)
  Aeq=np.hstack([np.ones((1,k)),[[0]]]);beq=[1]
  r=linprog(c,A_ub=Aub,b_ub=bub,A_eq=Aeq,b_eq=beq,bounds=[(0,None)]*k+[(None,None)])
  return r.x[:k]
def report(f,show=True):
  n,P=matrix(f);x=nash(P);vs=P@x
  sup={n[i]:round(100*x[i]) for i in np.argsort(-x) if x[i]>.03}
  res={'mix':sup,'support':len(sup),'vsMix':{n[i]:round(100*vs[i]) for i in range(len(n))},'avg':{n[i]:round(100*P[i].mean()) for i in range(len(n))}}
  if show:
    print('Nash-mix:',sup);print('Winkans tegen die mix (50 = even goed):',dict(sorted(res['vsMix'].items(),key=lambda t:-t[1])))
  return res
if __name__=='__main__':
  for f in sys.argv[1:]:print('==',f);report(f)
