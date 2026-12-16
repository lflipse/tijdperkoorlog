import json,sys
for f in sys.argv[1:]:
  a=json.load(open(f));K=[0]*5;Gp=[0]*5;T=[0]*5
  for g in a:
    for x in g['stat']:
      for i in range(5):K[i]+=x['kgS'][i];Gp[i]+=x['gpS'][i];T[i]+=x['tS'][i]
  fs=[x for g in a for x in g['stat'] if sum(x['gpS'])>0]
  top=sorted(fs,key=lambda x:-sum(x['gpS']))[:max(1,len(fs)//4)]
  sh=[sum(x['gpS'])/max(1,sum(x['gpS'])+sum(x['kgS'])) for x in top]
  print(' akkerbouwers (top 25%): graan', round(100*sum(sh)/max(1,len(sh))),'% van hun inkomen')
  print(f,' | '.join(f"gen{i+1}: {round(60*(K[i]+Gp[i])/T[i]) if T[i]>30 else '-'}/min (graan {round(100*Gp[i]/max(1,K[i]+Gp[i]))}%)" for i in range(5)))
