#!/usr/bin/env bash
# يضيف content-boot.js لملفات التطبيق ويحط سطر <script> في index.html — مرة واحدة بس
set -euo pipefail
ASSETS="${1:-app/src/main/assets}"
HERE="$(cd "$(dirname "$0")" && pwd)"
IDX="$ASSETS/index.html"
BOOT="$ASSETS/content-boot.js"

[ -f "$IDX" ] || { echo "مش لاقي $IDX"; exit 1; }
[ -f "$BOOT" ] || cp "$HERE/../content-boot.js" "$BOOT"

if grep -q 'src="content-boot.js"' "$IDX"; then
  echo "التعديل موجود بالفعل في index.html — مفيش حاجة اتعملت."
  exit 0
fi

python3 - "$IDX" <<'PY'
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
marker = '<script>/* تبصرة — الواجهة والمنطق */'
if marker not in s:
    sys.exit('مش لاقي سكريبت التطبيق الرئيسي في index.html — راجع الملف.')
before = len(s)
s = s.replace(marker, '<script src="content-boot.js"></script>\n' + marker, 1)
open(p, 'w', encoding='utf-8').write(s)
print('اتضاف سطر السكريبت. حجم الملف: %d → %d حرف' % (before, len(s)))
PY

echo "تمام. الملفات: $BOOT + سطر في $IDX"
