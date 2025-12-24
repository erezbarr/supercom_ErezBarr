using Microsoft.EntityFrameworkCore;
using TaskManagerAPI.Data;
using TaskManagerAPI.Services;
using TaskManagerAPI.Models;
using System.Linq;
using System.Text.RegularExpressions;

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowReactDev", policy =>
    {
        policy.AllowAnyHeader().AllowAnyMethod().AllowCredentials().WithOrigins("http://localhost:3000");
    });
});

// Configure EF Core with connection string from configuration (falls back to LocalDB)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
                       ?? "Server=(localdb)\\mssqllocaldb;Database=TaskManagerDb;Trusted_Connection=True;";
builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));

// Reminder service (used by background worker)
builder.Services.AddScoped<ReminderService>();

// Register background worker that will push due tasks to RabbitMQ and also consume the queue to log messages
builder.Services.AddHostedService<RabbitMqWorker>();

var app = builder.Build();

string MaskConnectionString(string cs)
{
    if (string.IsNullOrEmpty(cs)) return cs;
    try
    {
        // mask password or pwd in connection strings
        return Regex.Replace(cs, "(Password|Pwd)=[^;]+", "$1=****", RegexOptions.IgnoreCase);
    }
    catch
    {
        return cs;
    }
}

// Ensure database can be created and perform a small verification/seed so you can see the tables in SSMS/Explorer
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    // Log which connection string is being used (masked)
    logger.LogInformation("Using DB connection: {Conn}", MaskConnectionString(connectionString));

    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        // Try to connect
        if (db.Database.CanConnect())
        {
            logger.LogInformation("Database connection successful. Ensuring database and tables exist...");

            // Create database schema if it doesn't exist. This is safe for a brand new DB.
            db.Database.EnsureCreated();

            // Seed a sample tag and task if none exist so you can verify from SSMS/Object Explorer
            if (!db.Tags.Any())
            {
                var sampleTag = new Tag { Name = "Sample" };
                db.Tags.Add(sampleTag);

                var sampleTask = new TaskItem
                {
                    Title = "Sample Task",
                    Description = "This is a seeded sample task",
                    DueDate = DateTime.UtcNow.AddDays(1),
                    Priority = PriorityLevel.Medium,
                    User = new UserDetails { FullName = "Demo User", Email = "demo@example.com", Telephone = "123456789" },
                };
                sampleTask.Tags.Add(sampleTag);
                db.Tasks.Add(sampleTask);

                db.SaveChanges();

                logger.LogInformation("Seeded sample Tag and Task into the database.");
            }
            else
            {
                logger.LogInformation("Database already contains tags/tasks. No seeding performed.");
            }
        }
        else
        {
            logger.LogWarning("Cannot connect to database. Check connection string in configuration.");
        }
    }
    catch (Exception ex)
    {
        var logger2 = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger2.LogError(ex, "Error while ensuring database or seeding sample data.");
    }
}

// Only enforce HTTPS redirection in non-development environments to avoid redirecting HTTP dev server to an unavailable HTTPS endpoint
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseCors("AllowReactDev");
app.UseAuthorization();

app.MapControllers();

app.Run();
