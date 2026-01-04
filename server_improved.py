from flask import Flask, render_template, jsonify, request, session
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from functools import lru_cache
import requests
import zipfile
import io
import os
import re
import json
import uuid
import logging
from datetime import datetime

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'your-super-secret-key-change-this-in-production')
CORS(app)

# Configuration
VPS_IP = os.getenv('VPS_IP', '72.61.137.86')
API_CONFIG = {
    'url': os.getenv('OLLAMA_URL', f'http://{VPS_IP}:11434/api/generate'),
    'model': os.getenv('MODEL', 'qwen:1.8b')
}
SEARXNG_URL = os.getenv('SEARXNG_URL', f'http://{VPS_IP}:8080/search')

# Rate limiting
limiter = Limiter(
    app,
    key_func=get_remote_address,
    default_limits=["10 per minute"]
)

# Logging configuration
logging.basicConfig(
    filename='ai_app.log',
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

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

@lru_cache(maxsize=100)
def cached_ai_call(prompt, model=None):
    """Cached AI call to reduce API load"""
    if model is None:
        model = API_CONFIG['model']
    
    try:
        logger.info(f"AI call: prompt length={len(prompt)}, model={model}")
        response = requests.post(
            API_CONFIG['url'],
            json={
                'model': model,
                'prompt': prompt,
                'stream': False
            },
            timeout=180
        )
        
        if response.status_code != 200:
            logger.error(f"API error: status={response.status_code}, reason={response.reason}")
            raise Exception(f'API request failed with status {response.status_code}')
        
        data = response.json()
        result = data.get('response', '')
        logger.info(f"AI response received: length={len(result)}")
        return result
        
    except requests.exceptions.Timeout as e:
        logger.error(f"Timeout error: {str(e)}")
        raise Exception('VPS AI request timed out')
        
    except requests.exceptions.ConnectionError as e:
        logger.error(f"Connection error: {str(e)}")
        raise Exception('Failed to connect to VPS AI')
        
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}")
        raise Exception(f'Unexpected error calling VPS AI: {str(e)}')

def search_web(query):
    """Search using SearXNG with limit"""
    try:
        from urllib.parse import quote
        url = f"{SEARXNG_URL}?q={quote(query)}&format=json&pageno=1"
        logger.info(f"Web search: query={query}")
        
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        results = data.get('results', [])[:3]
        search_results = "\n".join([r.get('content', '') for r in results])
        logger.info(f"Search results: count={len(results)}")
        
        return search_results
        
    except Exception as e:
        logger.error(f"Search failed: {e}")
        return "No search results available"

def safe_parse_ai_response(raw_text):
    """Safely parse AI response with multiple fallback strategies"""
    try:
        # Try JSON first
        if raw_text.strip().startswith('{'):
            return json.loads(raw_text)
    except:
        pass
    
    # Try to extract code blocks
    if '```' in raw_text:
        code_blocks = re.findall(r'```(?:\w+)?\n?(.*?)```', raw_text, re.DOTALL)
        if code_blocks:
            return {"type": "code", "content": code_blocks}
    
    # Fallback to plain text
    return {"type": "text", "content": raw_text}

