import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolRequest
} from "@modelcontextprotocol/sdk/types.js";
import { TOOL_DEFINITIONS } from "./toolDefinitions.js";
import type { createHandlers } from "./handlers.js";

export function createToolCallDispatcher(handlers: ReturnType<typeof createHandlers>) {
  return async (request: CallToolRequest) => {
    const { name, arguments: args } = request.params;

    if (!(name in handlers)) {
      throw new Error(`Unknown tool: ${name}`);
    }

    const handler = (handlers as any)[name];
    const result = await handler(args ?? {});

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
    };
  };
}

export function createMcpServer(handlers: ReturnType<typeof createHandlers>) {
  const server = new Server(
    { name: "openclaude-gemini-mcp", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  const dispatch = createToolCallDispatcher(handlers);

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOL_DEFINITIONS
  }));

  server.setRequestHandler(CallToolRequestSchema, dispatch);

  return {
    async run() {
      const transport = new StdioServerTransport();
      await server.connect(transport);
      console.error("OpenClaude Gemini MCP server running on stdio");
    }
  };
}
