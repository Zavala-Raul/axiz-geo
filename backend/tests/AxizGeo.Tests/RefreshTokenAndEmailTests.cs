using System.Net;
using System.Text;
using System.Text.Json;
using AxizGeo.Application.DTOs;
using AxizGeo.Domain.Enums;
using AxizGeo.Infrastructure.Identity;
using AxizGeo.Infrastructure.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace AxizGeo.Tests;

public class RefreshTokenAndEmailTests
{
    [Fact]
    public void RefreshToken_IsActive_ChecksExpirationAndRevocation()
    {
        var now = DateTime.UtcNow;
        var token = new RefreshToken
        {
            UserId = Guid.NewGuid(),
            TokenHash = AuthService.HashToken("sample-raw-token"),
            CreatedAt = now,
            ExpiresAt = now.AddDays(7)
        };

        Assert.Equal(64, token.TokenHash.Length);
        Assert.True(token.IsActive(now));
        Assert.False(token.IsActive(now.AddDays(8)));

        token.RevokedAt = now.AddMinutes(5);
        Assert.False(token.IsActive(now.AddMinutes(6)));
    }

    [Fact]
    public async Task EmailChannel_NoOpsSafely_WhenDisabled()
    {
        var options = Options.Create(new EmailNotificationOptions { Enabled = false });
        var channel = new EmailAlertNotificationChannel(options, NullLogger<EmailAlertNotificationChannel>.Instance);

        var alert = BuildSampleAlert();

        await channel.SendAlertAsync(alert);

        var subject = EmailAlertNotificationChannel.BuildSubject(alert);
        var html = EmailAlertNotificationChannel.BuildHtmlBody(alert);

        Assert.StartsWith("[HISTÓRICA]", subject);
        Assert.Contains("T-101", subject);
        Assert.Contains("openstreetmap.org", html);
    }

    [Fact]
    public async Task EmailChannel_DispatchesHttpsWebhook_WithArrayOrCommaSeparatedRecipients()
    {
        string? capturedBody = null;
        Uri? capturedUri = null;

        var handler = new StubHttpMessageHandler(async (req, ct) =>
        {
            capturedUri = req.RequestUri;
            capturedBody = req.Content is not null ? await req.Content.ReadAsStringAsync(ct) : null;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("{\"ok\":true}", Encoding.UTF8, "application/json")
            };
        });

        var factory = new StubHttpClientFactory(handler);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Notifications:Email:Recipients"] = "monitoreo1@axiz.demo, monitoreo2@axiz.demo"
            })
            .Build();

        var options = Options.Create(new EmailNotificationOptions
        {
            Enabled = true,
            WebhookUrl = "https://script.google.com/macros/s/test-webhook/exec",
            WebhookSecret = "test-secret-token",
            FromName = "Axiz Geo Monitoreo"
        });

        var channel = new EmailAlertNotificationChannel(
            options,
            NullLogger<EmailAlertNotificationChannel>.Instance,
            factory,
            config);

        await channel.SendAlertAsync(BuildSampleAlert());

        Assert.Equal("https://script.google.com/macros/s/test-webhook/exec", capturedUri?.ToString());
        Assert.NotNull(capturedBody);

        using var doc = JsonDocument.Parse(capturedBody!);
        Assert.Equal("test-secret-token", doc.RootElement.GetProperty("secret").GetString());
        Assert.Equal(2, doc.RootElement.GetProperty("recipients").GetArrayLength());
        Assert.Contains("T-101", doc.RootElement.GetProperty("subject").GetString());
        Assert.Contains("openstreetmap.org", doc.RootElement.GetProperty("htmlBody").GetString());
    }

    private static AlertDto BuildSampleAlert() => new(
        Guid.NewGuid(),
        AlertType.Deviation,
        AlertSeverity.High,
        AlertStatus.New,
        "Unidad T-101 fuera del corredor autorizado",
        new AlertUnitSummaryDto(Guid.NewGuid(), "T-101"),
        new AlertTripSummaryDto(Guid.NewGuid(), "Puente III -> Oradel"),
        "Carlos Méndez",
        new GeoJsonPointDto("Point", [-99.5540, 27.5550]),
        null,
        IsHistorical: true,
        DateTime.UtcNow,
        null,
        null,
        null);

    private sealed class StubHttpClientFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class StubHttpMessageHandler(
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            responder(request, cancellationToken);
    }
}
