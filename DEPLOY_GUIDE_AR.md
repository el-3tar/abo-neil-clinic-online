# نشر Abo-Neil Clinic كموقع أونلاين

هذه النسخة جاهزة للنشر Online.  
محليًا تشتغل بملف `data/database.json`.  
أونلاين تشتغل بقاعدة بيانات PostgreSQL عند إضافة متغير `DATABASE_URL`.

---

## 1) ارفع المشروع على GitHub

1. فك الضغط عن المشروع.
2. افتح فولدر المشروع في VS Code.
3. من Terminal اكتب:

```bash
git init
git add .
git commit -m "Abo-Neil Clinic online ready"
```

4. اعمل Repository جديد على GitHub.
5. اربط المشروع بالـ repo ثم ارفعه:

```bash
git remote add origin YOUR_GITHUB_REPO_LINK
git branch -M main
git push -u origin main
```

---

## 2) النشر على Render

1. افتح Render.
2. اختر New ثم Web Service.
3. اربط GitHub repo.
4. الإعدادات:
   - Runtime: Node
   - Build Command:
     ```bash
     npm install
     ```
   - Start Command:
     ```bash
     npm start
     ```

5. أضف PostgreSQL database.
6. خذ `DATABASE_URL` من قاعدة البيانات وحطه في Environment Variables للتطبيق.
7. اعمل Deploy.

---

## 3) النشر على Railway

1. افتح Railway.
2. اختر New Project.
3. اختر Deploy from GitHub Repo.
4. اختر Repository المشروع.
5. أضف PostgreSQL Database.
6. تأكد أن متغير `DATABASE_URL` موجود في Variables.
7. Railway غالبًا سيستخدم:
   ```bash
   npm start
   ```

---

## بيانات دخول الدكتور

```text
username: elsayed
password: 123456
```

## رقم الحجز

```text
01061645738
```

## أمر التشغيل المحلي

```bash
npm install
npm start
```

ثم افتح:

```text
http://localhost:3000
```
