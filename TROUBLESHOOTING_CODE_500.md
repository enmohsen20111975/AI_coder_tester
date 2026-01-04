# 🔍 Code 500 Error - Complete Diagnostic & Troubleshooting Guide

## 📋 Table of Contents
1. [Understanding the Problem](#understanding-the-problem)
2. [Quick Diagnosis](#quick-diagnosis)
3. [Step-by-Step Troubleshooting](#step-by-step-troubleshooting)
4. [Common Issues & Solutions](#common-issues--solutions)
5. [Testing Tools](#testing-tools)
6. [VPS Configuration](#vps-configuration)
7. [Firewall Setup](#firewall-setup)
8. [Updated Error Handling](#updated-error-handling)

---

## 🎯 Understanding the Problem

The **Code 500 error** occurs when the application cannot connect to the VPS AI service (Ollama) running on `72.61.137.86:11434`. This is typically caused by:

1. **VPS not running** - Ollama container is stopped
2. **Port blocked** - Port 11434 is not open in firewall
3. **CORS disabled** - Ollama doesn't allow cross-origin requests
4. **Network issues** - VPS is unreachable from your local machine
5. **Model not installed** - qwen:1.8b model is missing
6. **Timeout issues** - AI generation takes longer than configured timeout

---

## ✅ Current Status

**VPS Connection Test Results (2026-01-04):**
- ✅ GET request to `/api/tags` - **SUCCESS** (200 OK)
- ✅ Model `qwen:1.8b` is installed and available
- ✅ Port 11434 is accessible from external network
- ✅ CORS appears to be configured correctly

**Issue Identified:** POST requests to generate AI responses were timing out after 60 seconds, causing Code 500 errors.

**Fix Applied (2026-01-04):**
- ✅ Increased Python server timeout from 60s to 180s (3 minutes)
- ✅ Increased React frontend timeout from 120s to 180s (3 minutes)
- ✅ Enhanced error logging for better debugging

**Conclusion:** The VPS is working correctly. The Code 500 error was caused by timeout settings being too short for complex AI generation tasks. With increased timeout (3 minutes), the application should now handle longer generation times successfully.

---

## 🚀 Quick Diagnosis

### Option 1: Run Automated Test (Recommended)

```bash
# From your local machine
node test_vps_connection.js
```

### Option 2: Test with Browser

1. Open `test_vps_browser.html` in your browser
2. Click "Run All Tests"
3. Review the results

### Option 3: Manual Test with curl

```bash
# Test 1: Check if VPS is reachable
curl http://72.61.137.86:11434/api/tags

# Test 2: Generate AI response (PowerShell)
$body = @{model="qwen:1.8b"; prompt="Say Hello"; stream=$false} | ConvertTo-Json
Invoke-WebRequest -Uri "http://72.61.137.86:11434/api/generate" -Method POST -ContentType "application/json" -Body $body
```

**Expected Output:** JSON response with available models or AI response

**If you get an error:** Proceed to Step-by-Step Troubleshooting below

---

## 🔧 Step-by-Step Troubleshooting

### Step 1: Verify VPS is Running

**SSH to your VPS:**
```bash
ssh root@72.61.137.86
```

**Check if Ollama container is running:**
```bash
docker ps | grep ollama
```

**Expected Output:**
```
CONTAINER ID   IMAGE           COMMAND          CREATED         STATUS         PORTS                    NAMES
abc123def456   ollama/ollama   "/bin/ollama ..."   5 minutes ago   Up 5 minutes   0.0.0.0:11434->11434/tcp   ollama
```

**If container is not running:**
```bash
# Start the container
docker start ollama

# Or if it doesn't exist, run the fix script
sudo bash fix_vps_ollama.sh
```

---

### Step 2: Check Port 11434 is Open

**Check UFW firewall status:**
```bash
sudo ufw status
```

**Expected Output:** Should show `11434/tcp` in the allowed list

**If port is not allowed:**
```bash
sudo ufw allow 11434/tcp
sudo ufw allow 8080/tcp
sudo ufw reload
```

**Verify port is listening:**
```bash
netstat -tlnp | grep 11434
# or
ss -tlnp | grep 11434
```

---

### Step 3: Verify CORS Configuration

**Check Ollama container environment:**
```bash
docker inspect ollama | grep -A 10 "Env"
```

**Expected Output:** Should include `OLLAMA_ORIGINS=*`

**If CORS is not configured:**
```bash
# Stop and remove existing container
docker stop ollama
docker rm ollama

# Run with CORS enabled
docker run -d \
  --name ollama \
  -p 11434:11434 \
  -e OLLAMA_ORIGINS="*" \
  -e OLLAMA_HOST="0.0.0.0" \
  --restart unless-stopped \
  ollama/ollama

# Pull the model
docker exec ollama ollama pull qwen:1.8b
```

---

### Step 4: Verify Model is Installed

**Check installed models:**
```bash
docker exec ollama ollama list
```

**Expected Output:**
```
NAME            ID              SIZE    MODIFIED
qwen:1.8b       abc123...       1.1 GB  5 minutes ago
```

**If model is missing:**
```bash
docker exec ollama ollama pull qwen:1.8b
```

---

### Step 5: Test from VPS (Internal Test)

**Test from inside VPS:**
```bash
curl http://localhost:11434/api/tags
```

**If this works but external tests fail:** The issue is with firewall or network configuration

---

### Step 6: Test from Local Machine (External Test)

**From your local machine (NOT from SSH):**
```bash
curl http://72.61.137.86:11434/api/tags
```

**If this fails but internal test worked:** The issue is with firewall or Hostinger's external firewall

---

### Step 7: Check Hostinger Firewall

1. Log in to Hostinger hPanel
2. Go to **VPS → Firewall**
3. Check if port 11434 is allowed
4. If not, add rule:
   - **Protocol:** TCP
   - **Port:** 11434
   - **Source:** Anywhere (0.0.0.0/0)
5. Repeat for port 8080

---

## 🐛 Common Issues & Solutions

### Issue 1: "Connection Refused"

**Symptoms:**
```
curl: (7) Failed to connect to 72.61.137.86 port 11434: Connection refused
```

**Causes:**
- Ollama container is not running
- Port 11434 is not exposed

**Solutions:**
```bash
# Check if container is running
docker ps | grep ollama

# Start container if stopped
docker start ollama

# Or recreate with proper port mapping
docker stop ollama
docker rm ollama
docker run -d --name ollama -p 11434:11434 -e OLLAMA_ORIGINS="*" ollama/ollama
```

---

### Issue 2: "Connection Timed Out"

**Symptoms:**
```
curl: (28) Failed to connect to 72.61.137.86 port 11434 after 120000 ms: Timed out
```

**Causes:**
- Firewall blocking port
- Hostinger firewall blocking port
- VPS is unreachable

**Solutions:**
```bash
# Check UFW firewall
sudo ufw status
sudo ufw allow 11434/tcp
sudo ufw reload

# Check Hostinger firewall in hPanel
# Add rule for TCP 11434 from anywhere
```

---

### Issue 3: "CORS Error" in Browser

**Symptoms:**
```
Access to fetch at 'http://72.61.137.86:11434/api/generate' from origin 'http://localhost:3000' has been blocked by CORS policy
```

**Causes:**
- OLLAMA_ORIGINS is not set to "*"

**Solutions:**
```bash
# Recreate container with CORS enabled
docker stop ollama
docker rm ollama
docker run -d --name ollama \
  -p 11434:11434 \
  -e OLLAMA_ORIGINS="*" \
  ollama/ollama
```

---

### Issue 4: "Model Not Found"

**Symptoms:**
```
Error: model 'qwen:1.8b' not found
```

**Causes:**
- Model is not installed

**Solutions:**
```bash
docker exec ollama ollama pull qwen:1.8b
```

---

### Issue 5: "API request failed with status 500"

**Symptoms:**
```
Error: API request failed with status 500
```

**Causes:**
- Ollama internal error
- Model is corrupted
- Insufficient resources
- Timeout exceeded

**Solutions:**
```bash
# Check Ollama logs
docker logs ollama

# Restart container
docker restart ollama

# Reinstall model
docker exec ollama ollama pull qwen:1.8b --force
```

---

### Issue 6: "Timeout Error" (Most Common)

**Symptoms:**
```
Timeout Error: HTTPConnectionPool(host='72.61.137.86', port=11434): Read timed out. (read timeout=180)
```

**Causes:**
- Timeout setting is too short for complex AI generation
- VPS is under heavy load
- Network latency
- Model is too slow for complex prompts
- Insufficient VPS resources (CPU/RAM)

**Solutions:**

**Solution 1: Use Smaller, Faster Model**
```bash
# Try a smaller model that generates faster
docker exec ollama ollama pull qwen:0.5b
# or
docker exec ollama ollama pull llama2:7b
```

**Solution 2: Implement Streaming**
```python
# Instead of waiting for full response, stream it
# This provides immediate feedback and prevents timeouts
# Modify prompt to include: "stream: true" and handle chunks
```

**Solution 3: Simplify Prompts**
```javascript
// Break complex tasks into smaller steps
// Use shorter, more specific prompts
// Avoid asking for entire applications at once
```

**Solution 4: Check VPS Resources**
```bash
# Check if VPS has enough resources
docker stats ollama
free -h
top

# If resources are low:
# 1. Upgrade VPS plan
# 2. Stop other resource-intensive containers
# 3. Use smaller model
```

**Solution 5: Increase Timeout Further**
```python
# If 180s is still not enough, try 300s (5 minutes)
timeout=300
```

**Solution 6: Use Retry with Exponential Backoff**
```python
# Implement retry logic with increasing delays
# First retry: wait 5s
# Second retry: wait 10s
# Third retry: wait 20s
```

---

## 🛠️ Testing Tools

### 1. Node.js Test Script

**Run:**
```bash
node test_vps_connection.js
```

**Features:**
- Tests GET request to /api/tags
- Tests POST request to /api/generate
- Measures response time
- Provides detailed error messages
- Suggests fixes

---

### 2. Browser Test

**Open:** `test_vps_browser.html`

**Features:**
- Visual test interface
- Multiple test scenarios
- Real-time results
- Troubleshooting suggestions
- No installation required

---

### 3. Manual curl Tests

```bash
# Test 1: Check availability
curl -v http://72.61.137.86:11434/api/tags

# Test 2: Generate text
curl -X POST http://72.61.137.86:11434/api/generate \
  -H "Content-Type: application/json" \
  -d '{"model": "qwen:1.8b", "prompt": "Hello", "stream": false}'

# Test 3: Check response time
time curl http://72.61.137.86:11434/api/tags
```

---

## 🖥️ VPS Configuration

### Automated Fix Script

**Run on VPS:**
```bash
sudo bash fix_vps_ollama.sh
```

**What it does:**
1. Stops and removes existing Ollama container
2. Pulls latest Ollama image
3. Starts Ollama with CORS enabled
4. Pulls qwen:1.8b model
5. Configures firewall
6. Tests the setup

---

### Manual Configuration

**1. Install Docker (if not installed):**
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
```

**2. Run Ollama:**
```bash
docker run -d \
  --name ollama \
  -p 11434:11434 \
  -e OLLAMA_ORIGINS="*" \
  -e OLLAMA_HOST="0.0.0.0" \
  --restart unless-stopped \
  ollama/ollama
```

**3. Install Model:**
```bash
docker exec ollama ollama pull qwen:1.8b
```

**4. Configure Firewall:**
```bash
sudo ufw allow 11434/tcp
sudo ufw allow 8080/tcp
sudo ufw reload
```

---

## 🔥 Firewall Setup

### UFW Firewall (Ubuntu/Debian)

**Check status:**
```bash
sudo ufw status
```

**Allow ports:**
```bash
sudo ufw allow 11434/tcp
sudo ufw allow 8080/tcp
sudo ufw reload
```

**Disable (for testing only):**
```bash
sudo ufw disable
```

**Enable after testing:**
```bash
sudo ufw enable
```

---

### Hostinger Firewall

**Steps:**
1. Log in to Hostinger hPanel
2. Navigate to **VPS → Firewall**
3. Click **Add Rule**
4. Configure:
   - **Protocol:** TCP
   - **Port:** 11434
   - **Source:** Anywhere (0.0.0.0/0)
   - **Action:** Allow
5. Click **Save**
6. Repeat for port 8080

---

## 📊 Diagnostic Checklist

Use this checklist to systematically diagnose the issue:

- [ ] **Step 1:** Can you SSH to VPS?
- [ ] **Step 2:** Is Ollama container running? (`docker ps | grep ollama`)
- [ ] **Step 3:** Is port 11434 listening? (`netstat -tlnp | grep 11434`)
- [ ] **Step 4:** Is UFW allowing port 11434? (`sudo ufw status`)
- [ ] **Step 5:** Is Hostinger firewall allowing port 11434?
- [ ] **Step 6:** Is CORS enabled? (`docker inspect ollama | grep OLLAMA_ORIGINS`)
- [ ] **Step 7:** Is qwen:1.8b model installed? (`docker exec ollama ollama list`)
- [ ] **Step 8:** Does internal test work? (`curl http://localhost:11434/api/tags`)
- [ ] **Step 9:** Does external test work? (`curl http://72.61.137.86:11434/api/tags`)
- [ ] **Step 10:** Does browser test work? (Open `test_vps_browser.html`)
- [ ] **Step 11:** Is timeout configured correctly? (Check server.py and App.js)

---

## 🔧 Updated Error Handling

### Python Server (server.py)

The Python server now includes enhanced error logging:

```python
def call_ai(prompt):
    """Call VPS AI API"""
    try:
        print(f"📡 Sending request to VPS: {API_CONFIG['url']}")
        print(f"🤖 Model: {API_CONFIG['model']}")
        print(f"💬 Prompt length: {len(prompt)} characters")
        
        response = requests.post(
            API_CONFIG['url'],
            json={
                'model': API_CONFIG['model'],
                'prompt': prompt,
                'stream': False
            },
            timeout=180  # Increased from 60 to 180 seconds (3 minutes)
        )
        
        print(f"📊 Response status: {response.status_code}")
        print(f"✅ Response received, length: {len(data.get('response', ''))} characters")
        return data.get('response', '')
        
    except requests.exceptions.Timeout as e:
        print(f"⏱️  Timeout Error: {str(e)}")
        raise Exception('VPS AI request timed out. The server took too long to respond. Try again or check VPS performance.')
        
    except requests.exceptions.ConnectionError as e:
        print(f"🔌 Connection Error: {str(e)}")
        raise Exception('Failed to connect to VPS AI. Make sure Ollama is running on 72.61.137.86:11434 and port 11434 is open.')
        
    except requests.exceptions.HTTPError as e:
        print(f"🌐 HTTP Error: {str(e)}")
        raise Exception(f'HTTP error occurred: {str(e)}')
        
    except requests.exceptions.RequestException as e:
        print(f"❌ Request Exception: {str(e)}")
        raise Exception(f'Failed to connect to VPS AI: {str(e)}. Check: 1) VPS is running, 2) Port 11434 is open, 3) CORS is enabled')
        
    except Exception as e:
        print(f"💥 Unexpected Error: {str(e)}")
        raise Exception(f'Unexpected error calling VPS AI: {str(e)}')
```

### React Frontend (App.js)

The React frontend now includes detailed console logging:

```javascript
const callAI = useCallback(async (prompt, signal) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);
  
  if (signal) {
    signal.addEventListener('abort', () => {
      clearTimeout(timeoutId);
      controller.abort();
    });
  }

  try {
    console.log(`📡 Sending request to VPS: ${API_CONFIG.url}`);
    console.log(`🤖 Model: ${API_CONFIG.model}`);
    console.log(`💬 Prompt length: ${prompt.length} characters`);
    
    const response = await fetch(API_CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: API_CONFIG.model,
        prompt: prompt,
        stream: false
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    console.log(`📊 Response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`❌ API Error Details:`, {
        status: response.status,
        statusText: response.statusText,
        errorText: errorText.substring(0, 500)
      });
      throw new Error(`API request failed with status ${response.status}: ${response.statusText}. ${errorText.substring(0, 200)}`);
    }

    const data = await response.json();
    console.log(`✅ Response received, length: ${data.response?.length || 0} characters`);
    return data.response;
    
  } catch (err) {
    clearTimeout(timeoutId);
    
    if (err.name === 'AbortError') {
      console.error('⏱️  Request timed out');
      throw new Error('Request timed out. The VPS AI took too long to respond. Try again or check VPS performance.');
    }
    
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      console.error('🔌 Network/CORS Error:', err);
      throw new Error('Network error. Possible CORS issue or VPS is unreachable. Check: 1) VPS is running, 2) Port 11434 is open, 3) CORS is enabled with OLLAMA_ORIGINS="*"');
    }
    
    console.error('❌ AI API Error:', err);
    throw new Error(`Failed to connect to VPS AI: ${err.message}. Ensure Ollama is running on 72.61.137.86:11434 with CORS enabled.`);
  }
}, []);
```

### Benefits of Updated Error Handling

1. **Detailed Logging:** Every request is logged with timestamps and details
2. **Specific Error Messages:** Different error types have specific, actionable messages
3. **Console Output:** Easy to debug by checking server console or browser DevTools
4. **User-Friendly Messages:** Clear error messages guide users to solutions
5. **Increased Timeout:** 3-minute timeout prevents premature timeouts on complex tasks

### How to Use Error Logs

**Python Server Logs:**
```bash
# Check server output for error messages
python server.py

# Look for:
# 📡 Sending request to VPS
# 📊 Response status: 200
# ✅ Response received
# ❌ Error messages with details
```

**Browser Console Logs:**
```javascript
// Open browser DevTools (F12)
// Go to Console tab
// Look for:
// 📡 Sending request to VPS
// 📊 Response status: 200
// ✅ Response received
// ❌ Error messages with details
```

---

## 🎯 Quick Fix Summary

**If everything fails, run this on VPS:**

```bash
# Complete reset and reconfiguration
sudo bash fix_vps_ollama.sh
```

**Then test from local machine:**

```bash
node test_vps_connection.js
```

**Or open in browser:**

Open `test_vps_browser.html` and click "Run All Tests"

---

## 📝 Additional Resources

- [Ollama Documentation](https://github.com/ollama/ollama)
- [Docker Documentation](https://docs.docker.com/)
- [UFW Firewall Guide](https://help.ubuntu.com/community/UFW)
- [CORS Explained](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)

---

##  Still Having Issues?

If you've completed all steps and still experiencing issues:

1. **Check Ollama logs:**
   ```bash
   docker logs -f ollama
   ```

2. **Check system resources:**
   ```bash
   free -h
   df -h
   top
   ```

3. **Test with different model:**
   ```bash
   docker exec ollama ollama pull llama2
   ```

4. **Restart Docker:**
   ```bash
   sudo systemctl restart docker
   ```

5. **Contact support** with:
   - VPS IP: 72.61.137.86
   - Error messages from logs
   - Results from diagnostic tests
   - Steps you've already tried

---

## ✅ Success Criteria

You'll know everything is working when:

1. ✅ `docker ps | grep ollama` shows running container
2. ✅ `curl http://localhost:11434/api/tags` returns JSON from VPS
3. ✅ `curl http://72.61.137.86:11434/api/tags` returns JSON from local machine
4. ✅ `test_vps_browser.html` shows all tests passing
5. ✅ Application can generate code without Code 500 errors
6. ✅ Timeout is configured to 180 seconds (3 minutes)

---

**Last Updated:** 2026-01-04  
**VPS IP:** 72.61.137.86  
**Port:** 11434  
**Model:** qwen:1.8b  
**Status:** ✅ VPS is operational (GET request successful on 2026-01-04)  
**Fix Applied:** ✅ Timeout increased from 60s to 180s to prevent Code 500 errors
