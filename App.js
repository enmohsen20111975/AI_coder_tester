import React, { useState, useEffect, useCallback, useRef } from 'react';
import JSZip from 'jszip';

// ==================== SECURITY CONFIGURATION ====================
const SECURITY_CONFIG = {
  DANGEROUS_COMMANDS: [
    'rm -rf', 'rm -r', 'mkfs', 'format', 'del /f', 'rmdir /s',
    'dd if=', ':(){:|:&};:', 'sudo rm', 'chmod 777 /', 'chown -R',
    'wget', 'curl', 'eval(', 'exec(', 'system(', 'passthru(',
    'shell_exec(', 'popen(', 'proc_open(', 'execSync', 'spawnSync'
  ],
  MAX_INPUT_LENGTH: 1000,
  MAX_FILE_SIZE: 500000, // 500KB per file
  ALLOWED_EXTENSIONS: ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.kt', 
                        '.xml', '.json', '.html', '.css', '.md', '.txt', 
                        '.sh', '.bat', '.yml', '.yaml', '.gradle', '.xml']
};

// ==================== API CONFIGURATION ====================
const API_CONFIG = {
  url: 'http://72.61.137.86:11434/api/generate',
  model: 'qwen:1.8b',
  timeout: 180000, // 3 minutes (increased from 2 minutes to prevent timeouts)
  maxRetries: 3,
  retryDelay: 2000
};

// ==================== TEMPLATE PRESETS ====================
const TEMPLATES = {
  React: [
    { name: 'Todo App', description: 'A simple task management app' },
    { name: 'Weather App', description: 'Display weather information' },
    { name: 'Calculator', description: 'Basic calculator with operations' },
    { name: 'Login Form', description: 'User authentication form' },
    { name: 'Dashboard', description: 'Admin dashboard with charts' }
  ],
  Python: [
    { name: 'Web Scraper', description: 'Extract data from websites' },
    { name: 'Data Analysis', description: 'Analyze CSV/Excel data' },
    { name: 'API Server', description: 'REST API with Flask/FastAPI' },
    { name: 'Automation Script', description: 'Automate repetitive tasks' },
    { name: 'Machine Learning', description: 'Simple ML model training' }
  ],
  'Node.js': [
    { name: 'REST API', description: 'Express.js REST API' },
    { name: 'WebSocket Server', description: 'Real-time communication' },
    { name: 'CLI Tool', description: 'Command-line application' },
    { name: 'File Server', description: 'Upload/download files' },
    { name: 'Microservice', description: 'Scalable microservice' }
  ],
  Android: [
    { name: 'Calculator App', description: 'Basic calculator' },
    { name: 'Notes App', description: 'Note-taking application' },
    { name: 'Weather App', description: 'Weather information display' },
    { name: 'Login Screen', description: 'Authentication UI' },
    { name: 'List View', description: 'Scrollable list with items' }
  ],
  JavaScript: [
    { name: 'Interactive Form', description: 'Form with validation' },
    { name: 'Game', description: 'Simple browser game' },
    { name: 'Chart', description: 'Data visualization' },
    { name: 'Animation', description: 'CSS/JS animations' },
    { name: 'Utility Library', description: 'Helper functions' }
  ]
};

// ==================== UTILITY FUNCTIONS ====================
const validateInput = (input) => {
  if (!input || input.trim().length === 0) {
    return { valid: false, error: 'Input cannot be empty' };
  }
  
  if (input.length > SECURITY_CONFIG.MAX_INPUT_LENGTH) {
    return { valid: false, error: `Input exceeds ${SECURITY_CONFIG.MAX_INPUT_LENGTH} character limit` };
  }
  
  const lowerInput = input.toLowerCase();
  for (const cmd of SECURITY_CONFIG.DANGEROUS_COMMANDS) {
    if (lowerInput.includes(cmd.toLowerCase())) {
      return { valid: false, error: `Dangerous command detected: ${cmd}` };
    }
  }
  
  return { valid: true, error: null };
};

const detectLanguage = (fileName) => {
  const ext = fileName.split('.').pop().toLowerCase();
  const langMap = {
    'js': 'javascript', 'jsx': 'javascript', 'ts': 'typescript', 'tsx': 'typescript',
    'py': 'python', 'java': 'java', 'kt': 'kotlin', 'xml': 'xml',
    'json': 'json', 'html': 'html', 'css': 'css', 'md': 'markdown',
    'sh': 'bash', 'bat': 'batch', 'yml': 'yaml', 'yaml': 'yaml',
    'gradle': 'gradle'
  };
  return langMap[ext] || 'text';
};

