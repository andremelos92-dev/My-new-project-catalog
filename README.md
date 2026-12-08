# RFQ Tracker

Tracks every RFQ / quote from the moment it comes in until it is won or lost:
the client contact, the documents to send (RFQ form, technical proposal, commercial proposal,
preliminary quotation, anything else), what has been done so far, and what needs doing next.

It is laid out like an admin panel: a sidebar menu (collapse it with the ☰ button), a search box in the
top bar that finds projects and contacts from any page, and sortable, paginated tables.

- **Dashboard**: totals, the pipeline by status, recent activity, every project that needs attention, account follow-ups due this week (and accounts with open projects but no contact for 30 days), and a reminder to export a backup every 7 days
- **Company** (Account): every company (owner, contractor, consultant and so on) with its details and contacts. A project's Contact table lists one row per company and its contact; the first row is the client. Each company also has an account owner, its totals (quoted, won, lost, win rate, last contact), a next follow-up, and an Activity tab for calls, meetings, emails and notes. Contacts have a role and one main contact per company
- **Team** (top bar): add the people who use the tracker and pick who is using this browser. Their name goes on what they log, and **My accounts** filters the company list to the companies they own
- **Leads**: work you expect before the RFQ arrives, with estimated value, chance of winning (weighted value) and when the RFQ is expected. **Convert to RFQ** turns a lead into a project
- **Tasks**: follow-ups and to-dos across all accounts, grouped by overdue, today, next 7 days and later; Mine or Everyone. Ticking one off logs it on its company or project. Each company page has its own task list
- **Projects**: all RFQs, filtered by status tab. Each project has three tabs: **Project** (summary, documents, history),
  **Selection** (the cooling towers selected for it) and **Quotation** (quotes built from those selections)
- **Quick Selection**: every tower selection across all projects, plus the performance tables the search uses
- **Documents**: every document across all projects, so you can see what still has to go out
- **Contacts**: client contacts and their projects
- **Report**: an Account Report (by owner and by company: quoted, open, won, win rate, weighted leads, last contact; filter accounts quiet for 30/60/90 days), a Project Report (projects by month and status, with totals) and a Profit Report (cost, selling,
  profit and margin per quotation), both filtered by date, status and company and exportable to CSV

The **Dashboard** lists every open project that needs attention:

- a next action that is due today or overdue
- a submission deadline within 7 days
- a document marked **Needs update** (update it and resend)
- a submitted quote with no contact for 7 days and no follow-up planned

## Tower selection

**Add New** on a project's Selection tab opens the selection filter: flow type, series, flow rate, inlet / outlet /
wet bulb temperatures, cells per unit. **Search** lists the models from the loaded performance tables that can take
the flow per cell at those conditions, smallest first with the margin. If the table has no rating at exactly those
temperatures, the nearest harder rating is used (marked *conservative*). A model can also be entered by hand.

Opening a selection shows its **Customization**: model cost and list price, then every component (materials, mechanical,
piping, details) with its option and add-on cost / list price, plus validation and engineering services. Selling price
is list price plus the markup rate. Non-default options are highlighted, and the total is kept at the bottom.
Below the components come special tools and spare parts, the services, any additional items, the RFQ steps
(Submit, AE Review, Costing, Sales Submit) with their requirements, the grand total, and the lead time and containers.

A project's **Quotation** tab builds quotes from its selections (**Add New**) or from typed-in lines only
(**Freehand**). A quotation has the issuing company, client and contact, currency, incoterm, and the delivery, payment,
validity, warranty and exclusion wording (pick a standard wording or choose Custom). Each selection is listed with its
customized parts underneath, then discount, tax, lead time and transport, and the billing summary with the estimated
profit and margin. The standard wordings are in `TERMS` in `src/towers.js`.

The built-in performance tables are Truwater EC-S (counter flow), FH-S and TKS (closed circuit). More can be imported as JSON on the Quick Selection page
(a maker, a list of rated conditions `{ wetBulb, range, approach }` and models `{ name, flows }` with one flow in l/s
per condition). The component options and their defaults are listed in `src/towers.js`.

## Running it

```
npm install
npm run dev
```

## Where the data lives

Everything is saved in your browser's local storage, so it stays on that computer and browser only.
Clearing site data will erase it. Use **Export backup** (in the sidebar) to download a backup file,
and **Import backup** to load one back, including on a different computer.

## What's where

- `src/store.js`: the data (load, save, delete, export/import), the status lists, the default documents for a new RFQ, and page routing (`#/projects/<id>` style URLs)
- `src/towers.js`: tower selection: component options, model search, pricing, performance tables
  (built-in tables in `src/data/towerTables.js` and `src/data/truwaterTables.json`)
- `src/format.js`: dates, money, and `alerts()`, which decides what shows up on the To do page
- `src/forms.js`: the fields shown in each "New…" and "Edit" form
- `src/components/`: one file per page (Home, Projects, Selections, Documents, Contacts, Reports), plus shared pieces in `sections.jsx`,
  `ui.jsx` (panels, forms, modals, the sortable `DataTable`) and `icons.jsx`
- `src/index.css`: colours, buttons, form controls and status badges; `src/App.css`: the page layout

## Publishing

Vercel deploys every push to `main`: live at https://my-new-project-catalog.vercel.app
GitHub Actions (`.github/workflows/ci.yml`) lints and builds each push and pull request.
