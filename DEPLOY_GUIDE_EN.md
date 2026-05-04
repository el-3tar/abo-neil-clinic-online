# Abo-Neil Clinic Online Deployment

This version is ready for online hosting.

Locally it uses `data/database.json`.  
Online it uses PostgreSQL automatically when `DATABASE_URL` is available.

## Local run

```bash
npm install
npm start
```

Open:

```text
http://localhost:3000
```

## Production

Set this environment variable on your hosting provider:

```text
DATABASE_URL=your_postgresql_connection_string
```

Start command:

```bash
npm start
```

Doctor login:

```text
username: elsayed
password: 123456
```
