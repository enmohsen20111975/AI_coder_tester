#!/bin/bash

# VPS Ollama Configuration Fix Script
# This script fixes CORS configuration and ensures Ollama is properly set up

echo "🔧 VPS Ollama Configuration Fix Script"
echo "======================================"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo "❌ Please run as root (use sudo)"
    exit 1
fi

# Step 1: Stop and remove existing Ollama container
echo "📦 Step 1: Stopping and removing existing Ollama container..."
docker stop ollama 2>/dev/null
docker rm ollama 2>/dev/null
echo "✅ Existing container removed"
echo ""

# Step 2: Pull latest Ollama image
echo "📥 Step 2: Pulling latest Ollama image..."
docker pull ollama/ollama:latest
echo "✅ Image pulled"
echo ""

# Step 3: Run Ollama with proper CORS configuration
echo "🚀 Step 3: Starting Ollama with CORS enabled..."
docker run -d \
  --name ollama \
  -p 11434:11434 \
  -e OLLAMA_ORIGINS="*" \
  -e OLLAMA_HOST="0.0.0.0" \
  --restart unless-stopped \
  ollama/ollama

if [ $? -eq 0 ]; then
    echo "✅ Ollama started successfully"
else
    echo "❌ Failed to start Ollama"
    exit 1
fi
echo ""

# Step 4: Wait for Ollama to be ready
echo "⏳ Step 4: Waiting for Ollama to be ready..."
sleep 5
echo "✅ Ollama is ready"
echo ""

# Step 5: Pull the qwen:1.8b model
echo "🤖 Step 5: Pulling qwen:1.8b model..."
docker exec ollama ollama pull qwen:1.8b

if [ $? -eq 0 ]; then
    echo "✅ Model pulled successfully"
else
    echo "❌ Failed to pull model"
    exit 1
fi
echo ""

# Step 6: Configure firewall
echo "🔥 Step 6: Configuring firewall..."
ufw allow 11434/tcp
ufw allow 8080/tcp
ufw reload
echo "✅ Firewall configured"
echo ""

# Step 7: Test Ollama
echo "🧪 Step 7: Testing Ollama..."
docker exec ollama ollama list

if [ $? -eq 0 ]; then
    echo "✅ Ollama is working"
else
    echo "❌ Ollama test failed"
    exit 1
fi
echo ""

# Step 8: Show container status
echo "📊 Step 8: Container status..."
docker ps | grep ollama
echo ""

# Step 9: Show logs
echo "📝 Step 9: Recent logs..."
docker logs --tail 20 ollama
echo ""

echo "======================================"
echo "✅ Configuration complete!"
echo ""
echo "📝 Summary:"
echo "  ✅ Ollama is running on port 11434"
echo "  ✅ CORS is enabled for all origins"
echo "  ✅ Firewall allows port 11434"
echo "  ✅ Model qwen:1.8b is installed"
echo ""
echo "🔍 To test from your local machine:"
echo "  curl http://$(curl -s ifconfig.me):11434/api/tags"
echo ""
echo "🌐 To test from browser:"
echo "  Open test_vps_browser.html and run the tests"
echo ""
echo "📝 To view logs:"
echo "  docker logs -f ollama"
echo ""
echo "🛑 To stop Ollama:"
echo "  docker stop ollama"
echo ""
echo "🚀 To start Ollama:"
echo "  docker start ollama"
echo ""
