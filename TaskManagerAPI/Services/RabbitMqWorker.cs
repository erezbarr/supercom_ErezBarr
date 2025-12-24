using Microsoft.Extensions.Hosting;
using System.Text.Json;
using TaskManagerAPI.Data;
using TaskManagerAPI.Models;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using Microsoft.Extensions.DependencyInjection;

namespace TaskManagerAPI.Services;

public class RabbitMqWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RabbitMqWorker> _logger;

    public RabbitMqWorker(IServiceScopeFactory scopeFactory, ILogger<RabbitMqWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Reminder scanner started (RabbitMQ disabled) - scanning DB for due tasks");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

                var due = await db.Tasks
                    .Include(t => t.Tags)
                    .Where(t => t.DueDate <= DateTime.UtcNow && !t.ReminderSent)
                    .ToListAsync(stoppingToken);

                foreach (var task in due)
                {
                    try
                    {
                        task.ReminderSent = true;
                        await db.SaveChangesAsync(stoppingToken);

                        var payload = JsonSerializer.Serialize(new { task.Id, task.Title });
                        _logger.LogInformation("Hi your Task is due {Message}", payload);
                    }
                    catch (DbUpdateConcurrencyException)
                    {
                        _logger.LogWarning("Concurrency conflict while marking ReminderSent for Task {Id}", task.Id);
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error while processing due task {Id}", task.Id);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error while scanning due tasks");
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }
}
