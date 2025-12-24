using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using TaskManagerAPI.Data;
using TaskManagerAPI.Models;

namespace TaskManagerAPI.Services;

public class ReminderService
{
    private readonly AppDbContext _db;
    private readonly ILogger<ReminderService> _logger;

    public ReminderService(AppDbContext db, ILogger<ReminderService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // Returns due tasks that have not been reminder-sent yet and marks them as ReminderSent.
    // The Windows Service or background worker should read these and push to RabbitMQ.
    public async Task<List<TaskItem>> DequeueDueTasksAsync(CancellationToken cancellationToken = default)
    {
        var due = await _db.Tasks
            .Include(t => t.Tags)
            .Where(t => t.DueDate <= DateTime.UtcNow && !t.ReminderSent)
            .ToListAsync(cancellationToken);

        foreach (var task in due)
        {
            task.ReminderSent = true;
        }

        await _db.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Enqueued {Count} due tasks for reminders", due.Count);

        return due;
    }

    // Simple consumer-friendly logging method that can be called by a Windows Service when a message arrives.
    public void LogReminderMessage(string message)
    {
        _logger.LogInformation("Hi your Task is due {Message}", message);
    }
}
