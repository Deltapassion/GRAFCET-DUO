import json,textwrap,subprocess,tempfile,pathlib
R=json.load(open(__import__('pathlib').Path(__file__).resolve().parent / 'translation-results.json', encoding='utf8'))['results']; total=0; failures=[]
for k,d in R.items():
 if 'errors' in d: continue
 for kind in ['py','cppPy','directPy']:
  try:
   clock=[0]; inputs={}; outputs={}; timers={}; counters={}; env={};num=d['num'];code=d[kind]; n=len(d['expected'][0]['X']); outs=d['outputs'];ints=d['internals'];cnt=d['counters'];res=[]
   env.update(entree=lambda n:next((inputs.get(k,0) for k,v in num['in'].items() if v==n),0),sortie=lambda n,v:outputs.update({n:int(bool(v))}),sortie_allumee=lambda n:outputs.get(n,0),compteur_ajouter=lambda n,v:counters.update({n:counters.get(n,0)+v}),compteur_mettre=lambda n,v:counters.update({n:v}),compteur=lambda n:counters.get(n,0),tempo_demarrer=lambda t,s:timers.update({t:(clock[0],s*1000)}),tempo_terminee=lambda t:t in timers and clock[0]-timers[t][0]>=timers[t][1],attendre=lambda n:None,maintenant=lambda:clock[0],ecoule=lambda t:clock[0]-t,trame=lambda s:None,ecrire=lambda:None,force=False)
   env['lire']=lambda:env.update({'v_'+k:bool(inputs.get(k,0)) for k in d['inputs']})
   if kind=='directPy':code=code.split('# Variables (valeur et valeur au cycle précédent pour les fronts)\n')[1].replace('    time.sleep_ms(1)','')
   else:code=code.replace('from gd import *','')
   start,loop=code.split('while True:\n',1);exec(start,env)
   for inp in d['seq']:
    inputs.update(inp);clock[0]+=50;exec(textwrap.dedent(loop),env)
    if kind=='directPy':res.append({'X':[int(x) for x in env['X']], 'vals':{k:int(bool(env['v_'+k])) for k in outs+ints},'cnt':{k:env['c_'+k] for k in cnt}})
    else:res.append({'X':[int(bool(env['X'+str(j)])) for j in range(n)],'vals':{**{k:outputs.get(num['out'][k],0) for k in outs},**{k:int(bool(env['VAL_'+k])) for k in ints}},'cnt':{k:counters.get(k,0) for k in cnt}})
   assert res==d['expected'],(res,d['expected']);total+=1;print('OK',k,kind)
  except Exception as e:failures.append((k,kind,str(e)[:800]));print('FAIL',k,kind,str(e)[:400])
print('TOTAL',total,'FAILURES',len(failures)); assert not failures, failures
