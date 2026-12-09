import json,subprocess,tempfile,pathlib
R=json.load(open(__import__('pathlib').Path(__file__).resolve().parent / 'translation-results.json', encoding='utf8'))['results']; total=0
stub='''#include <iostream>
#include <map>
#include <string>
using namespace std;
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define HIGH 1
#define LOW 0
#define A0 14
#define A1 15
#define A2 16
#define A3 17
#define A4 18
#define A5 19
map<int,int> inputs,outputs; map<string,int> counters; map<string,pair<unsigned long,float>> timers; unsigned long clock_ms=0;
void pinMode(int,int){} int digitalRead(int n){return inputs[n];} void digitalWrite(int n,int v){outputs[n]=!!v;} unsigned long millis(){return clock_ms;} struct S{void begin(int){} template<class T> void print(T){} void println(){}} Serial;
bool entree(int n){return inputs[n];} void sortie(int n,bool v){outputs[n]=v;} bool sortie_allumee(int n){return outputs[n];} void attendre(float){} void compteur_ajouter(string n,int v){counters[n]+=v;} void compteur_mettre(string n,int v){counters[n]=v;} int compteur(string n){return counters[n];} void tempo_demarrer(string n,float s){timers[n]={clock_ms,s*1000};} bool tempo_terminee(string n){return timers.count(n)&&clock_ms-timers[n].first>=timers[n].second;}
'''
for k,d in R.items():
 if 'errors' in d:continue
 for kind in ['cpp','ino']:
  n=len(d['expected'][0]['X']); outs=d['outputs'];ints=d['internals'];cnt=d['counters'];num=d['num'];code=d[kind].replace('#include "gd.h"',''); main='\nint main(){setup();\n'
  for inp in d['seq']:
   main+='clock_ms+=50;'
   for j,name in enumerate(d['inputs']):main+=f'inputs[{num["in"][name] if kind=="cpp" else j+2}]={inp.get(name,0)};'
   fields=([f'X{i}' if kind=='cpp' else f'X[{i}]' for i in range(n)]+[(f'outputs[{num["out"][key]}]' if key in outs else 'VAL_'+key) if kind=='cpp' else 'v_'+key for key in outs+ints]+[f'counters["{key}"]' if kind=='cpp' else 'c_'+key for key in cnt]);main+='loop();cout'+''.join('<<int('+v+')<<" "' for v in fields)+'<<"\\n";\n'
  main+='}'
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td);(p/'t.cpp').write_text(stub+code+main);subprocess.run(['g++','-std=c++17',str(p/'t.cpp'),'-o',str(p/'t')],check=True,capture_output=True);raw=subprocess.check_output([str(p/'t')],text=True)
   res=[]
   for line in raw.splitlines():
    v=list(map(int,line.split()));res.append({'X':v[:n],'vals':dict(zip(outs+ints,v[n:n+len(outs+ints)])),'cnt':dict(zip(cnt,v[n+len(outs+ints):]))})
   assert res==d['expected'],(k,kind,res,d['expected']);total+=1;print('OK',k,kind)
print('TOTAL',total)
