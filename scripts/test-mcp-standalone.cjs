const { spawn } = require("node:child_process");
const { resolve } = require("node:path");

async function testMcp(toolName, args) {
  const serverPath = resolve("./dist/src/index.js");
  
  return new Promise((resolve, reject) => {
    const child = spawn("node", [serverPath], {
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env
    });

    let output = "";
    child.stdout.on("data", (data) => {
      const str = data.toString();
      output += str;
    });

    child.stderr.on("data", (data) => {
      // Quietly ignore the "running on stdio" logs
    });

    const request = {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: toolName,
        arguments: args
      }
    };

    child.stdin.write(JSON.stringify(request) + "\n");
    
    setTimeout(() => {
      child.kill();
      try {
        const lines = output.trim().split("\n");
        // Look for the JSON response wherever it is in the line
        const jsonLine = lines.find(l => l.includes('{"jsonrpc":"2.0"'));
        if (jsonLine) {
           const jsonStart = jsonLine.indexOf('{"');
           const cleanJson = jsonLine.substring(jsonStart);
           const parsed = JSON.parse(cleanJson);
           // Unwrap MCP result text
           const toolResponseText = parsed.result.content[0].text;
           resolve(JSON.parse(toolResponseText));
        } else {
           resolve("No JSON RPC response found. Full output:\n" + output);
        }
      } catch (e) {
        resolve("Parse error: " + e.message + "\nRaw output:\n" + output);
      }
    }, 15000); 
  });
}

async function run() {
  console.log("--- Starting MCP Test: openclaude_doctor ---");
  const doctor = await testMcp("openclaude_doctor", {});
  console.log("Doctor Result:", JSON.stringify(doctor, null, 2));

  console.log("\n--- Starting MCP Test: openclaude_run_sync ---");
  const syncResult = await testMcp("openclaude_run_sync", {
    prompt: "Return ONLY the word 'SCRIPTEST_SUCCESS'. No other text."
  });
  console.log("Sync Result:", JSON.stringify(syncResult, null, 2));
}

run().catch(console.error);
