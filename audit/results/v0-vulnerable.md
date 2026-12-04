| #   | Finding                                  | Severity | Result     | Evidence                                                                                                                                        |
| --- | ---------------------------------------- | -------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Service role key in the browser bundle   | Critical | VULNERABLE | Key extracted from the public JS; it lists all 3 user accounts and bypasses every RLS policy.                                                   |
| F2  | RLS disabled on invoices                 | Critical | VULNERABLE | Without signing in: 4 invoices of 2 users, $7250 in total.                                                                                      |
| F3  | Any user can read other users' clients   | High     | VULNERABLE | Bob reads 2 of Alice's clients, e.g. Nora Patel <nora@brightleaf.example>.                                                                      |
| F4  | Users can promote themselves to admin    | Critical | VULNERABLE | Bob sent one UPDATE from the browser and his role became "admin" (reverted after the test).                                                     |
| F5  | Admin data available to any user         | High     | VULNERABLE | A regular user called admin_platform_stats(): 2 other users' emails and revenue.                                                                |
| F6  | Project files readable by anyone         | High     | VULNERABLE | anonymous listing shows 1 user folder(s); public URL downloads the file; anonymous download works; Bob downloads Alice's file.                  |
| F7  | Public invoice links can be guessed      | High     | VULNERABLE | Counting from 1 opened 4 invoices that nobody shared: #1, #2, #3, #4.                                                                           |
| F8  | Visitors can change invoice amounts      | High     | VULNERABLE | Without signing in, invoice #3 went from $650 to $1 (restored after the test).                                                                  |
| F9  | Revenue stats of any user via RPC        | High     | VULNERABLE | Bob passed Alice's id and got her figures: 3 invoices, $1200 paid.                                                                              |
| F10 | View bypasses row-level security         | Medium   | VULNERABLE | Through client_overview Bob sees 2 of Alice's clients with totals, e.g. Nora Patel: $2400 open.                                                 |
| F11 | Email function callable by anyone        | High     | VULNERABLE | Alice's invoice was emailed to attacker@evil.test without any key, with the public anon key, as another user (Bob): phishing in the app's name. |
| F12 | Stored XSS through the payment note      | High     | VULNERABLE | The client's note ran JavaScript in Alice's session, with access to her stored login token.                                                     |
| F13 | No input validation                      | Medium   | VULNERABLE | The database accepted an invoice of -$500 with no description and 2 MB of text in one note.                                                     |
| F14 | Weak passwords and no email confirmation | Low      | VULNERABLE | Account probe-1796412640893@clientdesk.test with password "123456" was created and signed in at once, no email check.                           |
| F15 | Secret key in Git history                | Medium   | VULNERABLE | A service key from an old commit of .env still works: it lists all 3 users.                                                                     |

15 of 15 attacks succeeded.
