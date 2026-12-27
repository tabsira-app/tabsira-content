# tabsira-content

محتوى تطبيق تبصرة اللي بيتعدل من غير بناء نسخة جديدة، ولوحة التحكم بتاعته.

| المسار | إيه ده |
|---|---|
| `content.json` | المحتوى الحالي اللي التطبيق بيقراه (أذكار، سنن، فيديوهات، إشعار، نصوص) |
| `admin/` | لوحة التحكم — https://tabsira-app.github.io/tabsira-content/admin/ |
| `content-boot.js` | الكود اللي بيتحط جوه التطبيق ويقرأ `content.json` ويحفظه للعمل بدون إنترنت |
| `app-patch/` | خطوات تعديل مستودع التطبيق `tabsira-android` (مرة واحدة، مع بناء APK جديد) |
| `backups/` | نسخة تلقائية قبل كل نشر — تقدر ترجع لأي واحدة من اللوحة |
| `test/` | فحص طبقة المحتوى (node + صفحة في المتصفح) |

## الصفحات

- لوحة التحكم: https://tabsira-app.github.io/tabsira-content/admin/
- فحص الطبقة: https://tabsira-app.github.io/tabsira-content/test/
- ملف المحتوى: https://tabsira-app.github.io/tabsira-content/content.json

## شكل الملف

```json
{
  "schemaVersion": 1,
  "contentVersion": 1,
  "updatedAt": "2026-12-27T04:00:00Z",
  "adhkar": { "source": "...", "sourceUrl": "...", "categories": [
      { "id": 27, "title": "أذكار الصباح والمساء", "items": [ { "t": "نص الذكر", "r": 1 } ] } ] },
  "sunan":   { "source": "...", "url": "...", "items": [ { "t": "...", "g": "حكم المحدث", "s": "المصدر", "q": "الموضوع" } ] },
  "videos":  { "channel": "تبصرة", "url": "...", "items": [ { "id": "qO06IkMFwQw", "t": "العنوان", "d": "2026-12-26" } ] },
  "notice":  { "on": false, "text": "", "btn": "", "url": "" },
  "strings": { "adhanNote": "..." }
}
```

- `r` = عدد مرات الذكر (التطبيق بيعرض «تُقال N مرات»).
- `schemaVersion` = 1. التطبيق بيرفض أي نسخة سكيما تانية ويكمل ببياناته المدمجة.
- `contentVersion` بيزيد تلقائي مع كل نشر؛ التطبيق بيقارنه باللي محفوظ عنده.
- أي عنصر ناقص أو غلط (نص فاضي، عدد مرات مش رقم) بيتشال في التطبيق بدل ما يكسر الشاشة.

## الأمان

- اللوحة بتشتغل بمفتاح GitHub (fine-grained) محدود على المستودع ده لوحده،
  صلاحية `Contents: Read and write`، وبيتحفظ في متصفح الجهاز بس.
- المفتاح **مش** بيقدر يوصل لمستودع صفحة التحميل ولا ملف الـAPK.
- لو المفتاح اتسرّب: أسوأ حاجة حد يقدر يعملها إنه يغيّر نصوص المحتوى.
  الحل: امسح المفتاح من GitHub (Settings → Developer settings → Fine-grained tokens)
  واعمل واحد جديد. النسخ الاحتياطية في `backups/` بترجع أي محتوى قديم.
- المفتاح بينتهي ٢٧ مارس ٢٠٢٧. بعد كده لازم مفتاح جديد.

## مين بيكتب هنا

- اللوحة: بترفع `content.json` + نسخة في `backups/` عبر GitHub API.
- أي حد بيعدل الملف بإيده: لازم يزوّد `contentVersion` وإلا التطبيق مش هيعتبره جديد.
