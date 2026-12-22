# Stress-Based Payroll System

Payroll that looks at how much load each person carried in a month, and adds a stress allowance to their payslip when it was high.

![The landing page: a team drawn as clear discs, with the load on each one showing as colour](docs/landing.webp)

The **landing page** explains the idea with graphics you can move. Pull the bar down to add work and watch the stress spread through the team, change one person's month and see their payslip follow, or scroll through a month day by day.

The **dashboard** runs the payroll. It opens with a made-up team of 18, so every page has something to show.

| Page | What you do there |
| --- | --- |
| Overview | See who is over the threshold, what the month costs, and how it compares with earlier months |
| People | Add, edit and remove people, see what made each score, and plan relief |
| Timesheet | Enter overtime, night shifts and workload, or import them from a CSV file |
| Payroll | Add bonuses and deductions, approve the month, print payslips, and download a CSV file |
| Check-in | Record how someone's week felt, from 1 to 5 |
| Policy | Set how the score and the allowance work, and back up the data |

![The overview page: every person on the team with their score, and the month's totals](docs/overview.webp)

![A payslip, with the working behind its stress allowance](docs/payslip.webp)

## Run it

You need [Node.js](https://nodejs.org) 22.22 or newer.

```sh
npm install
npm run dev
```

`npm test` checks the pay calculations, `npm run lint` checks the code, and `npm run build` writes the finished site to `dist`.

## How pay is worked out

Four signals make a score from 0 to 100. Each adds points as it nears its limit.

| Signal | Starts at | Counts in full at | Most points |
| --- | --- | --- | --- |
| Overtime | 0 hours | 40 hours | 35 |
| Night shifts | 0 shifts | 8 shifts | 20 |
| Workload | 100% of capacity | 150% of capacity | 25 |
| Check-ins | 1 out of 5 | 5 out of 5 | 20 |

Someone who did not check in is scored on the other three signals.

A score of 40 or less adds nothing. Above that, the allowance climbs in a straight line to 20% of base pay at a score of 100:

```
allowance = base pay × 20% × (score − 40) ÷ (100 − 40)
```

- **Gross pay** is base pay for the days employed, plus overtime at 1.5 times the hourly rate (base pay ÷ 176 hours), the stress allowance, and any bonus.
- **Net pay** is gross pay, less provident fund (12% of base pay), income tax (one flat rate per person), and any deduction.

These numbers are starting points, not legal or tax advice. Change them on the Policy page, and each person's tax rate on the People page. Approving a month makes its payslips final, so later changes do not move them.

## Where the data is kept

Everything is stored in the browser you use. There is no server and no login, so two computers do not share a team. To move the data or keep a copy, use **Download a backup** and **Restore a backup** on the Policy page.

To connect a server later, start with `src/store/store.ts`. It is the only file that loads and saves the team.

## Put it online

1. In the repository on GitHub, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
2. Open **Actions**, choose **Site**, and select **Run workflow**.

After that, every push to `main` checks the code and publishes the site. The `dist` folder also works on any other static host.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/engine` | The score, the payslips, the CSV files and the made-up team. No interface code |
| `src/polariscope` | The disc graphics, in WebGL with a fallback for browsers without it |
| `src/pages/home` | The landing page |
| `src/pages/app` | The dashboard |
| `src/components` | Parts the pages share |
| `src/store` | The saved data and every change that can be made to it |

The graphics copy how engineers look at stress. Clear plastic between two polarising filters shows bands of colour where it is under load, and each person here is a clear disc. The rest of the site stays black, white and grey, so that colour can mean load.
