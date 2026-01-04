# 🤖 AI Meta-Application Builder (Python Version)

A comprehensive web application that allows users to automatically create other applications using AI. This version uses Python and Flask, making it easy to run without Node.js.

## 🌟 Features

- **Modern Interface**: Clean, responsive UI with gradient design
- **Multi-Platform Support**: Generate applications for React, Android, JavaScript, Python, and Node.js
- **AI-Powered**: Uses VPS AI (qwen:1.8b model) to generate building plans and code
- **Real-Time Results**: Display generated code with syntax highlighting
- **Download Ready**: Automatically creates ZIP files containing all generated files
- **Security**: Input validation and dangerous command filtering
- **Error Handling**: Comprehensive error messages and loading states

## 📋 Prerequisites

- Python 3.7 or higher
- pip (Python package manager)
- Access to VPS AI at `http://72.61.137.86:11434/api/generate`

## 🚀 Quick Start

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

Or install manually:

```bash
pip install Flask flask-cors requests
```

### 2. Run the Server

```bash
python server.py
```

The server will start on `http://localhost:3000`

### 3. Open Your Browser

Navigate to `http://localhost:3000` to start using the application!

## 📖 Usage

### Step 1: Enter Your Request
Type what you want to build in the input field. For example:
- "I want to build a task tracking app using React"
- "Create a simple calculator in Python"
- "Build a weather application using Node.js"

### Step 2: Select Application Type
Choose the technology stack from the dropdown:
- React
- Android
- JavaScript
- Python
- Node.js

### Step 3: Start Building
Click the "🚀 Start Building" button and wait for the AI to:
1. Generate a detailed building plan
2. Create code for each file
3. Package everything into a downloadable ZIP file

### Step 4: Download
Once complete, click "📥 Download Application (ZIP)" to get your generated application.

## 📁 Project Structure

```
AI_coder_tester/
├── server.py              # Flask backend server
├── requirements.txt       # Python dependencies
├── templates/
│   └── index.html         # Frontend HTML with embedded CSS and JavaScript
├── README_PYTHON.md       # This file
└── README.md              # General documentation
```

## 🔧 How It Works

### Backend (Flask)

1. **`server.py`**: Main Flask application with the following endpoints:
   - `/`: Serves the main HTML page
   - `/health`: Health check endpoint
   - `/api/build`: Main building endpoint that:
     - Validates user input
     - Calls VPS AI to generate a plan
     - Parses the plan to extract files, commands, and dependencies
     - Calls VPS AI again to generate code
     - Parses code from the response
     - Returns results to the frontend
   - `/api/download`: Creates and serves a ZIP file with all generated files

### Frontend (HTML/CSS/JavaScript)

1. **`templates/index.html`**: Single-page application with:
   - Modern gradient UI design
   - Input field for user requests
   - Dropdown for application type selection
   - Real-time character counter
   - Loading spinner and status messages
   - Error display with helpful hints
   - Results display with:
     - Generated plan (files, commands, dependencies)
     - Code blocks with syntax highlighting
     - Expandable/collapsible code sections
   - Download button for ZIP file

### Security Features

- **Input Validation**: Maximum 1000 characters
- **Dangerous Command Filtering**: Blocks harmful commands like `rm -rf`, `mkfs`, etc.
- **CORS**: Configured for local connections only
- **Sanitization**: Removes dangerous patterns from user input

## 🔒 Security Features

### Dangerous Commands Blocked

The system automatically blocks the following dangerous commands:
- `rm -rf`, `rm -r`
- `mkfs`, `format`
- `del /f`, `rmdir /s`
- `dd if=`
- `:(){:|:&};:` (fork bomb)
- `sudo rm`
- `chmod 777 /`
- `chown -R`
- `wget`, `curl`
- `eval()`, `exec()`, `system()`
- `passthru()`, `shell_exec()`, `popen()`, `proc_open()`

### Input Validation

- Maximum 1000 characters
- Empty input detection
- Dangerous command detection
- Case-insensitive matching

## 🧪 Testing the VPS AI Connection

