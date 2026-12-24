#!/bin/sh
# tools/balance.sh   the robot at several skills, then with only one kind of tower, then with each kind left out (about a minute)
cd "$(dirname "$0")/.."; T=$(mktemp -d); ALL="firewall limiter scrubber cache sniffer balancer honeypot"
{ N=4 node tools/play.js 0.2 0.5 > $T/a & N=4 node tools/play.js 0.8 1 > $T/b & N=4 SHIFT=storm node tools/play.js 0.9 > $T/c & N=4 SHIFT=quiet NAIVE=1 node tools/play.js 0.3 > $T/d & wait; }
cat $T/a; cut -c1-20 $T/a > $T/0; cut -c21- $T/b > $T/b1; paste -d' ' $T/0 $T/b1; echo "storm shift, skill .9 | quiet shift, builds at random"; cut -c21-46 $T/c > $T/c1; cut -c21-46 $T/d > $T/d1; paste -d' ' $T/0 $T/c1 $T/d1
for k in firewall scrubber sniffer; do N=2 ONLY=$k,limiter node tools/play.js 0.9 | cut -c21-38 > $T/o$k & done; wait; echo "only firewall, only scrubber, only sniffer (each with limiters)"; paste -d' ' $T/0 $T/ofirewall $T/oscrubber $T/osniffer
for k in $ALL; do L=$(echo $ALL | tr ' ' '\n' | grep -v "^$k$" | paste -sd,); N=2 ONLY=$L node tools/play.js 0.9 | cut -c28-33 > $T/n$k & [ $k = cache ] && wait; done; wait; echo "uptime with one kind left out: $ALL"; paste -d' ' $T/0 $T/nfirewall $T/nlimiter $T/nscrubber $T/ncache $T/nsniffer $T/nbalancer $T/nhoneypot; rm -r "$T"
