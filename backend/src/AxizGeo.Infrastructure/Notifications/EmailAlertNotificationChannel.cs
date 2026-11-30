using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Net.Mail;
using System.Text.Json;
using AxizGeo.Application.Abstractions;
using AxizGeo.Application.DTOs;
using AxizGeo.Domain.Enums;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace AxizGeo.Infrastructure.Notifications;

public sealed class EmailNotificationOptions
{
    public const string SectionName = "Notifications:Email";

    public bool Enabled { get; set; } = false;
    public string WebhookUrl { get; set; } = string.Empty;
    public string WebhookSecret { get; set; } = string.Empty;
    public string SmtpHost { get; set; } = "smtp.gmail.com";
    public int SmtpPort { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromEmail { get; set; } = string.Empty;
    public string FromName { get; set; } = "Axiz Geo Monitoreo";
    public string[] Recipients { get; set; } = [];
    public bool OnlyHighSeverity { get; set; } = false;
}

/// <summary>
/// Canal de notificación por correo electrónico (HTTPS Webhook o SMTP tradicional) enchufable a través de IAlertNotificationChannel.
/// </summary>
public sealed class EmailAlertNotificationChannel(
    IOptions<EmailNotificationOptions> options,
    ILogger<EmailAlertNotificationChannel> logger,
    IHttpClientFactory? httpClientFactory = null,
    IConfiguration? configuration = null) : IAlertNotificationChannel
{
    private readonly EmailNotificationOptions _options = options.Value;

    public async Task SendAlertAsync(AlertDto alert, CancellationToken ct = default)
    {
        if (!_options.Enabled)
        {
            logger.LogDebug("Canal de correo deshabilitado; se omite envío para alerta {AlertId}.", alert.Id);
            return;
        }

        if (_options.OnlyHighSeverity && alert.Severity != AlertSeverity.High)
            return;

        var cleanRecipients = ResolveRecipients();
        if (cleanRecipients.Length == 0)
        {
            logger.LogWarning("Notifications:Email está habilitado pero no se encontraron destinatarios en Recipients (ej. Notifications__Email__Recipients__0).");
            return;
        }

        var subject = BuildSubject(alert);
        var htmlBody = BuildHtmlBody(alert);

        // Prioridad 1: Envío vía HTTPS Webhook (puerto 443, compatible con entornos cloud que filtran puertos SMTP 25/465/587)
        if (!string.IsNullOrWhiteSpace(_options.WebhookUrl))
        {
            await SendViaWebhookAsync(alert, cleanRecipients, subject, htmlBody, ct);
            return;
        }

        // Prioridad 2: Respaldo SMTP tradicional (desarrollo local o instancias con puertos 587/2525 habilitados)
        if (string.IsNullOrWhiteSpace(_options.SmtpHost) ||
            string.IsNullOrWhiteSpace(_options.FromEmail))
        {
            logger.LogWarning("Notifications:Email está habilitado por SMTP pero faltan SmtpHost, FromEmail o WebhookUrl.");
            return;
        }

        using var message = new MailMessage
        {
            From = new MailAddress(_options.FromEmail, _options.FromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true
        };

        foreach (var recipient in cleanRecipients)
        {
            message.To.Add(recipient);
        }

        using var client = new SmtpClient(_options.SmtpHost, _options.SmtpPort)
        {
            EnableSsl = _options.UseSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network
        };

        if (!string.IsNullOrWhiteSpace(_options.Username))
        {
            client.Credentials = new NetworkCredential(_options.Username, _options.Password);
        }

        await client.SendMailAsync(message, ct);
        logger.LogInformation(
            "Correo de alerta {AlertId} ({Type}) enviado por SMTP a {Count} destinatario(s).",
            alert.Id,
            alert.Type,
            message.To.Count);
    }

    private string[] ResolveRecipients()
    {
        var items = new List<string>();

        if (_options.Recipients is { Length: > 0 })
        {
            foreach (var entry in _options.Recipients)
            {
                if (!string.IsNullOrWhiteSpace(entry))
                {
                    items.AddRange(entry.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
                }
            }
        }

        var rawScalarRecipients = configuration?[$"{EmailNotificationOptions.SectionName}:Recipients"];
        if (!string.IsNullOrWhiteSpace(rawScalarRecipients))
        {
            items.AddRange(rawScalarRecipients.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        }

        return items
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private async Task SendViaWebhookAsync(
        AlertDto alert,
        string[] recipients,
        string subject,
        string htmlBody,
        CancellationToken ct)
    {
        var createdFallback = httpClientFactory is null;
        var httpClient = httpClientFactory?.CreateClient() ?? new HttpClient();
        try
        {
            httpClient.Timeout = TimeSpan.FromSeconds(15);

            var payload = new
            {
                secret = _options.WebhookSecret,
                recipients,
                to = string.Join(",", recipients),
                subject,
                htmlBody,
                fromName = _options.FromName
            };

            using var response = await httpClient.PostAsJsonAsync(_options.WebhookUrl.Trim(), payload, ct);
            var responseBody = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "El Webhook HTTPS de correo devolvió HTTP {StatusCode} para alerta {AlertId}: {Body}",
                    (int)response.StatusCode,
                    alert.Id,
                    responseBody);
                return;
            }

            if (TryReadWebhookFailure(responseBody, out var scriptError))
            {
                logger.LogWarning(
                    "El Webhook HTTPS de correo rechazó el envío para alerta {AlertId}: {Error}",
                    alert.Id,
                    scriptError);
                return;
            }

            logger.LogInformation(
                "Correo de alerta {AlertId} ({Type}) enviado vía HTTPS Webhook a {Count} destinatario(s).",
                alert.Id,
                alert.Type,
                recipients.Length);
        }
        finally
        {
            if (createdFallback)
            {
                httpClient.Dispose();
            }
        }
    }

    private static bool TryReadWebhookFailure(string responseBody, out string errorMessage)
    {
        errorMessage = string.Empty;
        if (string.IsNullOrWhiteSpace(responseBody))
            return false;

        try
        {
            using var doc = JsonDocument.Parse(responseBody);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty("ok", out var okProp) &&
                okProp.ValueKind == JsonValueKind.False)
            {
                errorMessage = doc.RootElement.TryGetProperty("error", out var errProp)
                    ? errProp.GetString() ?? "Respuesta con ok=false"
                    : "Respuesta con ok=false";
                return true;
            }
        }
        catch
        {
            // Respuesta no JSON (ej. HTML de confirmación); no se considera error explícito si el status fue 2xx
        }

        return false;
    }

    public static string BuildSubject(AlertDto alert)
    {
        var prefix = alert.IsHistorical ? "[HISTÓRICA] " : string.Empty;
        return $"{prefix}[Axiz Geo · {alert.Severity}] {alert.Unit.EconomicNumber} — {alert.Type}";
    }

    public static string BuildHtmlBody(AlertDto alert)
    {
        var coordsHtml = "Sin coordenadas asociadas";
        if (alert.Location?.Coordinates is { Length: >= 2 })
        {
            var lng = alert.Location.Coordinates[0].ToString("F6", CultureInfo.InvariantCulture);
            var lat = alert.Location.Coordinates[1].ToString("F6", CultureInfo.InvariantCulture);
            var osmUrl = $"https://www.openstreetmap.org/?mlat={lat}&mlon={lng}#map=15/{lat}/{lng}";
            coordsHtml = $"<a href=\"{osmUrl}\" style=\"color:#213D71;\">{lat}, {lng} (Ver en OpenStreetMap)</a>";
        }

        var localTimeLabel = FormatBorderTime(alert.CreatedAt);
        var encodedMessage = WebUtility.HtmlEncode(alert.Message);
        var encodedUnit = WebUtility.HtmlEncode(alert.Unit.EconomicNumber);
        var encodedOperator = WebUtility.HtmlEncode(alert.OperatorName);
        var encodedRoute = WebUtility.HtmlEncode(alert.Trip.RouteName);

        return $"""
            <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;border:1px solid #d1d5db;border-radius:8px;overflow:hidden;">
              <div style="background:#213D71;color:#ffffff;padding:16px 20px;">
                <h2 style="margin:0;font-size:18px;letter-spacing:0.5px;">AXIZ GEO · Alerta Operativa</h2>
              </div>
              <div style="padding:20px;color:#1f2937;line-height:1.5;">
                <p style="margin-top:0;font-size:15px;"><strong>{encodedMessage}</strong></p>
                <table style="width:100%;border-collapse:collapse;font-size:14px;">
                  <tr><td style="padding:6px 0;color:#6b7280;">Unidad:</td><td><strong>{encodedUnit}</strong></td></tr>
                  <tr><td style="padding:6px 0;color:#6b7280;">Operador:</td><td>{encodedOperator}</td></tr>
                  <tr><td style="padding:6px 0;color:#6b7280;">Ruta autorizada:</td><td>{encodedRoute}</td></tr>
                  <tr><td style="padding:6px 0;color:#6b7280;">Severidad / Tipo:</td><td>{alert.Severity} / {alert.Type}</td></tr>
                  <tr><td style="padding:6px 0;color:#6b7280;">Hora Nuevo Laredo:</td><td>{localTimeLabel}</td></tr>
                  <tr><td style="padding:6px 0;color:#6b7280;">Ubicación:</td><td>{coordsHtml}</td></tr>
                </table>
              </div>
              <div style="background:#f3f4f6;padding:12px 20px;font-size:12px;color:#6b7280;">
                Esta alerta requiere verificación humana en el Panel de Monitoreo de Axiz Geo.
              </div>
            </div>
            """;
    }

    private static string FormatBorderTime(DateTime utcDateTime)
    {
        try
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Matamoros");
            var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utcDateTime, DateTimeKind.Utc), tz);
            return $"{local:yyyy-MM-dd HH:mm:ss} (America/Matamoros)";
        }
        catch
        {
            return $"{utcDateTime:yyyy-MM-dd HH:mm:ss} UTC";
        }
    }
}
