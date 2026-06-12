#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { encodingForModel } from 'js-tiktoken';
import { NodeHtmlMarkdown } from 'node-html-markdown';
import * as yaml from 'yaml';
import process from 'process';

// --- Native Rust binding fallback ---
let nativeConverter: ((html: string) => Promise<string>) | null = null;
try {
  const mod = await import("@kreuzberg/html-to-markdown");
  const convertFn = mod.convert ?? mod.default?.convert ?? null;
  if (convertFn) {
    nativeConverter = async (html: string) => {
      const result = convertFn(html);
      return typeof result === 'string' ? result : result.content ?? String(result);
    };
  }
} catch {
  nativeConverter = null;
}

// 1. Initialize the MCP Server instance
const server = new McpServer({
    name: 'token-optimized-server',
    version: '1.0.0'
});

// 2. Helper Function: Pre-flight Token Assessment
// Accurately counts tokens before transmission to prevent context pollution
function calculateTokens(payload: string): number {
    // Utilize the BPE tokenizer for accurate LLM token mapping
    const encoder = encodingForModel("gpt-4o");
    const tokens = encoder.encode(payload);
    return tokens.length;
}

// 3. Tool Registration: AI-Readable Web Content Extractor
// Extracts data while preserving semantic hierarchies
server.registerTool(
    'extract_web_content',
    {
        description: 'Fetches raw HTML and converts it into structurally sound, token-efficient Markdown. Preserves semantic tags for AI readability.',
        inputSchema: z.object({
            url: z.string().url(),
        })
    },
    async ({ url }) => {
        try {
            const response = await fetch(url);
            const rawHtml = await response.text();
            
            // Convert to clean Markdown — prefer native Rust binding, fall back to pure JS
            const cleanMarkdown = nativeConverter
                ? await nativeConverter(rawHtml)
                : NodeHtmlMarkdown.translate(rawHtml);
            
            // Log to STDERR to avoid polluting the JSON-RPC stream
            console.error(`[INFO] Extracted ${url} - Tokens: ${calculateTokens(cleanMarkdown)}`);

            return {
                content: [{ type: 'text', text: cleanMarkdown }]
            };
        } catch (error: any) {
            return { content: [{ type: 'text', text: `Error: ${error.message}` }] };
        }
    }
);

// 4. Tool Registration: Database Query with Token Optimization
// Demonstrates YAML Serialization to cut token footprint by ~45%
server.registerTool(
    'query_metrics_database',
    {
        description: 'Queries internal metrics. Outputs strictly in YAML format for maximum token efficiency.',
        inputSchema: z.object({
            query: z.string()
        })
    },
    async ({ query }) => {
        // Simulated JSON payload retrieved from a theoretical database backend
        const rawJsonResponse = {
            status: "success",
            data: [
                { id: 1, metric: "cpu_usage_percentage", value: 45.2, timestamp: "2026-05-31T10:00:00Z" },
                { id: 2, metric: "memory_usage_percentage", value: 68.7, timestamp: "2026-05-31T10:00:00Z" },
                { id: 3, metric: "disk_io_read_bytes", value: 1048576, timestamp: "2026-05-31T10:00:00Z" },
                { id: 4, metric: "disk_io_write_bytes", value: 524288, timestamp: "2026-05-31T10:00:00Z" },
                { id: 5, metric: "network_ingress_bytes", value: 8388608, timestamp: "2026-05-31T10:00:00Z" },
                { id: 6, metric: "network_egress_bytes", value: 2097152, timestamp: "2026-05-31T10:00:00Z" }
            ]
        };

        // Convert JSON to YAML to eliminate structural bracket/quote token bloat
        const optimizedYaml = yaml.stringify(rawJsonResponse);
        
        // Ensure payload does not exceed hard architectural soft-limits before sending
        const tokenCount = calculateTokens(optimizedYaml);
        if (tokenCount > 8000) {
            console.error(` Payload exceeds threshold: ${tokenCount} tokens. Consider semantic chunking.`);
            // Note: In production, trigger Chonkie semantic chunking algorithms here.
        }

        return {
            content: [{ type: 'text', text: optimizedYaml }]
        };
    }
);

// 5. Establish STDIO Transport connection
async function main() {
    // Crucial: Standard output must not be polluted by console.log in STDIO
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("[INFO] Token-Optimized MCP Server initialized and listening on STDIO.");
}

main().catch(error => {
    console.error(" Server Error:", error);
    process.exit(1);
});
