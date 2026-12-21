using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using VOneClick.Api.Data;
using VOneClick.Api.Models;
using VOneClick.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// ---------------------------------------------------------------------------
// Portable paths: relative paths in appsettings.json are resolved against the
// application folder (e.g. "..\\storage" => <install root>\storage), so the
// whole package can be unpacked into any folder or drive.
// ---------------------------------------------------------------------------
static string ResolvePath(string? value, string fallbackRelative)
{
    var v = string.IsNullOrWhiteSpace(value) ? fallbackRelative : value;
    return Path.IsPathRooted(v) ? v : Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, v));
}

var overrides = new Dictionary<string, string?>
{
    ["Storage:RootPath"] = ResolvePath(builder.Configuration["Storage:RootPath"], Path.Combine("..", "storage")),
    ["Storage:LibreOfficePath"] = ResolvePath(builder.Configuration["Storage:LibreOfficePath"],
        Path.Combine("..", "tools", "libreoffice", "program", "soffice.exe"))
};

// Cloud hosting support: DATABASE_URL (postgres:// or postgresql://user:pass@host:port/db) and PORT
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
if (!string.IsNullOrWhiteSpace(databaseUrl) && databaseUrl.StartsWith("postgres", StringComparison.OrdinalIgnoreCase))
{
    var uri = new Uri(databaseUrl);
    var userInfo = uri.UserInfo.Split(':', 2);
    var requireSsl = databaseUrl.Contains("sslmode=require", StringComparison.OrdinalIgnoreCase)
                     || uri.Host.Contains("neon.tech", StringComparison.OrdinalIgnoreCase);
    var sslMode = requireSsl ? "Require" : "Prefer";
    overrides["ConnectionStrings:DefaultConnection"] =
        $"Host={uri.Host};Port={(uri.Port > 0 ? uri.Port : 5432)};Database={uri.AbsolutePath.TrimStart('/')};" +
        $"Username={Uri.UnescapeDataString(userInfo[0])};Password={(userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "")};" +
        $"SSL Mode={sslMode};Trust Server Certificate=true;Pooling=true;Maximum Pool Size=10;Timeout=30;Command Timeout=60";
}
builder.Configuration.AddInMemoryCollection(overrides);

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Database (PostgreSQL)
var connStr = builder.Configuration.GetConnectionString("DefaultConnection")
              ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connStr));

// Auth & JWT
var jwtSecret = builder.Configuration["Jwt:Secret"]
                ?? throw new InvalidOperationException("Jwt:Secret is missing.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "VOneClick.VOKB",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "VOneClick.Users",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
        };
    });

builder.Services.AddAuthorization();

// Services
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<ValidationService>();
builder.Services.AddScoped<TemplateRenderService>();
builder.Services.AddScoped<DocxGeneratorService>();
builder.Services.AddScoped<PdfAConverterService>();

builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
    });
});

var app = builder.Build();

// Ensure storage directories exist
var storageRoot = app.Configuration["Storage:RootPath"]!;
Directory.CreateDirectory(Path.Combine(storageRoot, "documents"));
Directory.CreateDirectory(Path.Combine(storageRoot, "branding"));
Directory.CreateDirectory(Path.Combine(storageRoot, "tmp"));

// Ensure PostgreSQL schema and seed initial УЗ «ВОКБ» data + 6 templates
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>();
    await db.Database.EnsureCreatedAsync();
    await DbSeeder.SeedAsync(db, hasher);
}

app.UseCors();
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// SPA fallback for client-side React Router routes
app.MapFallbackToFile("index.html");

app.Run();
