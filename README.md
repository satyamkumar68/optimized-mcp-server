![Token-Optimized MCP Server · TypeScript](docs/cover.svg)

A local Model Context Protocol server for measuring the cost of tool responses. It converts web pages to Markdown and returns a small metrics fixture as YAML.

[Run the experiment](#run-the-experiment) · [Source](src/index.ts) · [Client configuration](#configuration) · [Checks](https://github.com/satyamkumar68/optimized-mcp-server/actions/workflows/smoke.yml) · [Visual comparison](https://satyamkumar68.github.io/satyamkumar68/#tokens)

## Does YAML save tokens?

**It depends on the baseline.** The same six records produced these counts with the GPT-4o tokenizer in `js-tiktoken`.

| Format | Tokens | Relative size |
| --- | ---: | --- |
| Compact JSON | 205 | `█████████████` |
| YAML | 250 | `████████████████` |
| Two-space JSON | 308 | `████████████████████` |

YAML used **18.8% fewer** tokens than indented JSON and **22.0% more** than compact JSON. This comparison covers the response text only. It excludes MCP framing, prompts and HTML conversion.

## Run the experiment

Use Node.js 24 and npm. No API key or external database is needed.

```sh
git clone https://github.com/satyamkumar68/optimized-mcp-server.git
cd optimized-mcp-server
npm ci
npm run build
node benchmark.mjs
```

[The test](benchmark.mjs) starts the compiled server over standard input and output, discovers both tools and calls the metrics tool. It checks the record count and first value, parses the YAML and serializes the same object twice for comparison.

## How the tools work

| Tool | Example input | Behavior |
| --- | --- | --- |
| `extract_web_content` | `{"url":"https://example.com"}` | Fetches HTML, tries the native converter and uses a JavaScript fallback if the native binding is unavailable. Token counts go to stderr. |
| `query_metrics_database` | `{"query":"cpu"}` | Returns **all six simulated metrics**. The query is accepted but does not filter records. |

The metrics tool logs a warning above 8,000 tokens. It does not truncate the response. Only use the URL tool with trusted destinations in a local environment.

## Configuration

To connect this server to an MCP-compatible AI host, register it in the host's configuration file. Below are copy-pasteable templates for common hosts.

### Claude Desktop

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "token-optimized-server": {
      "command": "node",
      "args": [
        "/absolute/path/to/optimized-mcp-server/build/index.js"
      ]
    }
  }
}
```

> **Important:** Replace `/absolute/path/to/` with the actual absolute path on your system. On Windows, use double backslashes (`\\`) or forward slashes (`/`) in JSON strings.

After saving, **fully quit and restart** Claude Desktop to re-initialize the JSON-RPC handshake.

---

### VS Code / Antigravity IDE

Add the following to your MCP configuration file (typically `mcp_config.json` in your editor's settings directory):

```json
{
  "mcpServers": {
    "token-optimized-server": {
      "command": "node",
      "args": [
        "/absolute/path/to/optimized-mcp-server/build/index.js"
      ]
    }
  }
}
```

> **Windows example:**
> ```json
> "args": [
>     "C:\\Users\\YourName\\projects\\optimized-mcp-server\\build\\index.js"
> ]
> ```

---

## Usage

### Development Mode

Run the server directly from TypeScript source using `tsx` (no build step required):

```bash
npm run dev
```

### Production Mode

Build first, then start the compiled server:

```bash
npm run build
npm start
```

### MCP Inspector

The [MCP Inspector](https://github.com/modelcontextprotocol/inspector) provides a browser-based UI for testing tools, simulating LLM requests, and inspecting JSON-RPC messages — no API keys required.

```bash
npx @modelcontextprotocol/inspector node build/index.js
```

This launches a local proxy and opens the Inspector UI in your default browser. Use it to:

1. Verify the protocol handshake completes successfully.
2. Execute `extract_web_content` with a test URL.
3. Execute `query_metrics_database` and confirm YAML output.
4. Monitor `stderr` logs for token counts and threshold warnings.

---


[License](LICENSE)
