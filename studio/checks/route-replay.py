#!/usr/bin/env python3
"""Replay both studies through the visible actions without editing a board."""
import json
from pathlib import Path
import runpy
import subprocess

HERE=Path(__file__).resolve().parent
L=runpy.run_path(str(HERE/'lookalikes.py'))
M=L['M']
check=M['check']


def requests():
    for reader in (M,L):
        saved=json.loads(reader['DATA'].read_text())
        boards=saved['boards']
        for j,trial in enumerate(saved.get('rows',saved.get('answers'))):
            if reader is M:
                which=trial['adaptive']
                node,i,channel=trial['point'],trial['board'],trial['reference']
                tones=list(map(int,which.split(',')))
                expected=trial['queries'][which]
                candidates=expected['remaining']
                challenge=None
            else:
                i,channel=divmod(j,2)
                node,channel=boards[i]['truth'],channel+1
                tones=L['TONES']
                expected=trial
                candidates=[[p['node'],p['reference']] for p in trial['nominal']]
                challenge=[[p['node'],p['reference'],p['ref']] for p in trial['alternatives']]
            inputs=M['S']['source'](boards[i]['family'])
            files=[M['channel_pair'](boards,saved['signals'],(i,node,channel),hz) for hz in tones]
            yield dict(inputs,files=files,phone=bool(j%2)),expected['status'],candidates,challenge,[node,channel,boards[i].get('defect') or None]


def main():
    counts=dict(retained=0,isolated=0,ambiguous=0,limited=0,within=0,cases=0,assumptionTrials=0,automaticWarnings=0,changedPartCases=0,actions=0,
                physical=False,participants=0,hardwarePermit=False)
    proc=subprocess.Popen(['node',str(HERE/'route-replay.cjs')],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True,bufsize=1)
    try:
        for data,status,candidates,challenge,truth in requests():
            print(json.dumps(data),file=proc.stdin,flush=True)
            line=proc.stdout.readline()
            check(line,'No reply for case '+str(counts['cases']+1))
            answer=json.loads(line)
            check(answer['status']==status and answer['options']==candidates,'Wrong assignment')
            check(truth in answer['kept'],'True assignment and component lost at case '+str(counts['cases']+1))
            counts['retained']+=1
            counts['within' if answer['joint']=='nominal' else answer['joint']]+=1
            if challenge is not None:
                check(answer['warning'] and answer['rivals']==challenge,'Missing caution or example')
                counts['changedPartCases']+=1
            counts['cases']+=1
            counts['assumptionTrials']+=answer['tries']
            counts['automaticWarnings']+=int(answer['warning'])
            counts['actions']+=answer['actions']
        proc.stdin.close()
        check(proc.wait(timeout=60)==0,'Reader stopped')
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
        proc.stdout.close()
    check(counts['cases']==112 and counts['changedPartCases']==32,'Incomplete study replay')
    print(json.dumps(counts,separators=(',',':')))


if __name__=='__main__':
    main()
