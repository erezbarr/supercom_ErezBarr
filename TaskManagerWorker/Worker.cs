using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Data.SqlClient;
using System.Data;

namespace TaskManagerWorker;

public class Worker : BackgroundService
{
    private readonly ILogger<Worker> _logger;
    private readonly IConfiguration _config;
    private IConnection? _connection;
    private IModel? _channel;
    private string _connString;
    private string _queueName = "task_reminders";

    public Worker(ILogger<Worker> logger, IConfiguration config)
    {
        _logger = logger;
        _config = config;
        _connString = config.GetConnectionString("DefaultConnection") ?? "Server=(localdb)\\mssqllocaldb;Database=TaskManagerDb;Trusted_Connection=True;";
    }

    public override Task StartAsync(CancellationToken cancellationToken)
    {
        // connect to rabbit
        try
        {
            var factory = new ConnectionFactory() { HostName = "localhost" };
            _connection = factory.CreateConnection();
            _channel = _connection.CreateModel();
            _channel.QueueDeclare(queue: _queueName, durable: true, exclusive: false, autoDelete: false, arguments: null);
            _channel.BasicQos(0, 1, false);

            var consumer = new EventingBasicConsumer(_channel);
            consumer.Received += (model, ea) =>
            {
                var body = ea.Body.ToArray();
                var msg = Encoding.UTF8.GetString(body);
                _logger.LogInformation("Hi your Task is due {Message}", msg);
                _channel.BasicAck(ea.DeliveryTag, false);
            };
            _channel.BasicConsume(queue: _queueName, autoAck: false, consumer: consumer);

            _logger.LogInformation("Connected to RabbitMQ and consuming {Queue}", _queueName);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to connect to RabbitMQ in worker start");
        }

        return base.StartAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Worker running. Polling DB for due tasks every 15s.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var conn = new SqlConnection(_connString);
                await conn.OpenAsync(stoppingToken);

                // select tasks that are due and not yet reminded
                using var cmd = conn.CreateCommand();
                cmd.CommandText = "SELECT Id, Title FROM Tasks WHERE DueDate <= @now AND ReminderSent = 0";
                cmd.Parameters.Add(new SqlParameter("@now", SqlDbType.DateTime2) { Value = DateTime.UtcNow });

                var due = new List<(int Id, string Title)>();
                using var reader = await cmd.ExecuteReaderAsync(stoppingToken);
                while (await reader.ReadAsync(stoppingToken))
                {
                    due.Add((reader.GetInt32(0), reader.GetString(1)));
                }

                foreach (var t in due)
                {
                    // attempt to mark reminder using optimistic concurrency: update only if ReminderSent = 0
                    using var upd = conn.CreateCommand();
                    upd.CommandText = "UPDATE Tasks SET ReminderSent = 1 WHERE Id = @id AND ReminderSent = 0";
                    upd.Parameters.Add(new SqlParameter("@id", SqlDbType.Int) { Value = t.Id });

                    var affected = await upd.ExecuteNonQueryAsync(stoppingToken);
                    if (affected == 0)
                    {
                        _logger.LogInformation("Task {Id} already handled by another process", t.Id);
                        continue;
                    }

                    // publish to rabbit
                    if (_channel != null && _channel.IsOpen)
                    {
                        var payload = JsonSerializer.Serialize(new { Id = t.Id, Title = t.Title });
                        var body = Encoding.UTF8.GetBytes(payload);
                        var props = _channel.CreateBasicProperties();
                        props.Persistent = true;
                        _channel.BasicPublish(exchange: "", routingKey: _queueName, basicProperties: props, body: body);
                        _logger.LogInformation("Published reminder for Task {Id}", t.Id);
                    }
                    else
                    {
                        _logger.LogWarning("Channel not available, task {Id} marked but not published", t.Id);
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error while polling DB and publishing reminders");
            }

            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }
    }

    public override Task StopAsync(CancellationToken cancellationToken)
    {
        try
        {
            _channel?.Close();
            _connection?.Close();
        }
        catch { }
        return base.StopAsync(cancellationToken);
    }
}
