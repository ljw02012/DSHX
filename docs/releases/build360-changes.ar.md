# DSHA 0.3.0-20261220.1043-dsh0.3.0-rc.4 / build360

- تمت ترقية DSH المدمج من `0.3.0-rc.2` إلى `0.3.0-rc.4`: تمت مزامنة جميع التبعيات الـ131 في `tools/dsh-runtime` و`package-lock.json`؛ حُدّثت تثبيتات الإصدار و`packageIntegrity` لـ61 تصحيحًا نشطًا وتصحيحات خاصة، وأُعيد بناء `dsh-runtime.bin` (207,711,884 بايت، SHA-256 `4c6f3fe4…`).
- مزامنة عقد الإصدار: `Constants.DSH_VERSION` و`DshVersionPolicy` (rc.4 في الرتبة 5) وعقد إعدادات LAN في `RuntimeTools` و`lan-settings-upstream-contract.json` و`runtime-descriptor.json` (أُضيف rc.2 إلى dataRead، runtimeId `5c0879c4…`) و`managed-package-proofs.json`.
- توافق البيانات: وحدات القراءة الأساسية للتخزين والجلسات والإعدادات في rc.2 وrc.4 متطابقة بالبايت؛ يُعلن فقط القراءة الأمامية لـ`dsh-0.3.0-rc.2` دون إصدارات أقدم أو مسار رجوع.
- الإصدار والوثائق: `versionCode 360` / `0.3.0-20261220.1043-dsh0.3.0-rc.4`؛ تم تحديث README وBUILD وAGENTS وCHANGELOG والملاحظات بعشر لغات.
- **غير مُتحقق / غير مُعتمد**: تم التحقق محليًا من أرشيف runtime لنظام Linux arm64 وأدلة الإدارة والوصف؛ لم تُشغّل Gradle/JUnit ولا اختبارات host الكاملة ولا الترقية فوق التثبيت على جهاز ولا الاستعادة القديمة. ما زالت حزمة `fixed-inputs-20261105e` تحمل runtime القديم ويجب إعادة بنائها ورفعها مع `dsh-runtime.bin` الجديد قبل إصدار CI.
- **البناء المحلي**: اكتمل محليًا بناء Gradle `assembleStandardRelease` غير الموقّع، ثم توقيع v1/v2/v3 بشهادة اختبار محلية وzipalign بذاكرة 16KB والتحقق من أصول APK (الحزمة `dsh.android.client`، versionCode 360)؛ لم تُجرَّ الترقية على جهاز ولا مجموعة الاختبارات الكاملة.
