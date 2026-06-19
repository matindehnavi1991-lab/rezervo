# 🚀 راهنمای انتشار آنلاین (Deploy) — برای ارسال لینک به دبیر

این پروژه طوری آماده شده که با **یک لینک عمومی https** قابل ارسال باشد. سرور پورت را از
`process.env.PORT` می‌خواند و اگر دیتابیس خالی باشد، هنگام اجرا **خودکار داده‌ی نمونه می‌سازد**
(`AUTO_SEED`). پس روی هاست‌های رایگان بدون نیاز به کار اضافه بالا می‌آید.

> ⚠️ نکته مهم: در پلن‌های رایگان (Render/Replit) فضای ذخیره‌سازی موقتی است؛ یعنی با هر ری‌استارت،
> دیتابیس ریست می‌شود و داده‌ی نمونه دوباره ساخته می‌شود. برای یک نمایش درسی کاملاً کافی است.

---

## گزینه ۱ — Render.com (پیشنهادی، لینک دائمی رایگان)

۱. یک حساب رایگان در <https://render.com> بسازید.
۲. کد را روی GitHub بگذارید:
```bash
cd appointment-system
git init && git add . && git commit -m "Rezervo"
# سپس یک ریپوی خالی در GitHub بسازید و:
git remote add origin https://github.com/USERNAME/REPO.git
git branch -M main && git push -u origin main
```
۳. در Render → **New + → Web Service** → ریپوی GitHub را وصل کنید.
   - چون فایل `render.yaml` در پروژه هست، تنظیمات خودکار خوانده می‌شود.
   - در غیر این صورت دستی وارد کنید:
     - **Build Command:** `npm install`
     - **Start Command:** `npm start`
۴. روی **Deploy** بزنید. بعد از چند دقیقه یک لینک می‌گیرید مثل:
   `https://rezervo-appointment-system.onrender.com`
۵. همین لینک را برای دبیرتان بفرستید. حساب‌های آماده برای ورود در `README.md` آمده است.

> نکته: سرویس رایگان Render بعد از ~۱۵ دقیقه بی‌فعالیتی می‌خوابد؛ اولین بازکردن بعد از خواب
> ~۳۰ ثانیه طول می‌کشد. طبیعی است.

---

## گزینه ۲ — Replit (ساده‌ترین، بدون GitHub)

۱. به <https://replit.com> بروید و یک حساب بسازید.
۲. **Create Repl → Import → Upload folder/zip** و فایل `rezervo-appointment-system.zip` را آپلود کنید
   (یا محتوای پوشه را بکشید داخل).
۳. در فایل تنظیمات Repl، دستور اجرا را `npm install && npm start` بگذارید (یا دکمه‌ی Run).
۴. Replit یک لینک عمومی (Webview / `*.replit.dev`) به شما می‌دهد — همان را بفرستید.

---

## گزینه ۳ — Railway

۱. حساب در <https://railway.app>.
۲. **New Project → Deploy from GitHub repo** (یا Deploy from Local با CLI).
۳. Railway فایل `Procfile`/`Dockerfile` را تشخیص می‌دهد. متغیر `JWT_SECRET` را یک مقدار تصادفی بدهید.
۴. روی دامنه‌ی تولیدشده (Generate Domain) کلیک کنید تا لینک عمومی بسازد.

---

## گزینه ۴ — Docker (هر سروری)

```bash
docker build -t rezervo .
docker run -p 3000:3000 -e JWT_SECRET=یک_رشته_تصادفی_بلند rezervo
```

---

## متغیرهای محیطی مهم برای production

| متغیر | مقدار پیشنهادی |
|-------|----------------|
| `JWT_SECRET` | یک رشته‌ی تصادفی بلند (حتماً تغییر دهید) |
| `AUTO_SEED` | `true` برای دمو؛ `false` اگر نمی‌خواهید داده‌ی نمونه ساخته شود |
| `PORT` | معمولاً توسط خود هاست تنظیم می‌شود — دست نزنید |

---

## می‌خواهید داده‌ها بین ری‌استارت‌ها بماند؟

روی Render یک **Persistent Disk** (پولی) به مسیر `/app/data` وصل کنید و
`DB_PATH=/app/data/app.db` را ست کنید. یا برای production واقعی، کوئری‌ها استاندارد SQL هستند و
می‌توان به PostgreSQL مهاجرت کرد.
