# 🤖 AI Meta-Application Builder

An intelligent application builder that uses AI to automatically generate complete applications based on user descriptions.

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ installed
- Python 3.8+ installed
- VPS with Ollama AI running on `72.61.137.86:11434`

### Installation

```bash
# Install dependencies
npm install

# Install Python dependencies
pip install -r requirements.txt
```

### Running the Application

**Option 1: Python Server (Recommended)**
```bash
python server.py
```

**Option 2: Node.js Server**
```bash
npm start
```

The application will be available at `http://localhost:3000`

---

## 📁 Project Structure

```
AI_coder_tester/
├── server.py                 # Python Flask server with AI integration
├── server.js                 # Node.js Express server
├── App.js                   # React frontend application
├── src/main.jsx              # React entry point
├── public/index.html          # Frontend HTML template
├── test_vps_connection.js     # VPS connectivity test script
├── test_vps_browser.html      # Browser-based VPS test
├── fix_vps_ollama.sh       # VPS Ollama configuration script
├── QUICK_START.md            # Quick troubleshooting guide
└── TROUBLESHOOTING_CODE_500.md  # Detailed troubleshooting guide
```

---

## 🎯 Features

- **AI-Powered Code Generation**: Uses Ollama AI to generate complete applications
- **Multiple App Types**: Support for React, Python, Node.js, Android, JavaScript
- **Real-time Progress**: Visual progress indicators during code generation
- **Code Editing**: Edit generated code directly in the browser
- **File Download**: Download complete applications as ZIP files
- **Build History**: Track and reload previous builds
- **Template Presets**: Quick-start templates for common applications
- **Dark/Light Mode**: Toggle between themes
- **Enhanced Error Handling**: Detailed logging and user-friendly error messages

---

## 🔧 Configuration

### VPS AI Configuration

The application connects to Ollama AI running on:
- **IP**: `72.61.137.86`
- **Port**: `11434`
- **Model**: `qwen:1.8b`

### API Configuration (server.py)
```python
API_CONFIG = {
    'url': 'http://72.61.137.86:11434/api/generate',
    'model': 'qwen:1.8b'
}

# Timeout increased from 60s to 180s (3 minutes) to prevent Code 500 errors
```

### API Configuration (App.js)
```javascript
const API_CONFIG = {
  url: 'http://72.61.137.86:11434/api/generate',
  model: 'qwen:1.8b',
  timeout: 180000, // 3 minutes (increased from 120s to prevent timeouts)
  maxRetries: 3,
  retryDelay: 2000
};
```

---

## 🧪 Testing VPS Connection

### Option 1: Node.js Test
```bash
node test_vps_connection.js
```

### Option 2: Browser Test
1. Open `test_vps_browser.html` in your browser
2. Click "Run All Tests"
3. Review results

### Option 3: Manual curl Test
```bash
curl http://72.61.137.86:11434/api/tags
```

---

## 🐛 Troubleshooting

If you encounter Code 500 errors or connection issues:

1. **Quick Fix**: See [`QUICK_START.md`](QUICK_START.md) for 3-minute fix
2. **Detailed Guide**: See [`TROUBLESHOOTING_CODE_500.md`](TROUBLESHOOTING_CODE_500.md) for comprehensive troubleshooting
3. **VPS Configuration**: Run `fix_vps_ollama.sh` on your VPS

### Common Issues

**Issue: "Failed to connect to VPS AI"**
- Check if Ollama is running: `docker ps | grep ollama`
- Check if port 11434 is open: `sudo ufw status`
- Test connection: `curl http://72.61.137.86:11434/api/tags`

**Issue: "Request timed out" (Persistent)**
- ✅ **FIXED**: Timeout increased from 60s to 180s (3 minutes)
- Check VPS performance: `docker stats ollama`
- Try smaller, simpler prompts
- Monitor server logs for timeout indicators (⏱️)
- Consider using smaller/faster model (qwen:0.5b or llama2:7b)
- Check VPS resources: `free -h` and `docker stats`
- Implement streaming for real-time feedback
- Break complex tasks into smaller steps

**Issue: "CORS error" in browser**
- Ensure OLLAMA_ORIGINS="*" is set
- Recreate Ollama container with CORS enabled

---

## 📊 Error Logging

The application now includes enhanced error logging:

### Python Server Logs
```bash
python server.py

# Look for:
# 📡 Sending request to VPS
# 📊 Response status: 200
# ✅ Response received
# ❌ Error messages with details
```

### Browser Console Logs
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

## 🔒 Security

The application includes several security features:

- **Input Validation**: Maximum 1000 characters, dangerous command detection
- **File Size Limits**: Maximum 500KB per generated file
- **CORS Protection**: Configured for secure cross-origin requests
- **Rate Limiting**: 100 requests per 15 minutes (Node.js server)
- **Security Headers**: X-Content-Type-Options, X-Frame-Options, etc.

---

## 📝 Usage

1. **Enter Description**: Type what you want to build in the text area
2. **Select App Type**: Choose React, Python, Node.js, Android, or JavaScript
3. **Start Building**: Click the "Start Building" button
4. **Review Plan**: See the generated building plan with files and dependencies
5. **View Code**: Review and edit the generated code
6. **Download**: Download the complete application as a ZIP file

---

## 🎨 Templates

Quick-start templates are available for:

**React**: Todo App, Weather App, Calculator, Login Form, Dashboard
**Python**: Web Scraper, Data Analysis, API Server, Automation Script, Machine Learning
**Node.js**: REST API, WebSocket Server, CLI Tool, File Server, Microservice
**Android**: Calculator App, Notes App, Weather App, Login Screen, List View
**JavaScript**: Interactive Form, Game, Chart, Animation, Utility Library

---

## 🚀 Deployment

### Production Deployment

1. **Environment Variables**:
   ```bash
   export NODE_ENV=production
   export PORT=3000
   ```

2. **Build React App** (if using separate build):
   ```bash
   npm run build
   ```

3. **Run Server**:
   ```bash
   python server.py
   # or
   npm start
   ```

4. **Configure Reverse Proxy** (nginx example):
   ```nginx
   location / {
       proxy_pass http://localhost:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
   }
   ```

---

## 📚 Documentation

- [`QUICK_START.md`](QUICK_START.md) - Quick fix guide for Code 500 errors
- [`TROUBLESHOOTING_CODE_500.md`](TROUBLESHOOTING_CODE_500.md) - Comprehensive troubleshooting guide
- [`README_PYTHON.md`](README_PYTHON.md) - Python server documentation
- [`README.md`](README.md) - This file

---

## 🆘 Support

If you encounter issues:

1. Check the error logs (server console or browser DevTools)
2. Run the VPS connection test: `node test_vps_connection.js`
3. Review the troubleshooting guides
4. Check Ollama logs: `docker logs ollama`

---

## 📄 License

This project is provided as-is for educational and development purposes.

---

**Version**: 2.0
**Last Updated**: 2026-01-04
**VPS Status**: ✅ Operational (GET request successful)
**Recent Fix**: ✅ Timeout increased from 60s to 180s to prevent Code 500 errors
