# TaskManagerAPI

Backend API for Task Manager application (ASP.NET Core + EF Core + RabbitMQ)

## Database schema

Tables:
- Tasks
- Tags
- TaskTag (many-to-many)

## SQL Query: tasks with at least two tags, including tag names, sorted by number of tags desc

```sql
SELECT t.Id, t.Title, COUNT(tt.TagId) as TagCount,
       STRING_AGG(g.Name, ',') as TagNames
FROM Tasks t
JOIN TaskTag tt ON tt.TasksId = t.Id
JOIN Tags g ON g.Id = tt.TagId
GROUP BY t.Id, t.Title
HAVING COUNT(tt.TagId) >= 2
ORDER BY TagCount DESC;
```

