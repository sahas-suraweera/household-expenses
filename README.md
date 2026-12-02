# Family Budget

A simple, phone-friendly household budget app for Susil, Sahas and Manavi, built with Next.js and a SQLite database.

- **Home**: this month's money in, money out and savings, each person's totals, and spending against budget
- **Add**: quick entry form for income, expenses, and transfers between family members
- **History**: every entry by month, filterable by person and type, with edit and delete
- **Year**: month-by-month chart and a category table for the whole year
- **Settings**: people, categories, monthly budgets, payment methods, import from Excel, download to Excel

## Run it

```bash
npm install
cp .env.example .env        # then edit EXCEL_PATH if your tracker is somewhere else
npx prisma migrate deploy   # creates prisma/dev.db
npm run db:import           # loads names, categories and budgets from the Excel tracker
npm run dev                 # open http://localhost:3000
```

To use it from phones on the same Wi-Fi, run `npm run build` then `npm start -- -H 0.0.0.0`, and open `http://<this-PC's-IP>:3000`.

## Data

- The database file `prisma/dev.db` holds the family's records. It is git-ignored: back it up (for example, copy it to Google Drive).
- `npm run db:import -- "path/to/Household Budget Tracker.xlsx"` imports that workbook's **Setup** tab (names, categories, budgets, currency) and its **Transactions** rows. Rows that are already in the database are skipped.
- Settings → **Download to Excel** exports a year's entries plus monthly totals.
- To move to an online database later (so everyone can use it from anywhere), change the Prisma `provider` to `postgresql` and point `DATABASE_URL` at Neon or Supabase.

There is no login, so don't expose it to the internet as it is.
