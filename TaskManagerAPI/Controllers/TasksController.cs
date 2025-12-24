using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskManagerAPI.Data;
using TaskManagerAPI.Models;

namespace TaskManagerAPI.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TasksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ILogger<TasksController> _logger;

    public TasksController(AppDbContext db, ILogger<TasksController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TaskItem>>> GetAll()
    {
        // Read all tasks
        try
        {
            var list = await _db.Tasks
                .Include(t => t.Tags)
                .AsNoTracking()
                .ToListAsync();
            return Ok(list);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetAll");
            return StatusCode(500, new { error = "An error occurred while fetching tasks." });
        }
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<TaskItem>> Get(int id)
    {
        // Read one item by id
        var item = await _db.Tasks
            .Include(t => t.Tags)
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id);
        if (item == null) return NotFound();
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<TaskItem>> Create(TaskItem dto)
    {
        // Add new task

        // server-side validation
        if (!ModelState.IsValid) return BadRequest(ModelState);

        // Attach existing tags or add new ones
        var tags = new List<Tag>();
        foreach (var t in dto.Tags ?? new List<Tag>())
        {
            if (string.IsNullOrWhiteSpace(t?.Name)) continue;
            var existing = await _db.Tags.FirstOrDefaultAsync(x => x.Name == t.Name);
            if (existing != null) tags.Add(existing);
            else tags.Add(new Tag { Name = t.Name });
        }

        dto.Tags = tags;
        _db.Tasks.Add(dto);
        await _db.SaveChangesAsync();

        // reload with tags to return names properly
        var created = await _db.Tasks.Include(t => t.Tags).FirstOrDefaultAsync(t => t.Id == dto.Id);

        return CreatedAtAction(nameof(Get), new { id = dto.Id }, created);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(int id, TaskItem dto)
    {
        // update existing task
        if (id != dto.Id) return BadRequest();
        if (!ModelState.IsValid) return BadRequest(ModelState);

        var existing = await _db.Tasks
            .Include(t => t.Tags)
            .FirstOrDefaultAsync(t => t.Id == id);
        if (existing == null) return NotFound();

        // update properties
        existing.Title = dto.Title;
        existing.Description = dto.Description;
        existing.DueDate = dto.DueDate;
        existing.Priority = dto.Priority;
        existing.User = dto.User;

        // synchronize tags
        existing.Tags.Clear();
        foreach (var t in dto.Tags ?? new List<Tag>())
        {
            if (string.IsNullOrWhiteSpace(t?.Name)) continue;
            var tag = await _db.Tags.FirstOrDefaultAsync(x => x.Name == t.Name);
            if (tag == null)
            {
                tag = new Tag { Name = t.Name };
                _db.Tags.Add(tag);
            }
            existing.Tags.Add(tag);
        }

        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        // Remove task by id
        var existing = await _db.Tasks.FindAsync(id);
        if (existing == null) return NotFound();

        _db.Tasks.Remove(existing);
        await _db.SaveChangesAsync();

        return NoContent();
    }
}
