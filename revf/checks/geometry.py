"""Bind the native CAD evidence to newly generated files and audit the reports."""
import argparse
import json
import re
import tempfile
from pathlib import Path

from kicad import cases, here, load_case, net_check, report, require, visible_wires


def audit(suite, data):
    result=json.loads((data/'kicad.json').read_text())
    require(result['hardware'] is False and result['customCAMVerifiedByKiCad'] is False,'Invalid physical or CAM claim')
    require(set(result['checked'])==cases=={p.stem for p in suite.glob('*.zip')},'Wrong case set')
    require(set(result['controls'])=={'invisible','open','mismatch','floating'},'Missing controls')
    require('--schematic-parity' in result['commands']['drc'],'Missing parity checks')
    count=terminals=segments=0
    with tempfile.TemporaryDirectory(prefix='ohmkind-reports-') as scratch:
        for name in sorted(cases):
            saved=data/'kicad'/name
            test=result['checked'][name]
            project,files,pins=load_case(suite,name,Path(scratch).resolve())
            require(files==test['files'],'CAD source changed for '+name+'. Re-run checks/kicad.py in KiCad.')
            count+=len(files)
            for kind in ['erc','drc']:
                require(not report((saved/(kind+'.json')).read_text(),kind),'Native findings in '+name)
            require(all(test[k]==0 for k in ['erc','drc','parity','unconnected']),'Unexpected native summary')
            cross=net_check((saved/'cross.xml').read_text(),pins)
            require(test['schematic']==cross,'Changed native pin map')
            terminals+=len(cross)
            plot=(saved/'input-card.svg').read_text()
            drawn=(project/'input-card.kicad_sch').read_text()
            lines=visible_wires(plot,drawn)
            require(test['visibleSegments']==lines,'Changed visible line count')
            segments+=lines
            if name=='fern':
                try:visible_wires(re.sub(r'stroke:#[0-9a-fA-F]+','stroke:none',plot),drawn)
                except ValueError:pass
                else:raise AssertionError('Invisible plot passed')
        for name,kind in [('open','drc'),('mismatch','drc'),('floating','erc')]:
            violations=report((data/'kicad'/name/(kind+'.json')).read_text(),kind)
            types=sorted(set(q['type'] for q in violations))
            require(types and types==result['controls'][name],'Missing native negative control '+name)
    print('Re-read saved KiCad',result['cli'],'reports.',len(cases),'boards,',count,'matching source files,',terminals,'pins,',segments,'visible segments and four detected controls.')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('suite',type=Path)
    args=parser.parse_args()
    audit(args.suite,here/'data')

