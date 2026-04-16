const { spawn } = require("node:child_process");
const { resolve } = require("node:path");
const fs = require("node:fs");

async function callMcp(toolName, args) {
  const serverPath = resolve("./dist/src/index.js");
  return new Promise((resolve) => {
    const child = spawn("node", [serverPath], {
      stdio: ["pipe", "pipe", "pipe"],
      env: process.env
    });

    let output = "";
    child.stdout.on("data", (data) => { output += data.toString(); });

    const request = {
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name: toolName, arguments: args }
    };

    child.stdin.write(JSON.stringify(request) + "\n");
    
    setTimeout(() => {
      child.kill();
      try {
        // Find JSON line anywhere in the output
        const match = output.match(/\{"result":\{"content":\[\{"type":"text","text":".*?"\}\]\},"jsonrpc":"2.0","id":\d+\}/);
        if (match) {
           const parsed = JSON.parse(match[0]);
           const textContent = parsed.result.content[0].text;
           resolve(JSON.parse(textContent));
        } else {
           // Fallback for simpler responses
           const simpleMatch = output.match(/\{"jsonrpc":"2.0",.*?\}/);
           if (simpleMatch) resolve(JSON.parse(simpleMatch[0]));
           else resolve(null);
        }
      } catch (e) { resolve(null); }
    }, 15000); 
  });
}

async function runComplexTest() {
  console.log("--- [SCENARIO 2 FINAL] ASYNC JOB WITH PERMISSION ---");
  
  const prompt = "Please create a file named 'mcp_test_file.txt' with the content 'Hello World'.";
  console.log("Step 1: Starting job...");
  const startResult = await callMcp("openclaude_run_async", { prompt });
  
  if (!startResult || !startResult.jobId) {
      console.error("CRITICAL: Failed to start job. StartResult:", startResult);
      return;
  }
  const jobId = startResult.jobId;
  console.log(`Job started. ID: ${jobId}`);

  console.log("Step 2: Polling for permission request...");
  let pendingAction = null;
  for (let i = 0; i < 30; i++) {
    const status = await callMcp("openclaude_job_status", { jobId });
    if (!status) continue;
    
    console.log(`Status poll ${i+1}: ${status.status}`);
    if (status.status === "waiting_for_confirmation") {
      pendingAction = status.pendingAction;
      break;
    }
    if (status.status === "failed") {
        console.error("Job failed early:", status.errorMessage);
        return;
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  if (!pendingAction) {
    console.error("Job never reached 'waiting_for_confirmation' status.");
    return;
  }
  console.log("Detected Pending Action Tool:", pendingAction.toolName);

  console.log("Step 3: Approving action...");
  const approveResult = await callMcp("openclaude_approve_action", { jobId });
  console.log("Approve result status:", approveResult ? approveResult.status : "NULL");

  console.log("Step 4: Polling for completion...");
  let finalResult = null;
  for (let i = 0; i < 30; i++) {
    const status = await callMcp("openclaude_job_status", { jobId });
    if (!status) continue;
    console.log(`Status poll ${i+1}: ${status.status}`);
    if (status.status === "completed") {
      finalResult = status.resultText;
      break;
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  if (finalResult) {
    console.log("SUCCESS! Final Result summary:", finalResult.substring(0, 100) + "...");
    if (fs.existsSync("mcp_test_file.txt")) {
        console.log("VERIFICATION: File 'mcp_test_file.txt' was successfully created!");
        fs.unlinkSync("mcp_test_file.txt");
    }
  } else {
    console.error("Job failed to complete or reached timeout.");
  }
}

runComplexTest().catch(console.error);
