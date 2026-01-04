from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
import requests
import zipfile
import io
import os

app = Flask(__name__)
CORS(app)

# API configuration
API_CONFIG = {
    'url': 'http://72.61.137.86:11434/api/generate',
    'model': 'qwen:1.8b'
}

# Security: List of dangerous commands to block
DANGEROUS_COMMANDS = [
    'rm -rf', 'rm -r', 'mkfs', 'format', 'del /f', 'rmdir /s',
    'dd if=', ':(){:|:&};:', 'sudo rm', 'chmod 777 /',
    'chown -R', 'wget', 'curl', 'eval(', 'exec(',
    'system(', 'passthru(', 'shell_exec(', 'popen(', 'proc_open('
]

def validate_input(input_text):
    """Validate user input for security"""
    if not input_text or input_text.strip() == '':
        return {'valid': False, 'error': 'Input cannot be empty'}
    
    if len(input_text) > 1000:
        return {'valid': False, 'error': 'Input exceeds 1000 character limit'}
    
    # Check for dangerous commands
    lower_input = input_text.lower()
    for cmd in DANGEROUS_COMMANDS:
        if cmd.lower() in lower_input:
            return {'valid': False, 'error': f'Dangerous command detected: {cmd}'}
    
    return {'valid': True, 'error': None}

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
        
        if response.status_code != 200:
            error_details = {
                'status': response.status_code,
                'reason': response.reason,
                'text': response.text[:500] if response.text else 'No response text'
            }
            print(f"❌ API Error Details: {error_details}")
            raise Exception(f'API request failed with status {response.status_code}: {response.reason}. Details: {response.text[:200]}')
        
        data = response.json()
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

def parse_plan(plan):
    """Parse AI response to extract files, commands, and dependencies"""
    import re
    
    files = []
    commands = []
    dependencies = []
    
    # Extract file mentions
    file_pattern = r'(?:create|file|path|filename)[:\s]+([^\s\n]+\.(js|jsx|ts|tsx|py|java|kt|xml|json|html|css|md|txt))'
    files.extend([m[0] for m in re.findall(file_pattern, plan, re.IGNORECASE)])
    
    # Extract code block file references
    code_block_pattern = r'```(?:javascript|js|jsx|typescript|ts|tsx|python|py|java|kotlin|xml|json|html|css|markdown|md|text|bash|sh)?\s*(?:\/\/\s*File:\s*([^\n]+)|#\s*File:\s*([^\n]+)|\/\*\s*File:\s*([^\n]+)\*\/)'
    matches = re.findall(code_block_pattern, plan, re.IGNORECASE)
    for match in matches:
        file_name = match[0] or match[1] or match[2]
        if file_name and file_name not in files:
            files.append(file_name)
    
    # Extract commands
    command_pattern = r'(?:run|execute|command|install|build)[:\s]+(?:`|")?([^\n`"]+)(?:`|")?'
    commands.extend([m for m in re.findall(command_pattern, plan, re.IGNORECASE)])
    
    # Extract dependencies
    dep_pattern = r'(?:npm install|pip install|yarn add|pip3 install|require|import)\s+([^\s\n]+)'
    matches = re.findall(dep_pattern, plan, re.IGNORECASE)
    for match in matches:
        dep = match.replace("'", "").replace('"', '')
        if dep and dep not in dependencies:
            dependencies.append(dep)
    
    return {
        'files': files,
        'commands': commands,
        'dependencies': dependencies,
        'rawPlan': plan
    }

def parse_code_files(code_response, app_type):
    """Parse code from AI response"""
    import re
    
    files = {}
    code_block_pattern = r'```(?:javascript|js|jsx|typescript|ts|tsx|python|py|java|kotlin|xml|json|html|css|markdown|md|text|bash|sh)?\s*(?:\/\/\s*File:\s*([^\n]+)|#\s*File:\s*([^\n]+)|\/\*\s*File:\s*([^\n]+)\*\/)?\s*([\s\S]*?)```'
    
    matches = re.findall(code_block_pattern, code_response)
    file_counter = 0
    
    for match in matches:
        file_name = match[0] or match[1] or match[2]
        code = match[3].strip()
        
        if code:
            if file_name:
                files[file_name] = code
            else:
                # Generate default filename
                ext = 'py' if app_type == 'Python' else 'js'
                files[f'file_{file_counter}.{ext}']
                file_counter += 1
    
    # If no code blocks found, use entire response
    if not files:
        ext = 'py' if app_type == 'Python' else 'js'
        files[f'main.{ext}'] = code_response.strip()
    
    return files

def create_zip(files):
    """Create ZIP file from parsed files"""
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for file_name, content in files.items():
            zipf.writestr(file_name, content)
    zip_buffer.seek(0)
    return zip_buffer

@app.route('/')
def index():
    """Serve the main page"""
    return render_template('index.html')

@app.route('/health')
def health():
    """Health check endpoint"""
    return jsonify({'status': 'ok', 'message': 'AI Meta Builder is running'})

@app.route('/api/chat', methods=['POST'])
def chat():
    """Chat endpoint for AI conversation"""
    try:
        data = request.json
        user_message = data.get('message', '').strip()
        
        # Validate input
        validation = validate_input(user_message)
        if not validation['valid']:
            return jsonify({'error': validation['error']}), 400
        
        # Call AI with chat prompt
        chat_prompt = f"You are a helpful AI assistant. Answer the following question or help with the following request: {user_message}. Provide clear, concise, and accurate responses."
        
        ai_response = call_ai(chat_prompt)
        
        return jsonify({
            'success': True,
            'response': ai_response
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/build', methods=['POST'])
def build():
    """Main building endpoint"""
    try:
        data = request.json
        user_input = data.get('userInput', '')
        app_type = data.get('appType', 'React')
        
        # Validate input
        validation = validate_input(user_input)
        if not validation['valid']:
            return jsonify({'error': validation['error']}), 400
        
        # Step 1: Generate plan
        plan_prompt = f"You are a software engineer. Write a detailed step-by-step plan to build: {user_input} using {app_type}. Include a list of required files with their paths. Format the response clearly with steps, files, commands, and dependencies."
        plan = call_ai(plan_prompt)
        
        # Parse the plan
        parsed_plan = parse_plan(plan)
        
        # Step 2: Generate code
        code_prompt = f"Based on this plan: {plan}, write the complete code for each file. Include file names at the top of each code block using comments like // File: filename.js or # File: filename.py. Don't write explanations, just code. Make sure all code is complete and runnable."
        code_response = call_ai(code_prompt)
        
        # Parse code files
        code_files = parse_code_files(code_response, app_type)
        
        # Step 3: Create ZIP file
        zip_buffer = create_zip(code_files)
        
        # Return results
        return jsonify({
            'success': True,
            'plan': parsed_plan,
            'files': list(code_files.keys()),
            'codeResponse': code_response,
            'zipSize': len(zip_buffer.getvalue())
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/download', methods=['POST'])
def download():
    """Download the generated application as ZIP"""
    try:
        data = request.json
        code_response = data.get('codeResponse', '')
        app_type = data.get('appType', 'React')
        
        # Parse code files
        code_files = parse_code_files(code_response, app_type)
        
        # Create ZIP file
        zip_buffer = create_zip(code_files)
        
        # Send file
        return app.response_class(
            zip_buffer.getvalue(),
            mimetype='application/zip',
            headers={'Content-Disposition': f'attachment; filename=generated_{app_type.lower()}_app.zip'}
        )
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3000))
    print(f'🚀 AI Meta Builder server is running on http://localhost:{port}')
    app.run(host='0.0.0.0', port=port, debug=True)
