# 問題データを ID で直す小道具。json.dump の形（indent=1, ensure_ascii=False）を守る
import json, sys
P = 'data/questions.json'
def load():
    return json.load(open(P))
def save(d):
    s = json.dumps(d, ensure_ascii=False, indent=1)
    open(P, 'w').write(s + '\n')
def get(d, qid):
    for q in d['questions']:
        if q['id'] == qid: return q
    raise KeyError(qid)