const escapeHtml = (text) => {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

// ==================== MAIN APP COMPONENT ====================
function App() {
  // ==================== STATE MANAGEMENT ====================
  const [userInput, setUserInput] = useState('');
  const [appType, setAppType] = useState('React');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [showCodeBlocks, setShowCodeBlocks] = useState({});
  const [editingFile, setEditingFile] = useState(null);
  const [editedContent, setEditedContent] = useState('');
  const [darkMode, setDarkMode] = useState(true);
  const [history, setHistory] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [copiedFile, setCopiedFile] = useState(null);
  const [showChatMode, setShowChatMode] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  
  const abortControllerRef = useRef(null);
  const chatMessagesRef = useRef(null);

  // ==================== EFFECTS ====================
  useEffect(() => {
    // Load history from localStorage
    const savedHistory = localStorage.getItem('aiBuilderHistory');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to load history:', e);
      }
    }

    // Load dark mode preference
    const savedDarkMode = localStorage.getItem('aiBuilderDarkMode');
    if (savedDarkMode !== null) {
      setDarkMode(JSON.parse(savedDarkMode));
    }

    // Cleanup function
    return () => {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, []);

  // Save history when it changes
  useEffect(() => {
    if (history.length > 0) {
      localStorage.setItem('aiBuilderHistory', JSON.stringify(history));
    }
  }, [history]);

  // Save dark mode preference
  useEffect(() => {
    localStorage.setItem('aiBuilderDarkMode', JSON.stringify(darkMode));
  }, [darkMode]);

  // ==================== AI API CALLS ====================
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

  // ==================== PARSING FUNCTIONS ====================
  const parsePlan = useCallback((plan) => {
    const files = [];
    const commands = [];
    const dependencies = [];

    // Extract file mentions - improved patterns
    const filePatterns = [
      /(?:create|file|path|filename|name)[:\s]+([^\s\n]+\.(js|jsx|ts|tsx|py|java|kt|xml|json|html|css|md|txt|sh|bat|yml|yaml|gradle))/gi,
      /(?:```\w*\s*(?:\/\/|#|\/\*)\s*File:\s*([^\n]+))/gi,
      /(?:File:|Path:)\s*([^\s\n]+\.(js|jsx|ts|tsx|py|java|kt|xml|json|html|css|md|txt|sh|bat|yml|yaml|gradle))/gi
    ];

    filePatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(plan)) !== null) {
        const fileName = match[1].trim();
        if (fileName && !files.includes(fileName)) {
          files.push(fileName);
        }
      }
    });

    // Extract commands - improved patterns
    const commandPatterns = [
      /(?:run|execute|command|install|build|npm|pip|yarn|gradle|mvn)[:\s]+(?:`|")?([^\n`"]+)(?:`|")?/gi,
      /(?:```(?:bash|sh|cmd)\s*)([\s\S]*?)(?:```)/g
    ];

    commandPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(plan)) !== null) {
        const cmd = match[1].trim();
        if (cmd && !commands.includes(cmd) && cmd.length > 3) {
          commands.push(cmd);
        }
      }
    });

    // Extract dependencies - improved patterns
    const depPatterns = [
      /(?:npm install|pip install|yarn add|pip3 install|npm i|yarn add -D)\s+([^\s\n]+)/gi,
      /(?:from|import)\s+([^\s\n]+)/gi,
      /(?:require\(|import\s+)(['"])([^'"]+)\1/gi
    ];

    depPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(plan)) !== null) {
        const dep = match[match.length - 1].replace(/['",]/g, '').trim();
        if (dep && !dependencies.includes(dep) && dep.length > 2) {
          dependencies.push(dep);
        }
      }
    });

    return { files, commands, dependencies, rawPlan: plan };
  }, []);

  // Parse steps from AI response
  const parseSteps = useCallback((stepsResponse) => {
    const steps = [];
    
    // Try to extract numbered steps (1., 2., 3., etc.)
    const numberedStepsPattern = /(?:^|\n)(\d+)\.\s+([^\n]+)/g;
    let match;
    
    while ((match = numberedStepsPattern.exec(stepsResponse)) !== null) {
      steps.push({
        number: parseInt(match[1]),
        description: match[2].trim()
      });
    }
    
    // If no numbered steps found, try bullet points
    if (steps.length === 0) {
      const bulletPattern = /(?:^|\n)[\-\*•]\s+([^\n]+)/g;
      let bulletMatch;
      let stepNumber = 1;
      
      while ((bulletMatch = bulletPattern.exec(stepsResponse)) !== null) {
        steps.push({
          number: stepNumber++,
          description: bulletMatch[1].trim()
        });
      }
    }
    
    // If still no steps, split by newlines
    if (steps.length === 0) {
      const lines = stepsResponse.split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 10); // Filter out very short lines
      
      lines.forEach((line, index) => {
        steps.push({
          number: index + 1,
          description: line
        });
      });
    }
    
    return steps;
  }, []);

  const parseCodeFiles = useCallback((codeResponse) => {
    const files = {};
    
    // Match code blocks with various formats
    const codeBlockRegex = /```(?:javascript|js|jsx|typescript|ts|tsx|python|py|java|kotlin|xml|json|html|css|markdown|md|text|bash|sh|cmd|batch|yaml|yml|gradle)?\s*(?:\/\/\s*File:\s*([^\n]+)|#\s*File:\s*([^\n]+)|\/\*\s*File:\s*([^\n]+)\*\/)?\s*([\s\S]*?)```/g;
    
    let match;
    let fileCounter = 0;
    
    while ((match = codeBlockRegex.exec(codeResponse)) !== null) {
      const fileName = match[1] || match[2] || match[3];
      const code = match[4].trim();
      
      if (code && code.length > 0) {
        if (fileName) {
          files[fileName.trim()] = code;
        } else {
          // Generate default filename
          const extMap = {
            'Python': 'py', 'React': 'jsx', 'JavaScript': 'js',
            'Node.js': 'js', 'Android': 'java'
          };
          const defaultName = `file_${fileCounter}.${extMap[appType] || 'txt'}`;
          files[defaultName] = code;
          fileCounter++;
        }
      }
    }

    // If no code blocks found, try to extract the entire response
    if (Object.keys(files).length === 0) {
      const extMap = {
        'Python': 'py', 'React': 'jsx', 'JavaScript': 'js',
        'Node.js': 'js', 'Android': 'java'
      };
      const defaultName = `main.${extMap[appType] || 'txt'}`;
      files[defaultName] = codeResponse.trim();
    }

    return files;
  }, [appType]);

  // ==================== ZIP CREATION ====================
  const createZip = useCallback(async (files) => {
    const zip = new JSZip();
    
    for (const [fileName, content] of Object.entries(files)) {
      // Validate file size
      if (content.length > SECURITY_CONFIG.MAX_FILE_SIZE) {
        throw new Error(`File ${fileName} exceeds maximum size limit`);
      }
      zip.file(fileName, content);
    }
    
    return await zip.generateAsync({ type: 'blob' });
  }, []);

  // ==================== MAIN BUILDING PROCESS ====================
  const startBuilding = useCallback(async () => {
    // Reset state
    setError(null);
    setResult(null);
    setDownloadUrl(null);
    setShowCodeBlocks({});
    setRetryCount(0);
    
    // Validate input
    const validation = validateInput(userInput);
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setLoading(true);
    setLoadingStage('Initializing...');
    setProgress(0);
    
    abortControllerRef.current = new AbortController();

    try {
      // Step 1: Get steps from AI (10% progress)
      setLoadingStage('Step 1: Getting implementation steps...');
      setProgress(5);
      
      const stepsPrompt = `You are a senior software engineer. I need to build: ${userInput} using ${appType}.

Please provide a numbered list of steps to build this application. Each step should be:
1. Clear and actionable
2. Specific to ${appType}
3. Focus on implementation details

Format your response as a numbered list:
1. First step description
2. Second step description
3. Third step description
etc.

Keep each step concise (1-2 sentences). Focus on what needs to be done, not how to do it.`;
      
      const stepsResponse = await callAI(stepsPrompt, abortControllerRef.current.signal);
      setProgress(10);
      
      const steps = parseSteps(stepsResponse);
      console.log(`📋 Extracted ${steps.length} steps from AI response`);
      
      setResult({
        stage: 'steps',
        data: { steps, rawSteps: stepsResponse }
      });

      // Step 2: Generate plan based on steps (20% progress)
      setLoadingStage('Step 2: Creating detailed plan...');
      setProgress(15);
      
      const planPrompt = `You are a senior software engineer. I need to build: ${userInput} using ${appType}.

Here are the implementation steps:
${steps.map((step, i) => `${i + 1}. ${step.description}`).join('\n')}

Based on these steps, create a detailed plan including:
1. All required files with their exact paths
2. Necessary commands for setup and running
3. All dependencies (packages, libraries)

Format your response with:
- Files: [list of files]
- Commands: [list of commands]
- Dependencies: [list of dependencies]`;
      
      const plan = await callAI(planPrompt, abortControllerRef.current.signal);
      setProgress(20);
      
      const parsedPlan = parsePlan(plan);
      
      setResult({
        stage: 'plan',
        data: parsedPlan,
        steps: steps
      });

      // Step 3: Generate code for each step one by one (30-80% progress)
      setLoadingStage('Step 3: Generating code for each step...');
      const allCodeFiles = {};
      const totalSteps = steps.length;
      
      for (let i = 0; i < totalSteps; i++) {
        const step = steps[i];
        const stepProgress = 30 + Math.floor((i / totalSteps) * 50);
        
        setLoadingStage(`Step 3: Generating code for step ${i + 1}/${totalSteps}: ${step.description.substring(0, 50)}...`);
        setProgress(stepProgress);
        
        const stepCodePrompt = `You are implementing step ${i + 1} of building: ${userInput} using ${appType}.

Step description: ${step.description}

Overall plan:
${plan}

Generate the complete code for this step. Include file names at the top of each code block using comments like:
- // File: filename.js (for JavaScript/React/Node.js)
- # File: filename.py (for Python)
- /* File: filename.java */ (for Java/Android)

IMPORTANT:
1. Write complete, runnable code for each file in this step
2. Don't write explanations, just code
3. Ensure all imports and dependencies are included
4. Make the code error-free and ready to run
5. Include proper error handling
6. Add comments for complex logic
7. Only generate code relevant to this specific step

Generate the code now:`;
        
        const stepCodeResponse = await callAI(stepCodePrompt, abortControllerRef.current.signal);
        
        // Parse code from this step
        const stepCodeFiles = parseCodeFiles(stepCodeResponse);
        
        // Merge code files
        Object.assign(allCodeFiles, stepCodeFiles);
        
        console.log(`✅ Step ${i + 1}/${totalSteps} completed. Generated ${Object.keys(stepCodeFiles).length} files.`);
        
        // Small delay between steps to avoid overwhelming the AI
        if (i < totalSteps - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      setProgress(80);
      
      setResult({
        stage: 'complete',
        plan: parsedPlan,
        steps: steps,
        files: allCodeFiles
      });

      // Step 4: Create ZIP file (90% progress)
      setLoadingStage('Step 4: Creating download package...');
      setProgress(85);
      
      const zipBlob = await createZip(allCodeFiles);
      
      // Create download URL
      const url = URL.createObjectURL(zipBlob);
      setDownloadUrl(url);
      setProgress(100);

      // Save to history
      const historyItem = {
        id: Date.now(),
        input: userInput,
        appType,
        files: Object.keys(allCodeFiles),
        timestamp: new Date().toISOString()
      };
      setHistory(prev => [historyItem, ...prev.slice(0, 9)]); // Keep last 10

      setLoading(false);
      setLoadingStage('');
      setProgress(0);

    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message);
      }
      setLoading(false);
      setLoadingStage('');
      setProgress(0);
    }
  }, [userInput, appType, callAI, parsePlan, parseCodeFiles, createZip, parseSteps]);

  // ==================== RETRY LOGIC ====================
  const retryBuild = useCallback(async () => {
    if (retryCount >= API_CONFIG.maxRetries) {
      setError('Maximum retry attempts reached. Please try again later.');
      return;
    }

    setRetryCount(prev => prev + 1);
    setError(null);
    
    await new Promise(resolve => setTimeout(resolve, API_CONFIG.retryDelay));
    await startBuilding();
  }, [retryCount, startBuilding]);

  // ==================== CANCEL BUILD ====================
  const cancelBuild = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setLoading(false);
    setLoadingStage('');
    setProgress(0);
    setError('Build cancelled by user');
  }, []);

  // ==================== FILE OPERATIONS ====================
  const handleDownload = useCallback(() => {
    if (downloadUrl) {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `generated_${appType.toLowerCase()}_app_${Date.now()}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, [downloadUrl, appType]);

  const startEditing = useCallback((fileName, content) => {
    setEditingFile(fileName);
    setEditedContent(content);
  }, []);

  const saveEdit = useCallback(() => {
    if (editingFile && result) {
      setResult(prev => ({
        ...prev,
        files: {
          ...prev.files,
          [editingFile]: editedContent
        }
      }));
      setEditingFile(null);
      setEditedContent('');
    }
  }, [editingFile, editedContent, result]);

  const cancelEdit = useCallback(() => {
    setEditingFile(null);
    setEditedContent('');
  }, []);

  const copyToClipboard = useCallback((fileName, content) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedFile(fileName);
      setTimeout(() => setCopiedFile(null), 2000);
    });
  }, []);

  const downloadSingleFile = useCallback((fileName, content) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, []);

  // ==================== TEMPLATE HANDLERS ====================
  const selectTemplate = useCallback((template) => {
    setSelectedTemplate(template);
    setUserInput(`I want to build a ${template.name} using ${appType}. ${template.description}`);
    setShowTemplates(false);
  }, [appType]);

  const clearTemplate = useCallback(() => {
    setSelectedTemplate(null);
    setUserInput('');
  }, []);

  // ==================== HISTORY HANDLERS ====================
  const loadFromHistory = useCallback((item) => {
    setUserInput(item.input);
    setAppType(item.appType);
    setShowHistory(false);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem('aiBuilderHistory');
  }, []);

  // ==================== UI HELPERS ====================
  const toggleCodeBlock = useCallback((index) => {
    setShowCodeBlocks(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode(prev => !prev);
  }, []);

  // ==================== CHAT FUNCTIONALITY ====================
  const sendChatMessage = useCallback(async () => {
    const message = chatInput.trim();
    if (!message || chatLoading) return null;

    setChatLoading(true);
    
    // Add user message
    const newMessages = [...chatMessages, { role: 'user', content: message }];
    setChatMessages(newMessages);
    setChatInput('');

    try {
      const response = await callAI(message, abortControllerRef.current?.signal);
      
      // Add AI response
      setChatMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        role: 'system',
        content: `Error: ${err.message}`
      }]);
    } finally {
      setChatLoading(false);
    }
  }, [chatInput, chatLoading, chatMessages, callAI]);

  // Auto-scroll chat messages
  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // ==================== RENDER FUNCTIONS ====================
  const renderCodeBlock = (code, language, index, fileName) => {
    const isExpanded = showCodeBlocks[index];
    const isEditing = editingFile === fileName;
    
    return (
      <div key={index} className={`code-block-container ${darkMode ? 'dark' : 'light'}`}>
        <div 
          className="code-block-header"
          onClick={() => !isEditing && toggleCodeBlock(index)}
        >
          <span className="code-language">{language || 'Code'}</span>
          <div className="code-actions">
            {isExpanded && !isEditing && (
              <>
                <button 
                  className="icon-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    copyToClipboard(fileName, code);
                  }}
                  title="Copy to clipboard"
                >
                  {copiedFile === fileName ? '✓' : '📋'}
                </button>
                <button 
                  className="icon-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadSingleFile(fileName, code);
                  }}
                  title="Download file"
                >
                  ⬇️
                </button>
                <button 
                  className="icon-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditing(fileName, code);
                  }}
                  title="Edit file"
                >
                  ✏️
                </button>
              </>
            )}
            <span 
              className="toggle-icon"
              onClick={(e) => {
                e.stopPropagation();
                toggleCodeBlock(index);
              }}
            >
              {isExpanded ? '▼' : '▶'}
            </span>
          </div>
        </div>
        {isExpanded && (
          <div className="code-block-content">
            {isEditing ? (
              <textarea
                className="code-editor"
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                spellCheck={false}
              />
            ) : (
              <pre className="code-block">
                <code>{escapeHtml(code)}</code>
              </pre>
            )}
            {isEditing && (
              <div className="edit-actions">
                <button onClick={saveEdit} className="save-button">💾 Save</button>
                <button onClick={cancelEdit} className="cancel-button">✕ Cancel</button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderProgressBar = () => {
    return (
      <div className="progress-container">
        <div className="progress-bar">
          <div 
            className="progress-fill" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <span className="progress-text">{progress}%</span>
      </div>
    );
  };

  const renderTemplates = () => {
    const templates = TEMPLATES[appType] || [];
    return (
      <div className={`templates-panel ${showTemplates ? 'show' : ''}`}>
        <div className="templates-header">
          <h3>📚 Quick Templates</h3>
          <button onClick={() => setShowTemplates(false)} className="close-button">✕</button>
        </div>
        <div className="templates-grid">
          {templates.map((template, idx) => (
            <div 
              key={idx}
              className="template-card"
              onClick={() => selectTemplate(template)}
            >
              <h4>{template.name}</h4>
              <p>{template.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderHistory = () => {
    return (
      <div className={`history-panel ${showHistory ? 'show' : ''}`}>
        <div className="history-header">
          <h3>📜 Build History</h3>
          <button onClick={() => setShowHistory(false)} className="close-button">✕</button>
        </div>
        <div className="history-list">
          {history.length === 0 ? (
            <p className="empty-history">No builds yet</p>
          ) : (
            history.map((item, idx) => (
              <div key={idx} className="history-item">
                <div className="history-info">
                  <span className="history-type">{item.appType}</span>
                  <span className="history-time">
                    {new Date(item.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="history-input">{item.input}</p>
                <div className="history-files">
                  {item.files.slice(0, 3).map((file, fidx) => (
                    <span key={fidx} className="file-tag">{file}</span>
                  ))}
                  {item.files.length > 3 && (
                    <span className="file-tag">+{item.files.length - 3} more</span>
                  )}
                </div>
                <button 
                  onClick={() => loadFromHistory(item)}
                  className="load-button"
                >
                  🔄 Load
                </button>
              </div>
            ))
          )}
        </div>
        {history.length > 0 && (
          <button onClick={clearHistory} className="clear-history-button">
            🗑️ Clear History
          </button>
        )}
      </div>
    );
  };

  // ==================== MAIN RENDER ====================
  return (
    <div className={`app-container ${darkMode ? 'dark' : 'light'}`}>
      <div className="header">
        <div className="header-top">
          <h1>🤖 AI Meta-Application Builder</h1>
          <button 
            className="theme-toggle"
            onClick={toggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? '☀️' : '🌙'}
          </button>
        </div>
        <p>Automatically create applications using AI</p>
      </div>

      <div className="main-content">
        {/* Mode Selection */}
        <div className="mode-selection">
          <button
            className={`mode-button ${!showChatMode ? 'active' : ''}`}
            onClick={() => setShowChatMode(false)}
          >
            🏗️ Application Builder
          </button>
          <button
            className={`mode-button ${showChatMode ? 'active' : ''}`}
            onClick={() => setShowChatMode(true)}
          >
            💬 AI Chat Bot
          </button>
        </div>

        {/* Application Builder Mode */}
        {!showChatMode && (
          <>
            {/* Toolbar */}
            <div className="toolbar">
              <button
                className="toolbar-button"
                onClick={() => setShowTemplates(true)}
                title="Quick templates"
              >
                📚 Templates
              </button>
              <button
                className="toolbar-button"
                onClick={() => setShowHistory(true)}
                title="Build history"
              >
                📜 History ({history.length})
              </button>
            </div>

            {/* Input Section */}
            <div className="input-section">
          <div className="input-group">
            <label htmlFor="user-input">What do you want to build?</label>
            <textarea
              id="user-input"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="I want to build a task tracking app using React"
              maxLength={SECURITY_CONFIG.MAX_INPUT_LENGTH}
              rows={4}
              disabled={loading}
            />
            <div className="char-count">
              {userInput.length}/{SECURITY_CONFIG.MAX_INPUT_LENGTH} characters
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="app-type">Application Type</label>
            <select
              id="app-type"
              value={appType}
              onChange={(e) => setAppType(e.target.value)}
              disabled={loading}
            >
              <option value="React">React</option>
              <option value="Android">Android</option>
              <option value="JavaScript">JavaScript</option>
              <option value="Python">Python</option>
              <option value="Node.js">Node.js</option>
            </select>
          </div>

          <div className="button-group">
            <button
              className="build-button"
              onClick={startBuilding}
              disabled={loading || !userInput.trim()}
            >
              {loading ? 'Building...' : '🚀 Start Building'}
            </button>
            {loading && (
              <button
                className="cancel-button"
                onClick={cancelBuild}
              >
                ✕ Cancel
              </button>
            )}
            </div>
            </div>
          </div>
        </div>

        {/* Chat Bot Mode */}
        {showChatMode && (
          <div className="chat-mode-container">
            <div className="chat-header">
              <h3>💬 AI Chat Bot</h3>
              <p>Chat with AI to get help with coding, explanations, or any questions</p>
            </div>
            <div className="chat-messages" ref={chatMessagesRef}>
              {chatMessages.length === 0 && (
                <div className="chat-welcome">
                  <p>👋 Welcome! Ask me anything about coding, programming concepts, or get help with your projects.</p>
                </div>
              </div>
              </>
            )}
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`chat-message ${msg.role}`}>
                  <div className="chat-role">{msg.role === 'user' ? '👤 You' : msg.role === 'assistant' ? '🤖 AI' : '⚙️ System'}</div>
                  <div className="chat-content">{escapeHtml(msg.content)}</div>
                </div>
              ))}
              {chatLoading && (
                <div className="chat-message assistant">
                  <div className="chat-role">🤖 AI</div>
                  <div className="chat-content typing">
                    <span className="typing-indicator"></span>
                  </div>
                </>
              )}
            </div>
            <div className="chat-input-container">
              <textarea
                id="chat-input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type your message here..."
                rows={3}
                disabled={chatLoading}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendChatMessage();
                  }
                }}
              />
              <button
                className="chat-send-button"
                onClick={sendChatMessage}
                disabled={chatLoading || !chatInput.trim()}
              >
                {chatLoading ? '⏳ Sending...' : '📤 Send'}
              </button>
            </div>
          </div>
        )}

        {/* Loading Section - Only for Builder Mode */}
        {!showChatMode && loading && (
          <div className="loading-section">
            <div className="spinner"></div>
            <p className="loading-text">{loadingStage}</p>
            {renderProgressBar()}
          </div>
        )}

        {/* Error Section */}
        {error && (
          <div className="error-section">
            <h3>❌ Error</h3>
            <p>{error}</p>
            <div className="error-actions">
              <button 
                className="retry-button"
                onClick={retryBuild}
                disabled={retryCount >= API_CONFIG.maxRetries}
              >
                🔄 Retry ({retryCount}/{API_CONFIG.maxRetries})
              </button>
            </div>
          </div>
        )}

        {/* Result Section */}
        {result && !loading && (
          <div className="result-section">
            <h2>📊 Building Results</h2>
            
            {result.stage === 'plan' && (
              <div className="plan-result">
                <h3>📋 Generated Plan</h3>
                <div className="plan-details">
                  <div className="plan-item">
                    <h4>📁 Files to Create ({result.data.files.length}):</h4>
                    <ul>
                      {result.data.files.map((file, idx) => (
                        <li key={idx}>{file}</li>
                      ))}
                    </ul>
                  </div>
                  
                  {result.data.commands.length > 0 && (
                    <div className="plan-item">
                      <h4>⚡ Commands ({result.data.commands.length}):</h4>
                      <ul>
                        {result.data.commands.map((cmd, idx) => (
                          <li key={idx}><code>{escapeHtml(cmd)}</code></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {result.data.dependencies.length > 0 && (
                    <div className="plan-item">
                      <h4>📦 Dependencies ({result.data.dependencies.length}):</h4>
                      <ul>
                        {result.data.dependencies.map((dep, idx) => (
                          <li key={idx}>{dep}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

            {result.stage === 'complete' && (
              <div className="complete-result">
                <div className="plan-result">
                  <h3>📋 Building Summary</h3>
                  <div className="plan-details">
                    <div className="plan-item">
                      <h4>📁 Files Created ({Object.keys(result.files).length}):</h4>
                      <ul>
                        {Object.keys(result.files).map((file, idx) => (
                          <li key={idx}>{file}</li>
                        ))}
                      </ul>
                    </div>
                    {result.plan.dependencies.length > 0 && (
                      <div className="plan-item">
                        <h4>📦 Dependencies:</h4>
                        <ul>
                          {result.plan.dependencies.map((dep, idx) => (
                            <li key={idx}>{dep}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                <div className="code-result">
                  <h3>💻 Generated Code</h3>
                  <div className="code-blocks">
                    {Object.entries(result.files).map(([fileName, code], index) => (
                      <div key={index} className="file-block">
                        <h4>📄 {fileName}</h4>
                        {renderCodeBlock(code, detectLanguage(fileName), index, fileName)}
                      </div>
                    ))}
                  </div>
                </div>

                {downloadUrl && (
                  <div className="download-section">
                    <button className="download-button" onClick={handleDownload}>
                      📥 Download Application (ZIP)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Panels */}
      {showTemplates && renderTemplates()}
      {showHistory && renderHistory()}

      <div className="footer">
        <p>Powered by AI • Built with React • v2.0</p>
      </div>

      <style>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
            'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue',
            sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          transition: background 0.3s, color 0.3s;
        }

        .app-container.light {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        }

        .app-container.dark {
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
        }

        .app-container {
          min-height: 100vh;
          padding: 20px;
        }

        .header {
          text-align: center;
          color: white;
          margin-bottom: 30px;
          padding: 30px 20px;
        }

        .header-top {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 20px;
          margin-bottom: 10px;
        }

        .header h1 {
          font-size: 2.5rem;
          text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.2);
        }

        .header p {
          font-size: 1.2rem;
          opacity: 0.9;
        }

        .theme-toggle {
          background: rgba(255, 255, 255, 0.2);
          border: none;
          border-radius: 50%;
          width: 50px;
          height: 50px;
          font-size: 1.5rem;
          cursor: pointer;
          transition: transform 0.2s, background 0.2s;
        }

        .theme-toggle:hover {
          transform: scale(1.1);
          background: rgba(255, 255, 255, 0.3);
        }

        .main-content {
          max-width: 1200px;
          margin: 0 auto;
          background: white;
          border-radius: 20px;
          padding: 40px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        }

        .dark .main-content {
          background: #1e1e2e;
          color: #e0e0e0;
        }

        .toolbar {
          display: flex;
          gap: 10px;
          margin-bottom: 20px;
        }

        .toolbar-button {
          padding: 10px 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: 0.9rem;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .toolbar-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .input-section {
          margin-bottom: 30px;
        }

        .input-group {
          margin-bottom: 25px;
        }

        .input-group label {
          display: block;
          font-weight: 600;
          margin-bottom: 8px;
          color: #333;
          font-size: 1rem;
        }

        .dark .input-group label {
          color: #e0e0e0;
        }

        .input-group textarea,
        .input-group select {
          width: 100%;
          padding: 15px;
          border: 2px solid #e0e0e0;
          border-radius: 10px;
          font-size: 1rem;
          font-family: inherit;
          transition: border-color 0.3s, box-shadow 0.3s;
          background: white;
          color: #333;
        }

        .dark .input-group textarea,
        .dark .input-group select {
          background: #2a2a3e;
          border-color: #3a3a4e;
          color: #e0e0e0;
        }

        .input-group textarea:focus,
        .input-group select:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .input-group textarea {
          resize: vertical;
          min-height: 120px;
        }

        .input-group textarea:disabled,
        .input-group select:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .char-count {
          text-align: right;
          font-size: 0.85rem;
          color: #666;
          margin-top: 5px;
        }

        .dark .char-count {
          color: #999;
        }

        .button-group {
          display: flex;
          gap: 10px;
        }

        .build-button {
          flex: 1;
          padding: 18px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 10px;
          font-size: 1.2rem;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
          box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
        }

        .build-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
        }

        .build-button:active:not(:disabled) {
          transform: translateY(0);
        }

        .build-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .cancel-button {
          padding: 18px 30px;
          background: #dc3545;
          color: white;
          border: none;
          border-radius: 10px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .cancel-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(220, 53, 69, 0.4);
        }

        .loading-section {
          text-align: center;
          padding: 40px;
        }

        .spinner {
          border: 4px solid #f3f3f3;
          border-top: 4px solid #667eea;
          border-radius: 50%;
          width: 50px;
          height: 50px;
          animation: spin 1s linear infinite;
          margin: 0 auto 20px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        .loading-text {
          font-size: 1.1rem;
          color: #666;
          margin-bottom: 20px;
        }

        .dark .loading-text {
          color: #999;
        }

        .progress-container {
          display: flex;
          align-items: center;
          gap: 15px;
          max-width: 400px;
          margin: 0 auto;
        }

        .progress-bar {
          flex: 1;
          height: 10px;
          background: #e0e0e0;
          border-radius: 5px;
          overflow: hidden;
        }

        .dark .progress-bar {
          background: #3a3a4e;
        }

        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
          transition: width 0.3s ease;
        }

        .progress-text {
          font-size: 0.9rem;
          font-weight: 600;
          color: #667eea;
          min-width: 50px;
        }

        .error-section {
          background: #fee;
          border: 2px solid #fcc;
          border-radius: 10px;
          padding: 20px;
          margin-top: 20px;
        }

        .dark .error-section {
          background: #3a1a1a;
          border-color: #5a2a2a;
        }

        .error-section h3 {
          color: #c33;
          margin-bottom: 10px;
        }

        .dark .error-section h3 {
          color: #ff6b6b;
        }

        .error-section p {
          color: #666;
          margin-bottom: 15px;
        }

        .dark .error-section p {
          color: #ccc;
        }

        .error-actions {
          display: flex;
          gap: 10px;
        }

        .retry-button {
          padding: 10px 20px;
          background: #ffc107;
          color: #333;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .retry-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(255, 193, 7, 0.4);
        }

        .retry-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .result-section {
          margin-top: 30px;
        }

        .result-section h2 {
          color: #333;
          margin-bottom: 20px;
          padding-bottom: 10px;
          border-bottom: 2px solid #e0e0e0;
        }

        .dark .result-section h2 {
          color: #e0e0e0;
          border-color: #3a3a4e;
        }

        .plan-result,
        .code-result {
          margin-bottom: 30px;
        }

        .plan-result h3,
        .code-result h3 {
          color: #667eea;
          margin-bottom: 15px;
        }

        .dark .plan-result h3,
        .dark .code-result h3 {
          color: #a78bfa;
        }

        .plan-details {
          background: #f8f9fa;
          border-radius: 10px;
          padding: 20px;
        }

        .dark .plan-details {
          background: #2a2a3e;
        }

        .plan-item {
          margin-bottom: 20px;
        }

        .plan-item:last-child {
          margin-bottom: 0;
        }

        .plan-item h4 {
          color: #333;
          margin-bottom: 10px;
          font-size: 1rem;
        }

        .dark .plan-item h4 {
          color: #e0e0e0;
        }

        .plan-item ul {
          list-style: none;
          padding-left: 0;
        }

        .plan-item li {
          padding: 8px 12px;
          background: white;
          border-radius: 5px;
          margin-bottom: 5px;
          font-family: 'Courier New', monospace;
          font-size: 0.9rem;
        }

        .dark .plan-item li {
          background: #3a3a4e;
          color: #e0e0e0;
        }

        .plan-item code {
          background: #e9ecef;
          padding: 2px 6px;
          border-radius: 3px;
        }

        .dark .plan-item code {
          background: #4a4a5e;
        }

        .file-block {
          margin-bottom: 20px;
        }

        .file-block h4 {
          color: #333;
          margin-bottom: 10px;
          font-family: 'Courier New', monospace;
        }

        .dark .file-block h4 {
          color: #e0e0e0;
        }

        .code-block-container {
          border: 1px solid #e0e0e0;
          border-radius: 8px;
          overflow: hidden;
          margin-bottom: 10px;
        }

        .dark .code-block-container {
          border-color: #3a3a4e;
        }

        .code-block-header {
          background: #f8f9fa;
          padding: 10px 15px;
          cursor: pointer;
          display: flex;
          justify-content: space-between;
          align-items: center;
          user-select: none;
        }

        .dark .code-block-header {
          background: #2a2a3e;
        }

        .code-block-header:hover {
          background: #e9ecef;
        }

        .dark .code-block-header:hover {
          background: #3a3a4e;
        }

        .code-actions {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .icon-button {
          background: none;
          border: none;
          font-size: 1rem;
          cursor: pointer;
          padding: 4px 8px;
          border-radius: 4px;
          transition: background 0.2s;
        }

        .icon-button:hover {
          background: rgba(102, 126, 234, 0.1);
        }

        .code-language {
          font-weight: 600;
          color: #667eea;
        }

        .dark .code-language {
          color: #a78bfa;
        }

        .toggle-icon {
          color: #666;
          font-size: 0.8rem;
        }

        .dark .toggle-icon {
          color: #999;
        }

        .code-block-content {
          position: relative;
        }

        .code-block {
          background: #282c34;
          color: #abb2bf;
          padding: 15px;
          overflow-x: auto;
          margin: 0;
          font-family: 'Courier New', monospace;
          font-size: 0.85rem;
          line-height: 1.5;
        }

        .code-block code {
          white-space: pre-wrap;
          word-wrap: break-word;
        }

        .code-editor {
          width: 100%;
          min-height: 300px;
          padding: 15px;
          background: #1e1e2e;
          color: #e0e0e0;
          border: none;
          font-family: 'Courier New', monospace;
          font-size: 0.85rem;
          line-height: 1.5;
          resize: vertical;
        }

        .edit-actions {
          display: flex;
          gap: 10px;
          padding: 10px;
          background: #f8f9fa;
          justify-content: flex-end;
        }

        .dark .edit-actions {
          background: #2a2a3e;
        }

        .save-button {
          padding: 8px 16px;
          background: #28a745;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 0.9rem;
        }

        .save-button:hover {
          background: #218838;
        }

        .download-section {
          text-align: center;
          margin-top: 30px;
          padding-top: 20px;
          border-top: 2px solid #e0e0e0;
        }

        .dark .download-section {
          border-color: #3a3a4e;
        }

        .download-button {
          padding: 15px 40px;
          background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
          color: white;
          border: none;
          border-radius: 10px;
          font-size: 1.1rem;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.2s, box-shadow 0.2s;
          box-shadow: 0 4px 15px rgba(40, 167, 69, 0.4);
        }

        .download-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(40, 167, 69, 0.5);
        }

        .footer {
          text-align: center;
          color: white;
          margin-top: 40px;
          padding: 20px;
          opacity: 0.9;
        }

        /* Mode Selection */
        .mode-selection {
          display: flex;
          gap: 10px;
          margin-bottom: 20px;
          background: #f8f9fa;
          padding: 10px;
          border-radius: 10px;
        }

        .dark .mode-selection {
          background: #2a2a3e;
        }

        .mode-button {
          flex: 1;
          padding: 15px 20px;
          background: white;
          color: #667eea;
          border: 2px solid #667eea;
          border-radius: 8px;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 600;
          transition: all 0.3s ease;
        }

        .dark .mode-button {
          background: #3a3a4e;
          color: #a78bfa;
          border-color: #a78bfa;
        }

        .mode-button:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.2);
        }

        .mode-button.active {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border-color: transparent;
        }

        /* Chat Mode */
        .chat-mode-container {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .chat-header {
          text-align: center;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 10px;
        }

        .dark .chat-header {
          background: #2a2a3e;
        }

        .chat-header h3 {
          color: #667eea;
          margin-bottom: 10px;
        }

        .dark .chat-header h3 {
          color: #a78bfa;
        }

        .chat-header p {
          color: #666;
          font-size: 0.9rem;
        }

        .dark .chat-header p {
          color: #999;
        }

        .chat-messages {
          flex: 1;
          min-height: 400px;
          max-height: 600px;
          overflow-y: auto;
          padding: 20px;
          background: #f5f5f5;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .dark .chat-messages {
          background: #2a2a3e;
        }

        .chat-welcome {
          text-align: center;
          padding: 40px 20px;
          color: #666;
        }

        .dark .chat-welcome {
          color: #999;
        }

        .chat-message {
          max-width: 80%;
          padding: 15px 20px;
          border-radius: 10px;
          animation: fadeIn 0.3s ease-in;
        }

        .chat-message.user {
          align-self: flex-end;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .chat-message.assistant {
          align-self: flex-start;
          background: white;
          color: #333;
          border: 2px solid #e0e0e0;
        }

        .dark .chat-message.assistant {
          background: #3a3a4e;
          color: #e0e0e0;
          border-color: #4a4a5e;
        }

        .chat-message.system {
          align-self: center;
          background: #fff3cd;
          color: #856404;
          border: 2px solid #ffc107;
          max-width: 90%;
        }

        .chat-role {
          font-size: 0.8rem;
          font-weight: 600;
          margin-bottom: 8px;
          opacity: 0.8;
        }

        .chat-content {
          line-height: 1.6;
          white-space: pre-wrap;
          word-wrap: break-word;
        }

        .chat-content.typing {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .typing-indicator {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #667eea;
          animation: pulse 1.5s ease-in-out infinite;
        }

        .chat-input-container {
          display: flex;
          gap: 10px;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 10px;
        }

        .dark .chat-input-container {
          background: #2a2a3e;
        }

        .chat-input-container textarea {
          flex: 1;
          padding: 15px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
          font-family: inherit;
          resize: vertical;
          min-height: 80px;
          background: white;
          color: #333;
        }

        .dark .chat-input-container textarea {
          background: #3a3a4e;
          border-color: #4a4a5e;
          color: #e0e0e0;
        }

        .chat-input-container textarea:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        .chat-send-button {
          padding: 15px 30px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 600;
          transition: transform 0.2s, box-shadow 0.2s;
          white-space: nowrap;
        }

        .chat-send-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .chat-send-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        /* Panels */
        .templates-panel,
        .history-panel {
          position: fixed;
          top: 0;
          right: -400px;
          width: 400px;
          height: 100vh;
          background: white;
          box-shadow: -5px 0 20px rgba(0, 0, 0, 0.3);
          transition: right 0.3s ease;
          z-index: 1000;
          overflow-y: auto;
          padding: 20px;
        }

        .dark .templates-panel,
        .dark .history-panel {
          background: #1e1e2e;
          color: #e0e0e0;
        }

        .templates-panel.show,
        .history-panel.show {
          right: 0;
        }

        .templates-header,
        .history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding-bottom: 10px;
          border-bottom: 2px solid #e0e0e0;
        }

        .dark .templates-header,
        .dark .history-header {
          border-color: #3a3a4e;
        }

        .templates-header h3,
        .history-header h3 {
          margin: 0;
          color: #667eea;
        }

        .dark .templates-header h3,
        .dark .history-header h3 {
          color: #a78bfa;
        }

        .close-button {
          background: none;
          border: none;
          font-size: 1.5rem;
          cursor: pointer;
          color: #666;
        }

        .dark .close-button {
          color: #999;
        }

        .templates-grid {
          display: grid;
          gap: 15px;
        }

        .template-card {
          background: #f8f9fa;
          border: 2px solid #e0e0e0;
          border-radius: 10px;
          padding: 15px;
          cursor: pointer;
          transition: transform 0.2s, border-color 0.2s;
        }

        .dark .template-card {
          background: #2a2a3e;
          border-color: #3a3a4e;
        }

        .template-card:hover {
          transform: translateY(-2px);
          border-color: #667eea;
        }

        .template-card h4 {
          color: #333;
          margin-bottom: 5px;
        }

        .dark .template-card h4 {
          color: #e0e0e0;
        }

        .template-card p {
          color: #666;
          font-size: 0.9rem;
        }

        .dark .template-card p {
          color: #999;
        }

        .history-list {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .empty-history {
          text-align: center;
          color: #666;
          padding: 40px;
        }

        .dark .empty-history {
          color: #999;
        }

        .history-item {
          background: #f8f9fa;
          border: 2px solid #e0e0e0;
          border-radius: 10px;
          padding: 15px;
        }

        .dark .history-item {
          background: #2a2a3e;
          border-color: #3a3a4e;
        }

        .history-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }

        .history-type {
          background: #667eea;
          color: white;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 0.8rem;
          font-weight: 600;
        }

        .history-time {
          font-size: 0.8rem;
          color: #666;
        }

        .dark .history-time {
          color: #999;
        }

        .history-input {
          color: #333;
          margin-bottom: 10px;
          font-size: 0.9rem;
        }

        .dark .history-input {
          color: #e0e0e0;
        }

        .history-files {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          margin-bottom: 10px;
        }

        .file-tag {
          background: #e9ecef;
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 0.75rem;
          font-family: 'Courier New', monospace;
        }

        .dark .file-tag {
          background: #3a3a4e;
          color: #e0e0e0;
        }

        .load-button {
          width: 100%;
          padding: 10px;
          background: #667eea;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 0.9rem;
          transition: background 0.2s;
        }

        .load-button:hover {
          background: #5568d3;
        }

        .clear-history-button {
          width: 100%;
          padding: 10px;
          background: #dc3545;
          color: white;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 0.9rem;
          margin-top: 20px;
        }

        .clear-history-button:hover {
          background: #c82333;
        }

        @media (max-width: 768px) {
          .header h1 {
            font-size: 2rem;
          }

          .main-content {
            padding: 20px;
          }

          .build-button {
            font-size: 1rem;
            padding: 15px;
          }

          .templates-panel,
          .history-panel {
            width: 100%;
            right: -100%;
          }

          .button-group {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
}

export default App;
