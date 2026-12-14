#!/bin/bash
N=$1; OUT=$2
node rr.js $N 0 2 > /tmp/rr0.json & node rr.js $N 1 2 > /tmp/rr1.json & wait
python3 -c "import json,sys;a=json.load(open('/tmp/rr0.json'))+json.load(open('/tmp/rr1.json'));json.dump(a,open('$OUT','w'))"
