# film.sh start:step ... : background plates, empty street, then mover frames; everything already done is skipped
cd "$(dirname "$0")"; [ -f plate_off.exr ] || python3 plate.py > plate.log 2>&1
[ -f mv2/empty.exr ] || python3 anim.py 1920 1080 8 24 -1 1 mv2 > empty.log 2>&1
for a in "$@"; do python3 anim.py 1920 1080 8 24 ${a%:*} ${a#*:} mv2 >> film.log 2>&1; done
ls mv2 | grep -c '^[0-9]*\.exr'; ls -la plate*.exr mv2/empty.exr; date