### Direct Test via SSH:
```bash
docker exec ollama ollama run qwen:1.8b "You are a React developer. Write code for a simple component"
```

### API Test:
```bash
curl http://72.61.137.86:11434/api/generate -d '{
  "model": "qwen:1.8b",
  "prompt": "You are a React developer. Write code for a simple component",
  "stream": false
}'
```

### Python Test:
```python
import requests

response = requests.post(
    'http://72.61.137.86:11434/api/generate',
    json={
        'model': 'qwen:1.8b',
        'prompt': 'You are a React developer. Write code for a simple component',
        'stream': False
    }
)
result = response.json()
print(result['response'])
```

## 🐛 Troubleshooting

### "Failed to connect to VPS AI"
- Ensure the VPS is running at `http://72.61.137.86:11434`
- Check network connectivity
- Verify the API endpoint is accessible
- Test the connection using the API test above

### "Input exceeds 1000 character limit"
- Shorten your request description
- Focus on core functionality

### "Dangerous command detected"
- Remove any harmful commands from your input
- The system blocks commands like `rm -rf`, `mkfs`, etc.

### Module Import Errors
```bash
# Reinstall dependencies
pip install -r requirements.txt --force-reinstall
```

### Port Already in Use
```bash
# Change the port in server.py or use a different port:
python server.py
# Then modify the port in the code:
# app.run(host='0.0.0.0', port=3001, debug=True)
```

## 📝 Example Workflow

1. User enters: "I want a task tracking app using React"
2. AI generates plan with files: App.js, TaskList.js, package.json
3. AI generates complete code for each file
4. System creates ZIP file with proper folder structure
5. User downloads and extracts the ZIP file
6. User runs `npm install` and `npm start` to use the app

## 🎨 UI Features

- **Gradient Design**: Modern purple gradient background
- **Responsive Layout**: Works on desktop and mobile
- **Loading Spinner**: Visual feedback during AI processing
- **Code Blocks**: Syntax-highlighted code display
- **Expandable Sections**: Toggle code blocks for better readability
- **Character Counter**: Real-time input length tracking
- **Error Messages**: Clear, helpful error messages with hints

## 📦 Dependencies

### Python Dependencies
- `Flask==3.0.0`: Web framework
- `flask-cors==4.0.0`: CORS support
- `requests==2.31.0`: HTTP library for API calls

### Frontend Dependencies (CDN)
- `jszip@3.10.1`: ZIP file creation (loaded from CDN)

## 🔧 Configuration

### API Configuration

Edit the `API_CONFIG` dictionary in [`server.py`](server.py:12) to change the VPS AI endpoint:

```python
API_CONFIG = {
    'url': 'http://72.61.137.86:11434/api/generate',
    'model': 'qwen:1.8b'
}
```

### Server Configuration

Edit the port in [`server.py`](server.py:165):

```python
if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))  # Change default port here
    app.run(host='0.0.0.0', port=port, debug=True)
```

## 🚀 Deployment

### Local Development

```bash
# Install dependencies
pip install -r requirements.txt

# Run the server
python server.py
```

### Production Deployment

For production deployment, consider using a WSGI server like Gunicorn:

```bash
# Install Gunicorn
pip install gunicorn

# Run with Gunicorn
gunicorn -w 4 -b 0.0.0.0:3000 server:app
```

### Docker Deployment

Create a `Dockerfile`:

```dockerfile
FROM python:3.9-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 3000

CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:3000", "server:app"]
```

Build and run:

```bash
docker build -t ai-meta-builder .
docker run -p 3000:3000 ai-meta-builder
```

## 📄 License

MIT License - Feel free to use and modify as needed.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## 📞 Support

If you encounter any issues:
1. Check the troubleshooting section
2. Verify VPS AI is running
3. Ensure all dependencies are installed
4. Check browser console for errors
5. Review server logs for error messages

## 🎯 Next Steps

- Add more application types (Flutter, Swift, etc.)
- Implement user authentication
- Add project history/save feature
- Support for multiple AI models
- Real-time code preview
- Integration with version control systems

---

**Built with ❤️ using Python, Flask, and AI**
