// Stand-in for the agent server's one OpenTelemetry peer this app doesn't install: the OTLP gRPC exporter. Telemetry
// goes to LangWatch through its own exporter (lib/observability.ts), so @webmcp-agents/server never loads this one.
// Its lazy import tells Turbopack to leave it alone, so a next.config.ts alias never applies; OpenNext's esbuild step
// (the Cloudflare build) still resolves it, through tsconfig.json `paths`. Loading this module throws, so a server
// that asks for gRPC fails loudly instead of running without spans: install the real package then.
//
// `paths` also names @opentelemetry/api's ESM file: langwatch requires the CommonJS one, so only that is traced into the
// Worker's node_modules, and the server's own `import()` of the package would not resolve in the Cloudflare build.
throw new Error(
  'The OTLP gRPC exporter is not installed in this app: add @opentelemetry/exporter-trace-otlp-grpc, and remove its entry in tsconfig.json `paths`.',
)

export {}
