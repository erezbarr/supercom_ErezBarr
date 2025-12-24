using Microsoft.EntityFrameworkCore;
using TaskManagerAPI.Models;

namespace TaskManagerAPI.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<Tag> Tags => Set<Tag>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<TaskItem>(entity =>
        {
            entity.OwnsOne(t => t.User, u =>
            {
                u.Property(p => p.FullName).IsRequired().HasMaxLength(200);
                u.Property(p => p.Telephone).IsRequired().HasMaxLength(50);
                u.Property(p => p.Email).IsRequired().HasMaxLength(200);
            });

            entity.HasIndex(t => t.DueDate);
            entity.HasIndex(t => t.Priority);
        });

        modelBuilder.Entity<Tag>(entity =>
        {
            entity.HasIndex(t => t.Name).IsUnique();
        });

        // Configure many-to-many between TaskItem and Tag (EF Core will create join table)
        modelBuilder.Entity<TaskItem>()
            .HasMany(t => t.Tags)
            .WithMany(t => t.Tasks);
    }
}
