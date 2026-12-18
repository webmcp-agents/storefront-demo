// Stand-in for the agent server's optional OpenTelemetry peers (@opentelemetry/sdk-trace, the OTLP exporters,
// @ai-sdk/otel). @webmcp-agents/server lazy-imports them only when its `telemetry` option is set, which this app
// doesn't do, but the bundler still wants every import to resolve. Loading this module throws, so a server that
// turns telemetry on fails loudly instead of running without spans: install the real packages then.
throw new Error(
  'OpenTelemetry is not installed in this app: add @opentelemetry/sdk-trace, an OTLP exporter and @ai-sdk/otel, and remove their aliases in next.config.ts.',
)
