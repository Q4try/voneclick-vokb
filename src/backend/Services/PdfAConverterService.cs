using System.Collections.Concurrent;
using System.Diagnostics;

namespace VOneClick.Api.Services;

public class PdfAConverterService
{
    private readonly IConfiguration _config;
    private readonly ILogger<PdfAConverterService> _logger;
    private static readonly int MaxConcurrency = OperatingSystem.IsLinux() ? 1 : 2;
    private static readonly SemaphoreSlim _semaphore = new(MaxConcurrency, MaxConcurrency);
    private static readonly ConcurrentQueue<int> _profileSlots = new(Enumerable.Range(0, MaxConcurrency));

    public PdfAConverterService(IConfiguration config, ILogger<PdfAConverterService> logger)
    {
        _config = config;
        _logger = logger;
    }

    /// <summary>
    /// Converts a DOCX byte array to an ISO 19005-2 compliant PDF/A-2b byte array using portable LibreOffice.
    /// Uses a reusable 2-slot LibreOffice user profile pool so repeated conversions finish in ~1-2s.
    /// </summary>
    public async Task<byte[]> ConvertDocxToPdfAAsync(byte[] docxBytes, CancellationToken ct = default)
    {
        var sofficePath = _config["Storage:LibreOfficePath"]
                          ?? Path.Combine(AppContext.BaseDirectory, "..", "tools", "libreoffice", "program", "soffice.exe");

        if (!File.Exists(sofficePath))
            throw new FileNotFoundException($"LibreOffice не найден по пути: {sofficePath}");

        var storageRoot = _config["Storage:RootPath"] ?? Path.Combine(AppContext.BaseDirectory, "..", "storage");
        var workId = Guid.NewGuid().ToString("N");
        var workDir = Path.Combine(storageRoot, "tmp", workId);
        Directory.CreateDirectory(workDir);

        var inputDocx = Path.Combine(workDir, "document.docx");
        var expectedPdf = Path.Combine(workDir, "document.pdf");

        await _semaphore.WaitAsync(ct);
        int slot = 0;
        var hasSlot = _profileSlots.TryDequeue(out slot);
        try
        {
            var profileDir = Path.Combine(storageRoot, "lo_profiles", $"slot_{slot}");
            Directory.CreateDirectory(profileDir);

            await File.WriteAllBytesAsync(inputDocx, docxBytes, ct);

            // Convert to PDF/A-2b (SelectPdfVersion = 2 => PDF/A-2b per LibreOffice writer_pdf_Export filter)
            var profileUri = new Uri(profileDir).AbsoluteUri;
            var filter = "pdf:writer_pdf_Export:{\"SelectPdfVersion\":{\"type\":\"long\",\"value\":2}}";

            var psi = new ProcessStartInfo
            {
                FileName = sofficePath,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = workDir
            };

            psi.ArgumentList.Add("--headless");
            psi.ArgumentList.Add("--norestore");
            psi.ArgumentList.Add("--nofirststartwizard");
            psi.ArgumentList.Add($"-env:UserInstallation={profileUri}");
            psi.ArgumentList.Add("--convert-to");
            psi.ArgumentList.Add(filter);
            psi.ArgumentList.Add("--outdir");
            psi.ArgumentList.Add(workDir);
            psi.ArgumentList.Add(inputDocx);

            using var process = Process.Start(psi)
                ?? throw new InvalidOperationException("Не удалось запустить LibreOffice для генерации PDF/A.");

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(45));

            var stdOutTask = process.StandardOutput.ReadToEndAsync(timeoutCts.Token);
            var stdErrTask = process.StandardError.ReadToEndAsync(timeoutCts.Token);

            await process.WaitForExitAsync(timeoutCts.Token);
            var stdOut = await stdOutTask;
            var stdErr = await stdErrTask;

            if (process.ExitCode != 0 || !File.Exists(expectedPdf))
            {
                _logger.LogError("LibreOffice failed (exit {Code}). StdOut: {Out}. StdErr: {Err}",
                    process.ExitCode, stdOut, stdErr);
                throw new InvalidOperationException($"Ошибка конвертации PDF/A (код {process.ExitCode}): {stdErr}");
            }

            return await File.ReadAllBytesAsync(expectedPdf, ct);
        }
        finally
        {
            if (hasSlot) _profileSlots.Enqueue(slot);
            _semaphore.Release();
            try
            {
                if (Directory.Exists(workDir))
                    Directory.Delete(workDir, true);
            }
            catch
            {
                // Ignore temp cleanup races
            }
        }
    }
}