def extract_code(ai_text):
    """Extract code from AI response"""
    # Try code blocks first
    code_blocks = re.findall(r'```(?:\w+)?\n?(.*?)```', ai_text, re.DOTALL)
    if code_blocks:
        return code_blocks[0]
    
    # Try JSON
    try:
        json_match = re.search(r'\{.*\}', ai_text, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
    except:
        pass
    
    return ai_text

def parse_plan(plan):
    """Parse AI response to extract files, commands, and dependencies"""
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
    try:
        ollama_ok = requests.get(f'http://{VPS_IP}:11434/api/tags', timeout=5).ok
        searxng_ok = requests.get(f'http://{VPS_IP}:8080', timeout=5).ok
        return jsonify({
            'status': 'ok',
            'message': 'AI Meta Builder is running',
            'ollama': ollama_ok,
            'searxng': searxng_ok
        })
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return jsonify({'status': 'error', 'message': str(e)}), 503

@app.route('/api/build', methods=['POST'])
@limiter.limit("5 per minute")
def build():
    """Main building endpoint with rate limiting and payment preview"""
    try:
        data = request.json
        user_input = data.get('userInput', '')
        app_type = data.get('appType', 'React')
        service_type = data.get('type', 'code')
        
        logger.info(f"Build request: type={service_type}, appType={app_type}, input={user_input[:50]}...")
        
        # Validate input
        validation = validate_input(user_input)
        if not validation['valid']:
            logger.warning(f"Invalid input: {validation['error']}")
            return jsonify({'error': validation['error']}), 400
        
        # Step 1: Generate plan (with optional search)
        if service_type == 'research':
            search_results = search_web(user_input)
            plan_prompt = f"Based on this research:\n{search_results}\n\nWrite a detailed step-by-step plan to build: {user_input} using {app_type}. Include a list of required files with their paths. Format the response clearly with steps, files, commands, and dependencies."
        else:
            plan_prompt = f"You are a software engineer. Write a detailed step-by-step plan to build: {user_input} using {app_type}. Include a list of required files with their paths. Format the response clearly with steps, files, commands, and dependencies."
        
        plan = cached_ai_call(plan_prompt)
        if not plan:
            logger.error("Failed to generate plan")
            return jsonify({'error': 'Failed to generate plan'}), 500
        
        # Parse the plan
        parsed_plan = parse_plan(plan)
        
        # Step 2: Generate code
        code_prompt = f"Based on this plan: {plan}, write the complete code for each file. Include file names at the top of each code block using comments like // File: filename.js or # File: filename.py. Don't write explanations, just code. Make sure all code is complete and runnable."
        code_response = cached_ai_call(code_prompt)
        if not code_response:
            logger.error("Failed to generate code")
            return jsonify({'error': 'Failed to generate code'}), 500
        
        # Parse code files
        code_files = parse_code_files(code_response, app_type)
        
        # Step 3: Create ZIP file
        zip_buffer = create_zip(code_files)
        
        # Generate order ID for payment
        order_id = str(uuid.uuid4())
        session[f'order_{order_id}'] = {
            'code_response': code_response,
            'app_type': app_type,
            'timestamp': datetime.now().isoformat()
        }
        
        logger.info(f"Build successful: order_id={order_id}")
        
        # Return preview (requires payment for full access)
        return jsonify({
            'success': True,
            'order_id': order_id,
            'preview': code_response[:500] + "...",
            'plan': parsed_plan,
            'files': list(code_files.keys()),
            'zipSize': len(zip_buffer.getvalue()),
            'payment_required': True,
            'payment_url': f"https://paypal.me/yourname/7?order={order_id}"
        })
        
    except Exception as e:
        logger.error(f"Build error: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

@app.route('/api/download', methods=['POST'])
@limiter.limit("10 per minute")
def download():
    """Download the generated application as ZIP (requires payment)"""
    try:
        data = request.json
        order_id = data.get('orderId')
        
        # Check if order is paid
        if not session.get(f'paid_{order_id}', False):
            logger.warning(f"Download attempt without payment: order_id={order_id}")
            return jsonify({'error': 'Payment required to download full application'}), 403
        
        order_data = session.get(f'order_{order_id}')
        if not order_data:
            logger.error(f"Order not found: order_id={order_id}")
            return jsonify({'error': 'Order not found'}), 404
        
        code_response = order_data['code_response']
        app_type = order_data['app_type']
        
        # Parse code files
        code_files = parse_code_files(code_response, app_type)
        
        # Create ZIP file
        zip_buffer = create_zip(code_files)
        
        logger.info(f"Download successful: order_id={order_id}")
        
        # Send file
        return app.response_class(
            zip_buffer.getvalue(),
            mimetype='application/zip',
            headers={'Content-Disposition': f'attachment; filename=generated_{app_type.lower()}_app.zip'}
        )
        
    except Exception as e:
        logger.error(f"Download error: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

@app.route('/api/payment/webhook', methods=['POST'])
def payment_webhook():
    """Handle payment webhook (PayPal/Stripe)"""
    try:
        data = request.json
        order_id = data.get('order_id')
        payment_status = data.get('status')
        
        logger.info(f"Payment webhook: order_id={order_id}, status={payment_status}")
        
        if payment_status == 'completed' and order_id:
            # Mark order as paid
            session[f'paid_{order_id}'] = True
            logger.info(f"Payment verified: order_id={order_id}")
            return jsonify({'status': 'success', 'message': 'Payment verified'})
        
        return jsonify({'status': 'error', 'message': 'Invalid payment status'}), 400
        
    except Exception as e:
        logger.error(f"Payment webhook error: {str(e)}", exc_info=True)
        return jsonify({'error': str(e)}), 500

@app.route('/api/check-payment/<order_id>', methods=['GET'])
def check_payment(order_id):
    """Check if order is paid"""
    is_paid = session.get(f'paid_{order_id}', False)
    return jsonify({'paid': is_paid})

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    logger.info(f'🚀 AI Meta Builder server starting on port {port}')
    logger.info(f'📡 VPS IP: {VPS_IP}')
    logger.info(f'🤖 Model: {API_CONFIG["model"]}')
    app.run(host='0.0.0.0', port=port, debug=False)
