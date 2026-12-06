# Vistula Task Manager Extended

**Student ID:** 79828

**Live application:** https://Tur-Maksym-79828.github.io/vistula-task-manager-extended/

- Statistics: https://Tur-Maksym-79828.github.io/vistula-task-manager-extended/statistics.html
- Application info: https://Tur-Maksym-79828.github.io/vistula-task-manager-extended/info.json

Static HTML/CSS/JavaScript application using the Supabase REST API, without a build step or backend server.

## Features

- Display, create, edit, complete/uncomplete and delete tasks
- Display and create categories, assign or change the category of a task
- Filter tasks by category and completion status (the filters can be combined)

## Screenshots

Taken from the application running locally against the Supabase database.

**Categories, task form and task list**

![Task list with category names](screenshots/tasks.png)

**Filter: incomplete tasks in the University category**

![Filtered task list](screenshots/filters.png)

## Database structure

The full SQL, including Row Level Security policies, is in [database.sql](database.sql).

**categories**

| Column | Type | Requirements |
|---|---|---|
| id | bigint | primary key, generated |
| name | text | required |

**tasks**

| Column | Type | Requirements |
|---|---|---|
| id | bigint | primary key, generated |
| title | text | required |
| description | text | optional |
| completed | boolean | default `false` |
| category_id | bigint | required, foreign key → `categories.id` |

### Relationship

One-to-many: each category may contain many tasks, and each task belongs to exactly one category (`tasks.category_id` references `categories.id`). A category that still has tasks cannot be deleted (`on delete restrict`). Because of the foreign key, PostgREST can embed the category name in a task: `select=*,categories(name)`.

### Row Level Security

RLS is enabled on both tables. The public `anon` role may read and create categories, and read, create, update and delete tasks. This is open access intended for demonstration data only.

## REST API examples

Base URL: `https://<project-ref>.supabase.co/rest/v1`. Every request sends the header `apikey: <publishable key>`; requests with a body also send `Content-Type: application/json`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/categories?select=*` | all categories |
| POST | `/categories` | create a category |
| GET | `/tasks?select=*,categories(name)` | tasks with category names |
| GET | `/tasks?category_id=eq.1` | tasks of one category |
| GET | `/tasks?completed=eq.false` | incomplete tasks |
| POST | `/tasks` | create a task |
| PATCH | `/tasks?id=eq.1` | update a task, including its category |
| DELETE | `/tasks?id=eq.1` | delete a task |

Request bodies:

```json
POST /categories
{ "name": "University" }

PATCH /tasks?id=eq.1
{ "category_id": 2, "completed": true }
```

PowerShell example:

```powershell
$cfg = Get-Content config.json | ConvertFrom-Json
Invoke-RestMethod "$($cfg.supabaseUrl)/rest/v1/tasks?select=*,categories(name)&completed=eq.false" -Headers @{ apikey = $cfg.supabasePublishableKey }
```

## Setup

1. Create a new Supabase project for demonstration data.
2. Run `database.sql` in the SQL Editor.
3. Put the project URL and the **publishable** key into `config.json`. Never commit a secret or service role key or a database password.
4. Run locally with `python -m http.server` and open http://localhost:8000.
5. Deploy with GitHub Pages (Settings → Pages → branch `main`, folder `/root`).

## Pull Requests

- Statistics page implemented by my partner in this repository: https://github.com/Tur-Maksym-79828/vistula-task-manager-extended/pull/1
- Statistics page implemented by me in my partner's repository: https://github.com/mtrxxp/vistula-task-manager-extended/pull/1
