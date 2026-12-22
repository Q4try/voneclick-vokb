using Microsoft.EntityFrameworkCore;
using VOneClick.Api.Models;

namespace VOneClick.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<OrgSettings> OrgSettings => Set<OrgSettings>();
    public DbSet<FormTemplate> FormTemplates => Set<FormTemplate>();
    public DbSet<Statement> Statements => Set<Statement>();
    public DbSet<ProfileChangeRequest> ProfileChangeRequests => Set<ProfileChangeRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("users");
            e.HasIndex(u => u.Username).IsUnique();
            e.HasIndex(u => u.Email);
            e.HasIndex(u => u.Role);
            e.HasIndex(u => u.Status);
        });

        modelBuilder.Entity<OrgSettings>(e =>
        {
            e.ToTable("org_settings");
        });

        modelBuilder.Entity<FormTemplate>(e =>
        {
            e.ToTable("form_templates");
            e.HasIndex(t => t.Code).IsUnique();
            e.HasIndex(t => t.IsPublished);
        });

        modelBuilder.Entity<Statement>(e =>
        {
            e.ToTable("statements");
            e.HasIndex(s => s.RegistrationNumber).IsUnique();
            e.HasIndex(s => s.CreatedAt);
            e.HasIndex(s => s.Status);

            e.HasOne(s => s.User)
                .WithMany(u => u.Statements)
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(s => s.Template)
                .WithMany(t => t.Statements)
                .HasForeignKey(s => s.TemplateId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ProfileChangeRequest>(e =>
        {
            e.ToTable("profile_change_requests");
            e.HasIndex(r => r.Status);
            e.HasIndex(r => r.CreatedAt);

            e.HasOne(r => r.User)
                .WithMany(u => u.ProfileChangeRequests)
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(r => r.ReviewedByUser)
                .WithMany()
                .HasForeignKey(r => r.ReviewedByUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });
    }
}
