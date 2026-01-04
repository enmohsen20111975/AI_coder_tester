// VPS AI Connection Diagnostic Test
// Run this in Node.js or browser console

const VPS_IP = "72.61.137.86";
const VPS_PORT = "11434";

async function testVPSConnection() {
  console.log("🧪 Testing VPS AI connection...");
  console.log(`📍 Target: ${VPS_IP}:${VPS_PORT}`);
  console.log("");
  
  try {
    // Test 1: Simple GET request to check available models
    console.log("📡 Test 1: Checking available models (GET /api/tags)...");
    const tagsResponse = await fetch(`http://${VPS_IP}:${VPS_PORT}/api/tags`, {
      method: 'GET',
      mode: 'cors'
    });
    
    if (!tagsResponse.ok) {
      throw new Error(`HTTP error! status: ${tagsResponse.status}`);
    }
    
    const tagsData = await tagsResponse.json();
    console.log("✅ GET Success!");
    console.log("📦 Available models:", tagsData.models.map(m => m.name));
    console.log("");
    
    // Test 2: POST request with AI generation
    console.log("🤖 Test 2: Generating AI response (POST /api/generate)...");
    const generateResponse = await fetch(`http://${VPS_IP}:${VPS_PORT}/api/generate`, {
      method: 'POST',
      mode: 'cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: "qwen:1.8b",
        prompt: "Say Hello World in Arabic",
        stream: false
      })
    });
    
    if (!generateResponse.ok) {
      throw new Error(`AI generation failed! status: ${generateResponse.status}`);
    }
    
    const generateData = await generateResponse.json();
    console.log("✅ POST Success!");
    console.log("💬 AI Response:", generateData.response);
    console.log("");
    
    // Test 3: Check response time
    console.log("⏱️  Test 3: Performance check...");
    const startTime = Date.now();
    await fetch(`http://${VPS_IP}:${VPS_PORT}/api/tags`);
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    console.log(`⚡ Response time: ${responseTime}ms`);
    console.log("");
    
    console.log("🎉 VPS AI is fully operational!");
    console.log("");
    console.log("📊 Summary:");
    console.log("  ✅ VPS is reachable");
    console.log("  ✅ Port 11434 is open");
    console.log("  ✅ CORS is configured correctly");
    console.log("  ✅ AI model is responding");
    console.log(`  ⚡ Response time: ${responseTime}ms`);
    
    return { 
      success: true, 
      data: generateData,
      responseTime: responseTime,
      models: tagsData.models.map(m => m.name)
    };
    
  } catch (error) {
    console.error("❌ Connection failed:", error.message);
    console.error("🔍 Error details:", error);
    console.log("");
    console.log("🔧 Troubleshooting steps:");
    console.log("  1. Check if VPS is running: SSH to VPS and run 'docker ps'");
    console.log("  2. Check if port 11434 is open: 'sudo ufw allow 11434/tcp'");
    console.log("  3. Check if Ollama is running: 'docker ps | grep ollama'");
    console.log("  4. Check CORS configuration: Ensure OLLAMA_ORIGINS='*'");
    console.log("  5. Check firewall: 'sudo ufw status'");
    console.log("  6. Check Hostinger firewall in hPanel");
    console.log("");
    console.log("📝 To fix CORS, run on VPS:");
    console.log("  docker stop ollama");
    console.log("  docker rm ollama");
    console.log("  docker run -d --name ollama \\");
    console.log("    -p 11434:11434 \\");
    console.log("    -e OLLAMA_ORIGINS='*' \\");
    console.log("    ollama/ollama");
    console.log("  docker exec ollama ollama pull qwen:1.8b");
    
    return { 
      success: false, 
      error: error.message,
      solution: "Check: 1) VPS is running, 2) Port 11434 is open, 3) CORS is enabled with OLLAMA_ORIGINS='*'"
    };
  }
}

// Run the test
testVPSConnection().then(result => {
  if (!result.success) {
    console.log("");
    console.log("❌ Test failed. Please follow the troubleshooting steps above.");
    process.exit(1);
  } else {
    console.log("");
    console.log("✅ All tests passed!");
    process.exit(0);
  }
});
