# 🚀 Quick Start Guide - Fix Code 500 Error

## ⚡ 3-Minute Fix

### Option 1: Automated Fix (Recommended)

**On your VPS:**
```bash
# SSH to VPS
ssh root@72.61.137.86

# Run fix script
sudo bash fix_vps_ollama.sh
```

**On your local machine:**
```bash
# Test connection
node test_vps_connection.js
```

---

### Option 2: Manual Fix

**Step 1: SSH to VPS**
```bash
ssh root@72.61.137.86
```

**Step 2: Stop and remove old Ollama**
```bash
docker stop ollama
docker rm ollama
```

**Step 3: Run Ollama with CORS enabled**
```bash
docker run -d \
  --name ollama \
  -p 11434:11434 \
  -e OLLAMA_ORIGINS="*" \
  -e OLLAMA_HOST="0.0.0.0" \
  --restart unless-stopped \
  ollama/ollama
```

**Step 4: Install model**
```bash
docker exec ollama ollama pull qwen:1.8b
```

**Step 5: Configure firewall**
```bash
sudo ufw allow 11434/tcp
sudo ufw allow 8080/tcp
sudo ufw reload
```

**Step 6: Test from local machine**
```bash
curl http://72.61.137.86:11434/api/tags
```

---

## ✅ Current Status

**VPS Connection Test Results (2026-01-04):**
- ✅ GET request to `/api/tags` - **SUCCESS** (200 OK)
- ✅ Model `qwen:1.8b` is installed and available
- ✅ Port 11434 is accessible from external network
- ✅ CORS appears to be configured correctly

**Conclusion:** The VPS is working correctly! However, AI generation requests may timeout if the prompt is complex or VPS is under heavy load.

**Recent Fix Applied (2026-01-04):**
- ✅ Increased Python server timeout from 60s to 180s
- ✅ Increased React frontend timeout from 120s to 180s
- ✅ Enhanced error logging for better debugging

If you're still experiencing Code 500 errors, check the application logs for timeout or network issues.

---

## 🧪 Test Your Setup

### Test 1: Command Line
```bash
node test_vps_connection.js
```

### Test 2: Browser
1. Open `test_vps_browser.html` in your browser
2. Click "Run All Tests"
3. All tests should pass ✅

### Test 3: Manual curl (PowerShell)
```powershell
# Test GET request
curl http://72.61.137.86:11434/api/tags

# Test POST request
$body = @{model="qwen:1.8b"; prompt="Say Hello"; stream=$false} | ConvertTo-Json
Invoke-WebRequest -Uri "http://72.61.137.86:11434/api/generate" -Method POST -ContentType "application/json" -Body $body
```

---

## 🔍 If Tests Fail

### Check 1: Is Ollama running?
```bash
docker ps | grep ollama
```

### Check 2: Is port open?
```bash
sudo ufw status
```

### Check 3: Check logs
```bash
docker logs ollama
```

### Check 4: Check application logs
```bash
# Python server
python server.py

# Check for:
# 📡 Sending request to VPS
# 📊 Response status: 200
# ✅ Response received
# ❌ Error messages with details
```

---

## 📚 Full Documentation

For detailed troubleshooting, see [`TROUBLESHOOTING_CODE_500.md`](TROUBLESHOOTING_CODE_500.md)

---

## ✅ Success Checklist

- [ ] Ollama container is running
- [ ] Port 11434 is open in firewall
- [ ] CORS is enabled (`OLLAMA_ORIGINS=*`)
- [ ] qwen:1.8b model is installed
- [ ] `curl http://72.61.137.86:11434/api/tags` works
- [ ] `node test_vps_connection.js` passes all tests
- [ ] Application generates code without errors
- [ ] Server logs show successful API calls

---

## 🆘 Quick Commands

```bash
# Start Ollama
docker start ollama

# Stop Ollama
docker stop ollama

# Restart Ollama
docker restart ollama

# View logs
docker logs -f ollama

# Check models
docker exec ollama ollama list

# Pull model
docker exec ollama ollama pull qwen:1.8b

# Check firewall
sudo ufw status

# Allow port
sudo ufw allow 11434/tcp
```

---

## 📊 Error Handling Features

The application now includes enhanced error logging:

### Python Server (server.py)
- Detailed request logging with timestamps
- Specific error messages for different failure types
- Timeout, connection, and HTTP error handling
- Console output for easy debugging

### React Frontend (App.js)
- Console logging for all API requests
- Specific error messages for timeouts and CORS issues
- User-friendly error messages
- Browser DevTools integration

### How to Debug

**Server Logs:**
```bash
# Run server and watch logs
python server.py

# Look for emoji indicators:
# 📡 Sending request
# 📊 Response status
# ✅ Success
# ❌ Error with details
```

**Browser Console:**
```javascript
// Open DevTools (F12)
// Go to Console tab
// Look for:
// 📡 Sending request to VPS
// 📊 Response status: 200
// ✅ Response received
// ❌ Error messages
```

---

**VPS IP:** 72.61.137.86  
**Port:** 11434  
**Model:** qwen:1.8b  
**Status:** ✅ VPS is operational (GET request successful on 2026-01-04)
