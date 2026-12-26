#!/usr/bin/env bash
# APK do próby na emulatorze: ufa certyfikatowi próbnego serwera i pozwala podejrzeć okno. Nigdy nie trafia do wydania.
set -euo pipefail; cd "$(dirname "$0")/.."; k=/tmp/proba; mkdir -p $k app/src/main/res/raw
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj '/CN=Paker proba CA' -addext 'basicConstraints=critical,CA:TRUE' -keyout $k/ca.key -out $k/ca.pem 2>/dev/null
mk() { openssl req -newkey rsa:2048 -nodes -subj "/CN=$1" -keyout "$k/$2.key" -out "$k/$2.csr" 2>/dev/null; printf 'subjectAltName=DNS:%s\nbasicConstraints=CA:FALSE' "$1" > $k/ext; openssl x509 -req -in "$k/$2.csr" -CA "$3" -CAkey "$4" -CAcreateserial -days 20 -extfile $k/ext -out "$k/$2.pem" 2>/dev/null; }
mk localhost dobry $k/ca.pem $k/ca.key; mk inny.example zlanazwa $k/ca.pem $k/ca.key
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj '/CN=localhost' -addext 'subjectAltName=DNS:localhost' -keyout $k/obcy.key -out $k/obcy.pem 2>/dev/null
cp $k/ca.pem app/src/main/res/raw/proba_ca.pem; echo '<resources><bool name="proba">true</bool></resources>' > app/src/main/res/values/proba.xml
sed -i 's#<certificates src="system" />#<certificates src="system" /><certificates src="@raw/proba_ca" />#' app/src/main/res/xml/siec.xml; cat app/src/main/res/xml/siec.xml
gradle assembleRelease --no-daemon -q; cp app/build/outputs/apk/release/app-release.apk /tmp/test.apk
